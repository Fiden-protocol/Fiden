// Somebody asks twice from the same vault, waits, and then chooses. What does it bring when NIGHT rises or falls 20%?
import { start, ok, fdn } from '../lib/fiden.mjs';
for (const [name, path] of [['NIGHT rises 20%', [0.1, 0.108, 0.115, 0.12, 0.12]], ['NIGHT falls 20%', [0.1, 0.092, 0.084, 0.08, 0.08]]]) {
  const f = await start(); const { w } = f; const a = w.user('owner'), k = w.user('redeemer'), g = w.user('g'); await f.open(a, 26_000, 1000); await f.open(g, 100_000, 3000); await f.send(g, k, fdn(1200)); const p = path.at(-1);
  const all = await f.ask(k, a, 1000), small = await f.ask(k, a, 100); for (const x of path) await f.price(x); if (p > 0.1) { ok(await f.collect(all)); ok(await f.refund(small)); } else { ok(await f.collect(small)); ok(await f.refund(all)); }
  f.books(); const end = Number(w.night(k)) / 1e6 * p + Number(f.fdnOf(k)) / 1e6; console.log(name + ':', 'had 1200 FDN, ends with $' + end.toFixed(2), '->', (end - 1200 >= 0 ? '+' : '') + (end - 1200).toFixed(2)); }
process.exit(0);
