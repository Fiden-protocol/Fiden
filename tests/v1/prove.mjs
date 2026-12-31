// REAL proofs, then checked by the ledger code. node prove.mjs <action> ...
// Without SERVER: Midnight's browser prover (slow). With SERVER=http://127.0.0.1:6300/ : Midnight's own proof server (fast).
import * as Z3 from '@midnightntwrk/zkir-v3'; import * as Z2 from '@midnightntwrk/zkir-v2';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { start, load, ok, fdn, E6, L, rnd } from '../lib/fiden.mjs'; import { OUT } from '../lib/world.mjs';
const zk = (l) => (l.startsWith('midnight/') ? Z2 : Z3); const SRS = 'https://srs.midnight.network/', cache = process.env.SRS ?? path.join(os.homedir(), '.cache', 'midnight-srs'); // public setup files, about 40 MB, downloaded once
const file = async (n) => { const p = path.join(cache, n); if (fs.existsSync(p)) return new Uint8Array(fs.readFileSync(p)); const r = await fetch(SRS + n); if (!r.ok) throw new Error(`${n}: ${r.status}`); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, new Uint8Array(await r.arrayBuffer())); return new Uint8Array(fs.readFileSync(p)); };
let from = 'fiden'; const params = {}, mats = {}, sizes = {}; // `from`: the contract whose keys are used
const km = { getParams: async (k) => (params[k] ??= await file('bls_midnight_2p' + k)),
  lookupKey: async (loc) => { const id = (loc.startsWith('midnight/') ? '' : from + '/') + loc; if (mats[id]) return mats[id]; const get3 = async (get) => ({ proverKey: await get('prover'), verifierKey: await get('verifier'), ir: await get('bzkir') });
    if (loc.startsWith('midnight/')) { if (process.env.SERVER) return undefined; mats[id] = await get3((e) => { const [g, n] = loc.slice(9).split('/'); return file(`${g}/10/${n}.${e}`); }); }
    else { const dir = path.join(OUT, from); if (!fs.existsSync(path.join(dir, 'keys', loc + '.prover'))) return undefined; mats[id] = await get3((e) => new Uint8Array(fs.readFileSync(path.join(dir, e === 'bzkir' ? 'zkir' : 'keys', `${loc}.${e}`)))); }
    sizes[loc] = zk(loc).Zkir.deserialize(mats[id].ir).getK(); return mats[id]; } };
let log = []; const server = process.env.SERVER; let base;
if (server) { const post = async (p, body) => { for (let i = 0; ; i++) { try { const r = await fetch(server + p, { method: 'POST', body, headers: { 'content-type': 'application/octet-stream', connection: 'close' } }); if (!r.ok) throw new Error(p + ' ' + r.status + ' ' + (await r.text()).slice(0, 200)); return new Uint8Array(await r.arrayBuffer()); } catch (e) { if (i > 2) throw e; await new Promise((q) => setTimeout(q, 1000)); } } };
  base = () => ({ check: async (p, l) => L.parseCheckResult(await post('check', L.createCheckPayload(p, (await km.lookupKey(l))?.ir))), prove: async (p, l, b) => post('prove', L.createProvingPayload(p, b, await km.lookupKey(l))) }); }
else { const v2 = Z2.provingProvider(km), v3 = Z3.provingProvider(km); base = (l) => (zk(l) === Z2 ? v2 : v3); }
const provider = { check: (p, l) => base(l).check(p, l), lookupKey: km.lookupKey, prove: async (p, l, b) => { const t = Date.now(); const r = await base(l).prove(p, l, b); log.push(`${l}${sizes[l] ? ` (2^${sizes[l]})` : ''} ${((Date.now() - t) / 1000).toFixed(1)}s`); return r; } };

