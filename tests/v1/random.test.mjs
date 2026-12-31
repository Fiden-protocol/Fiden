// Random users, crashes and recoveries. After EVERY action the books must match. SEED=<n>
import { start, eq, ok, fdn, E6 } from '../lib/fiden.mjs';
let s = Number(process.env.SEED ?? 1); const R = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor((s / 2147483648) * n); };
const f = await start({ ceiling: 20_000 }); const { w } = f; const us = Array.from({ length: 6 }, (_, i) => w.user('u' + i)); const n = {}, no = {}; let p = 0.1, max = 0n, worst = 0n; const t0 = Date.now(), ms = Number(process.env.MS ?? 50_000);
for (const u of us) { const d = 200 + R(1200); await f.open(u, d * 26, d); if (R(2)) await f.deposit(u, fdn(d * 60)); }
const OK = /failed assert|too few|too little|reading '|decrement|undefined \(/; const any = (x) => x[R(x.length)]; const has = (u) => f.s().vaults.member(f.id(u)) && f.at(u).debt > 0n; const debtors = () => us.filter(has);
const prices = async (k) => { for (let i = 0; i < k; i++) await f.price(p); };
const next = async () => { w.tick(86400 * (1 + R(3))); await prices(4); ok(await f.daily(any(us))); };
const acts = {
  crash: async () => { p = Math.max(0.004, +(p * (0.4 + R(50) / 100)).toFixed(5)); await prices(3 + R(9)); }, rise: async () => { p = Math.min(0.15, +(p * (1.05 + R(60) / 100)).toFixed(5)); await prices(5); },
  mint: async () => ok(await f.mint(any(us), 100 + R(600))), repay: async () => { const u = any(debtors()), d = Number(f.at(u).debt); ok(await f.repay(u, [0, d, Math.ceil(d / 3)][R(3)])); }, deposit: async () => f.deposit(any(us), fdn(500 + R(9000))),
  withdraw: async () => { const u = any(us); ok(await f.withdraw(u, f.at(u).coll / BigInt(1 + R(6)))); }, send: async () => { const a = any(us), b = any(us); if (a !== b) await f.send(a, b, f.fdnOf(a) / 2n); },
  day: next, liquidate: async () => { const u = any(debtors()); ok(await f.liq(any(us), u, Math.ceil(Number(f.at(u).debt) * (25 + R(25)) / 100))); },
  redeem: async () => { const u = any(debtors()), d = Number(f.at(u).debt); const by = any(us); const r = await f.ask(by, u, [d, Math.ceil(d / 4)][R(2)]); f.books(); if (R(3) === 0) await acts[any(['repay', 'liquidate', 'takeover', 'crash'])]().catch((e) => { if (!OK.test(String(e.message))) throw e; }); await f.price(p); f.books(); const x = await f.collect(r).catch((e) => e); if (x?.type !== 'success') { if (!OK.test(String(x?.message))) throw x; ok(await f.refund(r)); n.refund = (n.refund ?? 0) + 1; } eq(f.s().pending, 0n, 'pending'); },
  takeover: async () => { const u = any(debtors()); ok(await f.takeover(any(us), u, Math.ceil(Number(f.at(u).debt) * (25 + R(25)) / 100))); }, claim: async () => ok(await f.run(f.founder, 'claim', [f.s().founderDue, new Uint8Array(32).fill(R(250))])) };
if (process.env.HARD) acts.crash = async () => { p = Math.max(0.004, +(p * (0.25 + R(30) / 100)).toFixed(5)); await prices(10); for (const u of debtors()) { const by = any(us); try { ok(await (R(2) ? f.liq : f.takeover)(by, u, Math.ceil(Number(f.at(u).debt) / 2))); n.closed = (n.closed ?? 0) + 1; } catch (e) { if (!/failed assert|too few|undefined \(/.test(String(e.message))) throw e; } f.books(); } };
let lostEver = 0n;
const bag = ['crash', 'rise', 'rise', 'mint', 'mint', 'mint', 'repay', 'repay', 'deposit', 'deposit', 'withdraw', 'send', 'send', 'day', 'day', 'liquidate', 'liquidate', 'liquidate', 'liquidate', 'takeover', 'takeover', 'redeem', 'redeem', 'redeem', 'claim'];
let steps = 0; const gone = {};
for (; Date.now() - t0 < ms; steps++) { const k = any(bag); try { await acts[k](); n[k] = (n[k] ?? 0) + 1; } catch (e) { const m = String(e.message); if (!/failed assert|too few|too little|reading '|decrement|undefined \(/.test(m)) { console.log('  FAIL seed', process.env.SEED, k, e.stack.slice(0, 600)); process.exit(1); } const r = k + ': ' + m.replace(/.*failed assert: /, '').slice(0, 40); gone[r] = (gone[r] ?? 0) + 1; }
  let g; try { g = f.books(); } catch (e) { console.log('  FAIL seed', process.env.SEED, 'step', steps, k, e.message); process.exit(1); } if (g > max) max = g; const o = f.counters()[6] - f.s().covered; if (o > worst) worst = o; lostEver = f.counters()[6]; }
console.log(`  ok   seed ${process.env.SEED ?? 1}: ${steps} steps; done ${JSON.stringify(n)}; losses in total ${lostEver} FDN, largest open ${worst} FDN; rounding left over ${Number(max) / 1e6} FDN`); if (process.env.WHY) console.log(gone); process.exit(0);
