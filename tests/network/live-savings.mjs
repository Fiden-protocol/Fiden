// Savings (version 2) and the size of a deployment, on a real Midnight node that runs on this computer. About 3 minutes.
process.env.MODULE = 'savings'; // use the keys of the savings version of `daily`
const fs = await import('node:fs'); const { Chain } = await import('../lib/chain.mjs'); const { start, load, FIRST, LATER, fdn, L, rnd, E6 } = await import('../lib/fiden.mjs');
const H = (process.env.NODE_DIR ?? 'node') + '/'; const sponsors = JSON.parse(fs.readFileSync(H + 'sponsors.json')).map((s) => ({ dustSeed: new Uint8Array(Buffer.from(s.dust, 'hex')), nightKey: { tag: 'schnorr', value: s.night } }));
const w = await Chain.open(H + 'genesis', sponsors); let fail = 0; const pad = (t) => new Uint8Array(Buffer.from(t.padEnd(32, '\0')));
const step = async (name, fn) => { const s = Date.now(); try { const r = await fn(); console.log('ok  ', name, `(${((Date.now() - s) / 1000).toFixed(0)}s)`, r ?? ''); return true; } catch (e) { fail++; console.log('FAIL', name, String(e?.stack ?? e).slice(0, 500)); return false; } };
const good = (r) => { if (r.type !== 'success') throw new Error(r.type + ' ' + (r.error ?? '')); return `block ${r.block}, fee ${r.fee?.toFixed(2)} DUST, ${r.bytes} bytes`; }; const day = BigInt(Math.floor(w.time / 86400)); const ALL = [...FIRST, ...LATER];
await step('all 14 functions in one deployment are refused', async () => { let r; try { await start({ world: w, later: [], circuits: ALL, firstDay: day - 1n }); } catch (e) { r = String(e.message); } if (!r) throw new Error('it was accepted'); return r.slice(0, 160); });
let f; if (!await step('deploy with 8 functions', async () => { f = await start({ world: w, later: [], circuits: FIRST, firstDay: day - 1n, depth: 10_000_000 }); return good(w.lastResult); })) process.exit(1);
const S = await load('savings'), A = f.C.mod; await step('three of five keys add savings', async () => { const x = good(await w.apply(f.update([f.removeOp('daily'), ...['daily', 'save', 'unsave'].map((n) => f.insert(n, S.vks[n]))], [0, 3, 4]))); class Both { constructor(y) { this.circuits = { ...new A.Contract(y).circuits, ...new S.mod.Contract(y).circuits }; } } w.contracts[f.a] = { name: 'both', vks: {}, mod: { ...A, Contract: Both } }; return x; });
const a = w.user('a'); await step('daily update, savings version', async () => good(await w.apply(await f.build(a, 'daily', [f.today(), ...f.counters(), f.k(), 0n]))));
await step('deposit and issue 1,000 FDN', async () => { await w.give(a, fdn(60_000)); good(await f.run(a, 'deposit', [fdn(60_000)])); await w.sync(); return good(await f.mint(a, 1000)); });
const sc = L.rawTokenType(pad('fiden:sfdn'), f.a);
await step('save 500 FDN', async () => { const x = good(await f.run(a, 'save', [500n, f.coin(fdn(500)), rnd(), f.today()])); if (a.shielded(sc) !== fdn(500)) throw new Error('no sFDN'); return x; });
await step('take out 200', async () => { const d = f.fdnOf(a); const x = good(await f.run(a, 'unsave', [200n, L.encodeShieldedCoinInfo(L.createShieldedCoinInfo(sc, 200n * E6)), rnd(), f.today()])); return `${Number(f.fdnOf(a) - d) / 1e6} FDN back; ${x}`; });
await step('the state on the node is the same as the state here', async () => { const s = await w.sameState(f.a); if (!s.same) throw new Error(JSON.stringify(s)); });
console.log(fail ? fail + ' failed' : 'all ok'); process.exit(fail ? 1 : 0);
