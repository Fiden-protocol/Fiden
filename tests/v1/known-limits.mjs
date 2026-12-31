// Can someone profit from old price records while FDN is worth exactly $1?
import { start, ok, eq, fdn, usd, L, rnd, E6 } from '../lib/fiden.mjs';
const f = await start(); const { w } = f; const [a, b, c] = ['a', 'b', 'c'].map((n) => w.user(n));
await f.open(a, 26_000, 1000); await f.open(b, 100_000, 3000); await f.calm(0.1);
// 1. liquidation: a dip that is already over can still be used for 10 minutes (it was 20)
{ await f.open(c, 26_000, 1000); await f.calm(0.1); await f.price(0.09); await f.price(0.081); await f.price(0.0735); await f.price(0.0735); const low = f.k(); const v = f.at(c); const rat = (p) => (Number(v.coll) * p / 1e6 / (Number(v.debt) + Number(f.owed(c)) / 1e6)); await f.price(0.08); const age = () => ((w.time - Number(f.px(low).time)) / 60).toFixed(1); const keep = w.state, t0 = w.time;
  const r = await f.liq(b, c, 500, low); console.log('1. liquidation with a price of', age(), 'minutes ago:', r.type, '| ratio then', (rat(0.0735) * 100).toFixed(0) + '%, ratio now', (rat(0.08) * 100).toFixed(0) + '%'); f.books(); w.state = keep; w.time = t0; await f.price(0.086); let late; try { late = (await f.liq(b, c, 500, low)).type; } catch (e) { late = 'refused: ' + e.message; } console.log('   the same with a price of', age(), 'minutes ago:', late); }
// 2. one vault takes the whole starting ceiling
{ const g = await start(); const u = g.w.user('whale'); await g.deposit(u, fdn(2_600_000)); const r = await g.mint(u, 100_000); console.log('2. one user mints the whole starting ceiling:', r.type); }
// 3. a loan prepared before the daily update, landing after it
{ const g = await start(); const u = g.w.user('u'), x = g.w.user('x'); await g.open(x, 3_000_000, 90_000); await g.deposit(u, fdn(50_000)); g.w.tick(86400); for (let j = 0; j < 4; j++) await g.price(0.1); const day = g.today(); ok(await g.daily()); g.w.tick(86400); for (let j = 0; j < 4; j++) await g.price(0.1); const yest = g.today() - 1n; const m = await g.build(u, 'mint', [300n, rnd(), yest, g.k()]); const rp = await g.build(x, 'repay', [2000n, g.coin(2000n * E6 + g.owed(x, yest)), yest]); ok(await g.daily()); const r = w0(g, m), q = w0(g, rp); console.log('3. prepared before the daily update, sent after it: mint', r.type, (r.error ?? '').slice(0, 120), '| repay', q.type, (q.error ?? '').slice(0, 120)); }
function w0(g, t) { return g.w.apply(t); }
process.exit(0);
