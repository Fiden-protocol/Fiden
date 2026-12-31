// fee of each action in DUST at the minimum price, with the ledger's own cost model (no DUST spend proof included)
import { start, ok, eq, fdn, usd, L, rnd, E6 } from '../lib/fiden.mjs';
const f = await start(); const { w } = f; const P = L.LedgerParameters.initialParameters(); const D = 1e15; const o = {};
const P10 = P; const show = (n, t) => { const c = P.normalizeFullness(t.priced); let fee; try { fee = Number(t.raw.fees(P)) / D; } catch (e) { fee = 'ERR ' + e.message; } const m = Math.max(...Object.values(c)); o[n] = { feeDUST: fee, share: (m * 100).toFixed(1) + '%', norm: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, +(v * 100).toFixed(2)])) }; };
const [a, b, u, q, z] = ['a', 'b', 'u', 'q', 'z'].map((n) => w.user(n));
console.log('dust params', P.dust.nightDustRatio, P.dust.generationDecayRate, 'prices', String(P.feePrices?.overallPrice), P.feePrices);
await f.open(u, 30_000, 700); await f.open(z, 26_000, 1000); await f.open(b, 200_000, 5000); await f.nextDay(0.1, 1); w.give(q, fdn(1000));
show('deposit', await f.build(q, 'deposit', [fdn(1000)])); show('mint', await f.mintTx(u, 100)); show('repay', await f.repayTx(u, 100)); { const r = f.ticket(u, z, 100); const t = await f.askTx(r); show('request', t); ok(w.apply(t)); await f.price(0.1); show('collect', await f.collectTx(r)); } show('withdraw', await f.build(b, 'withdraw', [fdn(100), b.to(), f.today(), f.k()]));
w.tick(300); for (const [i, p] of f.posters.entries()) { const t = await f.postTx(p, 0.1); show('post' + (i + 1), t); ok(w.apply(t)); }
{ const t = await f.settleTx(f.posters.slice(0, 5)); show('settle', t); ok(w.apply(t)); }
w.tick(86400); for (let j = 0; j < 4; j++) await f.price(0.1); show('daily', await f.dailyTx(u)); ok(await f.daily());
await f.calm(0.075); show('liquidate', await f.liqTx(b, z, 450)); await f.deposit(b, fdn(200_000)); show('takeover', await f.takeoverTx(b, z, 450));
for (const [k, v] of Object.entries(o)) console.log(k.padEnd(10), typeof v.feeDUST === 'number' ? v.feeDUST.toFixed(4) + ' DUST' : v.feeDUST, v.share, JSON.stringify(v.norm));
process.exit(0);