const pad = (t) => new Uint8Array(Buffer.from(t.padEnd(32, '\0'))); const END = ['finish', 'cancel', 'fix', 'close', 'open', 'exchange'];
for (const what of process.argv.slice(2)) { try {
  const f = await start({ rate: 2000 }); const { w } = f; const a = w.user('a'), b = w.user('b'); let tx; from = 'fiden'; const four = async (p = 0.1) => { for (let j = 0; j < 4; j++) await f.price(p); };
  const add = async (name, ops) => { const V = await load(name), A = f.C.mod; ok(w.apply(f.update(ops(V)))); class Both { constructor(x) { this.circuits = { ...new A.Contract(x).circuits, ...new V.mod.Contract(x).circuits }; } } w.contracts[f.a] = { name: 'both', vks: {}, mod: { ...A, Contract: Both } }; return V; };
  const make = {
    deposit: async () => { w.give(a, fdn(1000)); return f.build(a, 'deposit', [fdn(1000)]); },
    mint: async () => { await f.deposit(a, fdn(10_000)); return f.mintTx(a, 300); },
    repay: async () => { await f.open(a, 10_000, 300); return f.repayTx(a, 100); },
    withdraw: async () => { await f.open(a, 10_000, 300); return f.build(a, 'withdraw', [fdn(100), a.to(), f.today(), f.k()]); },
    daily: async () => { await f.open(a, 10_000, 300); w.tick(86400); await four(); return f.dailyTx(b); },
    post: async () => { w.tick(300); return f.postTx(f.posters[0], 0.1, 1000); },
    price: async () => { w.tick(300); for (const p of f.posters.slice(0, 5)) ok(await f.post(p, 0.1)); return f.settleTx(f.posters.slice(0, 5)); },
    pause: async () => f.build(f.founder, 'manage', [new Uint8Array(32), new Uint8Array(32), f.now()]),
    replace: async () => { const n = w.user('new'); const args = () => [f.id(f.posters[2]), f.id(n), f.now()]; await f.price(0.1); ok(await f.run(f.founder, 'manage', args())); w.tick(7 * 86400 + 10); return f.build(b, 'manage', args()); },
    liquidate: async () => { await f.open(b, 50_000, 1500); await f.open(a, 26_000, 1000); await f.calm(0.075); return f.liqTx(b, a, 500); },
    takeover: async () => { await f.open(b, 90_000, 1500); await f.open(a, 26_000, 1000); await f.calm(0.075); return f.takeoverTx(b, a, 500); },
    request: async () => { await f.open(b, 50_000, 1500); await f.open(a, 26_000, 1000); return f.askTx(f.ticket(b, a, 500)); },
    collect: async () => { await f.open(b, 50_000, 1500); await f.open(a, 26_000, 1000); const r = await f.ask(b, a, 500); await f.price(0.1); return f.collectTx(r); },
    refund: async () => { await f.open(b, 50_000, 1500); const r = await f.ask(b, a, 500); await f.price(0.1); return f.build(b, 'refund', [false, r.vault, r.salt, rnd(), f.today(), f.first(r), f.k()]); },
    lapse: async () => { await f.open(b, 50_000, 1500); const r = await f.ask(b, b, 500); await f.price(0.1); w.tick(30 * 86400 + 60); await four(); return f.build(a, 'lapse', [r.id]); },
    claim: async () => { await f.open(a, 60_000, 1000); for (let i = 0; i < 3; i++) { w.tick(100 * 86400); await four(); ok(await f.daily()); await f.open(b, 5000, 100); ok(await f.repay(a, 0)); } ok(await f.nextDay(0.1) ?? { type: 'success' }); const due = f.s().founderDue; if (due < 1n) throw new Error('nothing earned'); return f.build(f.founder, 'claim', [due, rnd()]); },
  };
  const end = async (stop) => { await f.open(a, 60_000, 1000); await f.open(b, 60_000, 1500); from = 'end'; await add('end', (V) => [...END.map((n) => f.insert(n, V.vks[n])), f.removeOp('mint'), f.removeOp('request'), f.removeOp('daily')]);
    const steps = { finish: () => f.build(a, 'finish', [f.today(), f.now()]), cancel: () => f.build(a, 'cancel', [f.id(b)]), fix: async () => { w.tick(31 * 86400); await four(); await f.price(0.1); return f.build(a, 'fix', [f.k()]); }, close: () => f.build(a, 'close', [f.id(b)]), open: async () => { ok(await f.run(b, 'close', [f.id(a)])); return f.build(a, 'open', []); }, exchange: () => f.build(b, 'exchange', [fdn(500), f.coin(fdn(500)), b.to()]) };
    for (const [n, s] of Object.entries(steps)) { const t = await s(); if (n === stop) return t; ok(w.apply(t)); } };
  for (const n of END) make[n] = () => end(n);
  const save = async (stop) => { await f.open(a, 60_000, 1500); from = 'savings'; const V = await add('savings', (S) => [f.removeOp('daily'), ...['daily', 'save', 'unsave'].map((n) => f.insert(n, S.vks[n]))]); w.tick(86400); const daily = await f.build(a, 'daily', [f.today(), ...f.counters(), f.k(), 0n]); if (stop === 'daily') return daily; ok(w.apply(daily));
    const value = f.s().modules.lookup(V.mod.pureCircuits.saveKey(f.today())); const t = await f.build(a, 'save', [1000n, f.coin((1000n * value + 999_999n) / E6), rnd(), f.today()]); if (stop === 'save') return t; ok(w.apply(t)); return f.build(a, 'unsave', [400n, L.encodeShieldedCoinInfo(L.createShieldedCoinInfo(L.rawTokenType(pad('fiden:sfdn'), f.a), 400n * E6)), rnd(), f.today()]); };
  make.save = () => save('save'); make.unsave = () => save('unsave'); make.savingsDaily = () => save('daily');
  if (!make[what]) throw new Error('unknown action; choose from ' + Object.keys(make).join(' '));
  tx = await make[what](); log = []; const t = Date.now(); const q = await tx.raw.prove(provider, L.CostModel.initialCostModel());
  // the message to sign changes when the proof is added, so public NIGHT inputs are signed after proving and before binding
  { const it = q.intents.get(1); let n = 0; for (const k of ['guaranteedUnshieldedOffer', 'fallibleUnshieldedOffer']) if (it[k]?.inputs.length) { const o = it[k]; const sig = L.signData(tx.payer.sk, it.signatureData(1)); it[k] = L.UnshieldedOffer.new(o.inputs, o.outputs, []).addSignatures(o.inputs.map(() => new L.SignatureEnabled(sig))); n++; } if (n) q.intents = new Map([[1, it]]); }
  const p = q.bind(); const s = (Date.now() - t) / 1000;
  const r = w.apply(p, { proofs: true }); console.log(`${what}: ${s.toFixed(1)}s, ledger ${r.type}${r.error ? ' ' + r.error : ''}, ${p.serialize().length} bytes | ${log.join('; ')}`); } catch (e) { console.log(what + ': ERROR ' + String(e?.stack ?? e).slice(0, 500)); } }
process.exit(0);
