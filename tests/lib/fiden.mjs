// The Fiden prototype on Midnight's own ledger code, offline. No network, no real funds.
import { World, load, L, rnd, NIGHT, NET } from './world.mjs';
import { ok, eq, near, refused, test, done, fdn, usd, up, E6 } from './helpers.mjs';
export { World, load, L, rnd, NIGHT, NET, ok, eq, near, refused, test, done, fdn, usd, up, E6 };
const divmod = ({ privateState }, n, d) => [privateState, [n / d, n % d]];
export const wit = (u) => ({ secret: ({ privateState }) => [privateState, u.secret], divmod });
const DAY = 86400;
export async function start({ ceiling = 100_000, price = 0.1, depth = 10_000_000, rate = 500 } = {}) {
  const w = new World(1_800_000_000 - (1_800_000_000 % DAY) + 3600);
  const C = await load('fiden'); const founder = w.user('founder'); const posters = [1, 2, 3, 4, 5, 6, 7].map((i) => w.user('poster' + i));
  const id = (u) => C.mod.pureCircuits.idOf(u.secret); const now = () => BigInt(w.time); const today = () => BigInt(Math.floor(w.time / DAY));
  const keys = [1, 2, 3, 4, 5].map(() => L.sampleSigningKey()); // the update key: 3 of 5
  const dep = await w.deploy(C, [id(founder), posters.map(id), BigInt(ceiling), BigInt(rate), today(), usd(price), BigInt(depth), now()], { witnesses: wit(founder), authority: new L.ContractMaintenanceAuthority(keys.map((k) => L.signatureVerifyingKey(k)), 3, 0n) });
  const a = dep.address; const color = L.rawTokenType(new Uint8Array(Buffer.from('fiden:fdn'.padEnd(32, '\0'))), a);
  const f = {
    w, a, C, founder, posters, id, now, today, keys, color, cost: dep.cost, depth, minted: 0n,
    s: () => w.ledger(a),
    build: (u, c, args, o = {}) => w.build(u, a, c, args, { witnesses: wit(u), margin: 1.25, ...o }),
    run: async (u, c, args, o) => w.apply(await f.build(u, c, args, o)),
    coin: (m) => L.encodeShieldedCoinInfo(L.createShieldedCoinInfo(color, m)),
    fdnOf: (u) => u.shielded(color), k: () => f.s().lastPrice, px: (k = f.k()) => f.s().prices.lookup(k),
    at: (u) => f.s().vaults.lookup(id(u)), day: (d = today()) => f.s().days.lookup(d),
    owed: (u, d = today()) => { const v = f.at(u); return v.owed + up(v.debt * (f.day(d).close - v.mark) * 20n, 73n); },
    deposit: async (u, m) => { w.give(u, m); ok(await f.run(u, 'deposit', [m])); },
    mintTx: (u, n, k = f.k()) => f.build(u, 'mint', [BigInt(n), rnd(), today(), k]), mint: async (u, n, k) => w.apply(await f.mintTx(u, n, k)),
    async open(u, night, n) { await f.deposit(u, fdn(night)); ok(await f.mint(u, n)); },
    repayTx: (u, n, o = {}) => f.build(u, 'repay', [BigInt(n), f.coin(o.pay ?? BigInt(n) * E6 + f.owed(u)), today()]), repay: async (u, n, o) => w.apply(await f.repayTx(u, n, o)),
    withdraw: (u, m, k = f.k()) => f.run(u, 'withdraw', [m, u.to(), today(), k]),
    liqPay: (u, n, k = f.k()) => { const v = f.at(u), p = f.px(k).price, o = f.owed(u), tot = v.debt * E6 + o, worth = v.coll * p; const all = v.debt <= 500n || worth < tot * 150000000n; const m = all ? v.debt : BigInt(n); const p1 = up((m * E6 + o) * 104n, 100n); return p1 * 108000000n > worth ? up(worth, 108000000n) : p1; },
    liqTx: (by, u, n, k = f.k()) => f.build(by, 'liquidate', [id(u), BigInt(n), f.coin(f.liqPay(u, n, k)), by.to(), today(), k]), liq: async (by, u, n, k) => w.apply(await f.liqTx(by, u, n, k)),
    redeemTx: (by, u, n, k = f.k()) => f.build(by, 'redeem', [id(u), BigInt(n), f.coin(BigInt(n) * 1005000n), by.to(), today(), k]), redeem: async (by, u, n, k) => w.apply(await f.redeemTx(by, u, n, k)),
    // a private payment between two wallets: no contract involved, no amount or address visible
    send: async (from, to, m) => { const pick = [...from.local.coins].filter((c) => c.type === color); let got = 0n, local = from.local, offer; const add = (o) => (offer = offer ? offer.merge(o) : o);
      for (const c of pick) { if (got >= m) break; const [nl, inp] = local.spend(from.z, c, 0); local = nl; got += c.value; add(L.ZswapOffer.fromInput(inp, c.type, c.value)); }
      if (got < m) throw new Error('too little FDN to send');
      for (const [who, v] of [[to, m], [from, got - m]]) if (v > 0n) { const c = L.createShieldedCoinInfo(color, v); add(L.ZswapOffer.fromOutput(L.ZswapOutput.new(c, 0, who.z.coinPublicKey, who.z.encryptionPublicKey), c.type, c.value)); }
      ok(w.apply(L.Transaction.fromParts(NET, offer).eraseProofs())); },
    counters: () => { const s = f.s(); return [s.lent, s.redeemed, s.interestBig, s.interestSmall, s.feesBig, s.feesSmall, s.lost]; },
    dailyTx: (u, o = {}) => f.build(u, 'daily', [o.day ?? today(), ...(o.c ?? f.counters()), o.k ?? f.k()]), daily: async (u = founder, o) => w.apply(await f.dailyTx(u, o)),
    pause: (u) => f.run(u, 'manage', [new Uint8Array(32), new Uint8Array(32), now()]),
    postTx: (p, x, dp = f.depth) => f.build(p, 'post', [usd(x), BigInt(dp), Array(5).fill(new Uint8Array(32)), now()]), post: async (p, x, dp) => w.apply(await f.postTx(p, x, dp)),
    settleTx: (ps, by = founder) => f.build(by, 'post', [0n, 0n, ps.map(id), now()]), settle: async (ps, by) => w.apply(await f.settleTx(ps, by)),
    // five of the seven posters, a different five each time
    async price(x, dp = f.depth) { w.tick(300); const r = Number(f.k()); const ps = [0, 1, 2, 3, 4].map((i) => posters[(r + i) % 7]); for (const p of ps) ok(await f.post(p, x, dp)); ok(await f.settle(ps)); return Number(f.px().price) / 1e8; },
    async calm(x) { for (let i = 0; i < 60; i++) { await f.price(x); const s = f.px(); if (s.price === usd(x) && s.prev === usd(x) && s.calm >= 3n && s.seen >= 3n) return; } throw new Error('never calm'); },
    // jump to the next day: prices come back, then the daily update
    async nextDay(x, n = 1) { for (let i = 0; i < n; i++) { w.tick(DAY); for (let j = 0; j < 4; j++) await f.price(x); ok(await f.daily()); } },
    night: () => { for (const [t, x] of w.state.index(a).balance) if (t.raw === NIGHT) return x; return 0n; },
    // The books. FDN in all wallets + all income not yet paid out - losses not yet covered = total debt.
    books: () => { const s = f.s(); const all = w.users.reduce((q, u) => q + f.fdnOf(u), 0n); const c = f.counters();
      const waiting = c[2] * 10000n + c[3] - s.marks.interest + c[4] * 10000n + c[5] - s.marks.fees;
      const left = c[0] * E6 + (c[6] - s.covered) * E6 - all - (s.buffer + s.founderDue + waiting) * 10000n;
      let coll = 0n, debt = 0n; for (const [, v] of s.vaults) { coll += v.coll; debt += v.debt; }
      eq(coll, f.night(), 'NIGHT in the vaults and in the contract'); eq(debt, c[0], 'debt in the vaults and in the total');
      if (left < 0n) throw new Error('more FDN than the books allow: ' + left); return left; },
  };
  return f;
}
export const each = (f) => (name, fn) => test(name, async () => { const { w } = f; const z = { s: w.state, t: w.time, e: w.events.length, u: w.users.map((u) => u.local) };
  try { return await fn(); } finally { w.state = z.s; w.time = z.t; w.events.length = z.e; w.users.length = z.u.length; w.users.forEach((u, i) => (u.local = z.u[i])); } });
