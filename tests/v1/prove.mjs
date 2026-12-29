// REAL proofs with Midnight's browser prover, then checked by the ledger code. node prove.mjs <action> ...
import * as Z3 from '@midnightntwrk/zkir-v3'; import * as Z2 from '@midnightntwrk/zkir-v2';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { start, ok, fdn, usd, L, rnd } from '../lib/fiden.mjs'; import { OUT } from '../lib/world.mjs';
const zk = (l) => (l.startsWith('midnight/') ? Z2 : Z3); const SRS = 'https://srs.midnight.network/', cache = process.env.SRS ?? path.join(os.homedir(), '.cache', 'midnight-srs'); // public setup files, about 40 MB, downloaded once
const file = async (n) => { const p = path.join(cache, n); if (fs.existsSync(p)) return new Uint8Array(fs.readFileSync(p)); const r = await fetch(SRS + n); if (!r.ok) throw new Error(`${n}: ${r.status}`); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, new Uint8Array(await r.arrayBuffer())); return new Uint8Array(fs.readFileSync(p)); };
const params = {}, mats = {}, sizes = {};
const km = { getParams: async (k) => (params[k] ??= await file('bls_midnight_2p' + k)),
  lookupKey: async (loc) => { if (mats[loc]) return mats[loc]; const load = async (get) => ({ proverKey: await get('prover'), verifierKey: await get('verifier'), ir: await get('bzkir') });
    if (loc.startsWith('midnight/')) mats[loc] = await load((e) => { const [g, n] = loc.slice(9).split('/'); return file(`${g}/10/${n}.${e}`); });
    else { const dir = path.join(OUT, 'fiden'); if (!fs.existsSync(path.join(dir, 'keys', loc + '.prover'))) return undefined; mats[loc] = await load((e) => new Uint8Array(fs.readFileSync(path.join(dir, e === 'bzkir' ? 'zkir' : 'keys', `${loc}.${e}`)))); }
    sizes[loc] = zk(loc).Zkir.deserialize(mats[loc].ir).getK(); return mats[loc]; } };
const v2 = Z2.provingProvider(km), v3 = Z3.provingProvider(km); const base = (l) => (zk(l) === Z2 ? v2 : v3); let log = [];
const provider = { check: (p, l) => base(l).check(p, l), lookupKey: km.lookupKey, prove: async (p, l, b) => { const m = await km.lookupKey(l); await km.getParams(sizes[l]); const t = Date.now(); const r = await base(l).prove(p, l, b); log.push(`${l} (2^${sizes[l]}) ${((Date.now() - t) / 1000).toFixed(0)}s`); return r; } };
for (const what of process.argv.slice(2)) { try {
  const f = await start(); const { w } = f; const a = w.user('a'), b = w.user('b'); let tx;
  if (what === 'deposit') { w.give(a, fdn(1000)); tx = await f.build(a, 'deposit', [fdn(1000)]); }
  if (what === 'mint') { await f.deposit(a, fdn(10_000)); tx = await f.mintTx(a, 300); }
  if (what === 'repay') { await f.open(a, 10_000, 300); tx = await f.repayTx(a, 100); }
  if (what === 'withdraw') { await f.open(a, 10_000, 300); tx = await f.build(a, 'withdraw', [fdn(100), a.to(), f.today(), f.k()]); }
  if (what === 'daily') { await f.open(a, 10_000, 300); w.tick(86400); for (let j = 0; j < 4; j++) await f.price(0.1); tx = await f.dailyTx(b); }
  if (what === 'post') { w.tick(300); tx = await f.postTx(f.posters[0], 0.1, 1000); }
  if (what === 'price') { w.tick(300); for (const p of f.posters.slice(0, 5)) ok(await f.post(p, 0.1)); tx = await f.settleTx(f.posters.slice(0, 5)); }
  if (what === 'replace') { const n = w.user('new'); const args = () => [f.id(f.posters[2]), f.id(n), f.now()]; await f.price(0.1); ok(await f.run(f.founder, 'manage', args())); w.tick(7 * 86400 + 10); tx = await f.build(b, 'manage', args()); }
  if (what === 'liquidate') { await f.open(b, 50_000, 1500); await f.open(a, 26_000, 1000); await f.calm(0.075); tx = await f.liqTx(b, a, 500); }
  if (what === 'redeem') { await f.open(b, 50_000, 1500); await f.open(a, 26_000, 1000); tx = await f.redeemTx(b, a, 500); }
  log = []; const t = Date.now(); const q = await tx.raw.prove(provider, L.CostModel.initialCostModel());
  // the message to sign changes when the proof is added, so public NIGHT inputs are signed after proving and before binding
  { const it = q.intents.get(1); let n = 0; for (const k of ['guaranteedUnshieldedOffer', 'fallibleUnshieldedOffer']) if (it[k]?.inputs.length) { const o = it[k]; const sig = L.signData(a.sk, it.signatureData(1)); it[k] = L.UnshieldedOffer.new(o.inputs, o.outputs, []).addSignatures(o.inputs.map(() => new L.SignatureEnabled(sig))); n++; } if (n) { q.intents = new Map([[1, it]]); console.log('  signed after proving'); } }
  const p = q.bind(); const s = (Date.now() - t) / 1000;
  const r = w.apply(p, { proofs: true }); console.log(`${what}: ${s.toFixed(0)}s, ledger ${r.type}${r.error ? ' ' + r.error : ''}, ${p.serialize().length} bytes | ${log.join('; ')}`); } catch (e) { console.log(what + ': ERROR ' + String(e?.stack ?? e).slice(0, 400)); } }
process.exit(0);
