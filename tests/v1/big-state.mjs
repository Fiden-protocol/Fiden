// How much heavier the functions get when the contract is full: 9,000 prices (31 days) and thousands of vaults and requests.
import { start, ok, fdn, L, E6, rnd } from '../lib/fiden.mjs';
const P = L.LedgerParameters.initialParameters(); const f = await start(); const { w } = f;
const [a, b, z] = ['a', 'b', 'z'].map((n) => w.user(n)); await f.open(a, 26_000, 1000); await f.open(b, 400_000, 9000); await f.ask(b, a, 100); for (let j = 0; j < 3; j++) await f.price(0.1);
const N = Number(process.env.N ?? 2000); const u32 = (n) => { const x = Buffer.alloc(4); x.writeUInt32LE(n); let e = 4; while (e > 0 && x[e - 1] === 0) e--; return new Uint8Array(x.subarray(0, e)); };
const show = async (title) => { const out = {}; const one = (n, t) => { const c = P.normalizeFullness(t.priced); const m = Math.max(...Object.values(c)); out[n] = `${(m * 100).toFixed(1)}% ${(Number(t.raw.fees(P)) / 1e15).toFixed(2)} DUST`; return t; };
  one('mint', await f.mintTx(b, 100)); one('repay', await f.repayTx(b, 1000)); w.give(z, fdn(10)); one('deposit', await f.build(z, 'deposit', [fdn(10)])); w.tick(300); for (const p of f.posters.slice(0, 5)) ok(w.apply(one('post', await f.postTx(p, 0.1)))); ok(w.apply(one('price', await f.settleTx(f.posters.slice(0, 5)))));
  const r = f.ticket(b, a, 100); ok(w.apply(one('request', await f.askTx(r)))); await f.price(0.1); ok(w.apply(one('collect', await f.collectTx(r)))); console.log(title, JSON.stringify(out)); };
await show('nearly empty');
// fill the maps directly, because 9,000 real prices would take hours
const walk = (v, fn) => { if (v.type() === 'cell') { const c = v.asCell(); const g = c.alignment[0]; if (c.value.length === 1 && g?.value?.length === 4 && Buffer.from(c.value[0]).equals(Buffer.from(u32(last)))) { filled.push('last price number'); return L.StateValue.newCell({ value: [u32(8998)], alignment: c.alignment }); } return v; } const m = v.asMap(); if (v.type() === 'array') { let q = L.StateValue.newArray(); for (const x of v.asArray()) q = q.arrayPush(walk(x, fn)); return q; } return v.type() === 'map' ? fn(m, v) : v; };
const st = w.state.index(f.a); let filled = []; const last = Number(f.k());
const next = walk(st.data.state, (m, v) => { const ks = m.keys(); if (!ks.length) return v; const k = ks.at(-1), one = m.get(k); if (one.type() !== 'cell') return v; const c = one.asCell(); let q = m;
  if (c.value.length === 7) { const have = new Set(ks.map((x) => Buffer.from(x.value[0]).toString('hex'))); const top = ks.find((x) => Buffer.compare(Buffer.from(x.value[0]), Buffer.from(u32(last))) === 0); const newest = m.get(top); for (let i = 0; i <= 8998; i++) { const key = { value: [u32(i)], alignment: k.alignment }; q = q.insert(key, i >= 8995 ? newest : one); } filled.push('prices'); }
  else if (k.value[0].length >= 30 && (c.value.length === 4 || c.value.length === 2)) { for (let i = 0; i < N; i++) q = q.insert({ value: [rnd().map((x) => x || 1)], alignment: k.alignment }, one); filled.push(c.value.length === 4 ? 'vaults' : 'requests'); }
  return L.StateValue.newMap(q); });
const keep = st.balance; w.state = w.state.updateIndex(f.a, new L.ChargedState(next), new Map(keep)); console.log((performance.now() / 1000).toFixed(0) + 's', 'filled:', filled.join(', '), '| price number', f.k(), '| state', (w.state.index(f.a).serialize().length / 1e6).toFixed(1), 'MB, functions', w.state.index(f.a).operations().length);
await show('full: 9,000 prices, ' + N + ' vaults and requests'); console.log('oldest price removed:', !f.s().prices.member(0n), '| newest', f.k());
process.exit(0);
