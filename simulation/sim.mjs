// Economic simulation of Fiden: the rules of the whitepaper on real hourly NIGHT prices, with optional added crashes.
// It models vaults, owners, liquidators, takeovers, the debt ceiling and the reserve. It does not run the contract.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = (name) => fileURLToPath(new URL(name, import.meta.url));
export const HOURS = JSON.parse(fs.readFileSync(file('data/night-1h.json'))); // [time, open, high, low, close]

export const DEFAULTS = {
  seed: 1,
  from: 0, to: HOURS.length,   // hours of the price history that are used
  start: 1e12,                 // growth limit at the start; the default means "the market limit decides from day one"
  // rules of the protocol
  rate: 0.03, mintRatio: 2.5, liquidationRatio: 2, marketMultiple: 4,
  bonus: 0.08, penalty: 0.04,
  reserveFloor: 0.01, reserveTarget: 0.05, shareMiddle: 0.5, shareFull: 0.8,
  // the market
  depth: 1_270_000, depthPrice: 0.0375, // dollars of NIGHT that can be sold within 8%, at this price of NIGHT
  thin: 0.4,                            // share of that depth that is left during a crash
  passive: 0.6,                         // share of owners who never react
  liquidatorMoney: 1,                   // share of the market depth that liquidators can use
  // an added crash
  crash: 0, crashAt: 0, crashSteps: 12, // size, hour, and length in steps of five minutes
  outage: 0,                            // hours without any price, from the start of the crash
  // FDN that liquidators can get, as a share of all debt: at the crash, and every hour after it
  stock: Infinity, refill: 0,
  // extra NIGHT that other owners can use for takeovers, as a share of all NIGHT in vaults
  spare: 0,
};

const random = (seed) => { let s = seed; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

export function simulate(options = {}) {
  const c = { ...DEFAULTS, ...options };
  const r = random(c.seed * 7919 + 13);
  const vaults = []; // d: debt, o: interest owed before the mark, m: interest index at the mark, coll: NIGHT
  const days = [];
  let shock = 1, crashStep = -1, impact = 0;                      // the market
  let chain = HOURS[c.from][1], previous = chain, seen = 3;       // the price in the contract
  let debt = 0, index = 0, growth = c.start, limit = 0, day = -1; // the protocol
  let reserve = 0, development = 0, interest = 0, open = 0, loss = 0;
  let stock = -1, spare = -1, debtAtCrash = 0, liquidated = 0, liquidatedInDay = 0, takenOver = 0, peakDebt = 0;

  const newVault = (room) => {
    const d = Math.min(250000, Math.max(100, Math.exp(7.5 + 1.6 * (r() + r() + r() - 1.5) * 1.6)));
    if (d > room) return null;
    return { d, o: 0, m: 0, coll: 0, target: c.mintRatio * (1.02 + r() * r() * 1.4), active: r() > c.passive };
  };
  const totalOf = (v) => v.d + v.o + v.d * (index - v.m);

  for (let h = c.from; h < c.to; h++) {
    const [time, o, hi, lo, close] = HOURS[h];
    const path = close >= o ? [o, lo, hi, close] : [o, hi, lo, close];
    const dayAgo = HOURS[Math.max(0, h - 24)][4];
    const depthLeft = lo / dayAgo < 0.8 || (crashStep >= 0 && h - c.crashAt < 48) ? c.thin : 1;

    for (let s = 0; s < 12; s++) { // every five minutes
      const i = Math.floor(s / 4), history = path[i] + (path[i + 1] - path[i]) * (s / 4 - i);
      if (c.crash && h >= c.crashAt) {
        if (!debtAtCrash) debtAtCrash = debt;
        if (crashStep < c.crashSteps) { crashStep++; shock = 1 - c.crash * Math.min(1, crashStep / c.crashSteps); }
      }
      impact *= 0.985;
      const market = history * shock * (1 - impact);
      const depth = c.depth * (history * shock / c.depthPrice) * depthLeft;

      // price records: at most 10% per step, and three new ones after a silence
      const silent = c.outage && h >= c.crashAt && h < c.crashAt + c.outage;
      if (!silent) {
        const next = seen === -1 ? market : Math.max(chain * 0.9, Math.min(chain * 1.1, market));
        previous = seen === -1 ? next : chain; chain = next; seen = seen === -1 ? 1 : Math.min(3, seen + 1);
      } else if (h >= c.crashAt + 1) seen = -1;
      const high = Math.max(chain, previous);

      if (h >= c.crashAt && stock < 0) { stock = c.stock * debt || 0; spare = c.spare * vaults.reduce((a, v) => a + (v.d > 0 ? v.coll : 0), 0); if (c.stock === Infinity) stock = Infinity; }
      else if (stock >= 0 && s === 0) stock += c.refill * debt;
      const started = h >= c.crashAt;

      if (!silent && seen >= 3) {
        let room = Math.max(0, 0.08 - impact) * depth / 0.08 * c.liquidatorMoney;
        const fresh = [];
        for (const v of vaults) {
          if (v.d <= 0 || (room <= 0 && !(started && spare > 0))) continue;
          const total = totalOf(v);
          if (v.coll * high >= total * c.liquidationRatio) continue;
          const worth = v.coll * chain, owed = total - v.d;
          const all = v.d <= 500 || worth < total * 1.5;
          const n = all ? v.d : Math.min(v.d * 0.5, Math.max(v.d * 0.25, room / 1.13));

          // liquidation: burn FDN, receive NIGHT, sell it at once; only when that still pays
          let pay = (n + owed) * (1 + c.penalty), get = pay * (1 + c.bonus) / chain;
          if (pay * (1 + c.bonus) > worth) { pay = worth / (1 + c.bonus); get = v.coll; }
          const cash = get * market, slip = 0.04 * cash / depth;
          if (room > 0 && cash * (1 - slip) >= pay * 1.005 && (!started || pay <= stock)) {
            if (started) stock -= pay;
            room -= cash; impact += 0.08 * cash / depth;
            const paid = Math.min(n, pay), missing = n - paid;
            loss += missing; open += missing; reserve += pay - paid;
            v.coll -= get; v.d -= n; v.o = 0; v.m = index;
            debt -= n; liquidated += n; if (c.crash && started && h - c.crashAt < 24) liquidatedInDay += n;
            continue;
          }
          // takeover: another owner takes the debt with NIGHT worth 108% of it, and adds NIGHT up to the minting ratio
          const get2 = (n + owed) * (1 + c.bonus) / chain, own = (n + owed) * (c.mintRatio - 1 - c.bonus) / chain;
          if (started && spare >= own && get2 <= v.coll) {
            spare -= own; v.coll -= get2; v.d -= n; v.o = 0; v.m = index;
            fresh.push({ d: n + owed, o: 0, m: index, coll: get2 + own, target: 2.6, active: true });
            debt += owed; takenOver += n;
          }
        }
        vaults.push(...fresh);
      }
    }

    // once an hour, owners who pay attention add NIGHT when their ratio falls below 225%
    for (const v of vaults) if (v.d > 0 && v.active && r() < 0.15) { const total = totalOf(v); if (v.coll * chain / total < 2.25) v.coll = total * 2.6 / chain; }

    // the daily update
    const today = Math.floor((time - HOURS[c.from][0]) / 864e5);
    if (today !== day) {
      day = today;
      const income = Math.max(0, debt * c.rate / 365); index += c.rate / 365; interest += income;
      const full = reserve >= debt * c.reserveTarget;
      const share = open > 0 || reserve < debt * c.reserveFloor ? 0 : full ? c.shareFull : c.shareMiddle;
      development += income * share; reserve += income * (1 - share);
      const pays = Math.min(open, reserve); open -= pays; reserve -= pays;
      if (debt > growth * 0.8 && open <= 0) growth *= full ? 1.04 : 1.02;
      limit = Math.min(growth, c.marketMultiple * c.depth * (close * shock / c.depthPrice) * depthLeft);
      if (open <= 0) for (let k = 0; k < 400 && debt < limit; k++) { const v = newVault(limit - debt); if (!v) break; v.coll = v.d * v.target / chain; v.m = index; vaults.push(v); debt += v.d; }
      for (let i = vaults.length - 1; i >= 0; i--) if (vaults[i].d <= 0 || r() < 0.004) { debt -= vaults[i].d; vaults.splice(i, 1); }
      peakDebt = Math.max(peakDebt, debt);
      days.push({ time, debt, limit, reserve, development });
    }
  }
  return { loss, open, reserve, development, interest, debt, peakDebt, debtAtCrash, liquidated, liquidatedInDay, takenOver, days };
}

export const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
export const mean = (list, f) => list.reduce((a, x) => a + f(x), 0) / list.length;
export const july = HOURS.findIndex((x) => new Date(x[0]).toISOString().startsWith('2026-07-20'));
export const CALM = july - 600, JULY = july + 12; // 25 days before the real fall of July, and in the middle of it
export const around = (at, o) => ({ from: at - 1200, to: Math.min(HOURS.length, at + 1200), crashAt: at, ...o });
