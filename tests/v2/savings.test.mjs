// Version 2 on a running version 1: the savings functions are added with the update keys (3 of 5).
import { start, each as mk, load, L, rnd, NET, ok, eq, refused, done, fdn, E6 } from '../lib/fiden.mjs';
const f = await start(); const { w } = f; const each = mk(f); const V = await load('savings'); const A = f.C.mod;
const a = w.user('a'), b = w.user('b'), z = w.user('saver'); await f.open(a, 60_000, 2000); await f.open(b, 60_000, 2000); await f.send(a, z, fdn(1500)); await f.nextDay(0.1, 2);
const ver = () => new L.ContractOperationVersion('v4'); const ins = (n) => new L.VerifierKeyInsert(n, new L.ContractOperationVersionedVerifierKey('v4', V.vks[n]));
const upd = (ups, ks, c) => { let m = new L.MaintenanceUpdate(f.a, ups, c); ks.forEach((i) => (m = m.addSignature(BigInt(i), L.signData(f.keys[i], m.dataToSign)))); return L.Transaction.fromParts(NET, undefined, undefined, L.Intent.new(w.date(w.time + 3600)).addMaintenanceUpdate(m)); };
const ups = () => [new L.VerifierKeyRemove('daily', ver()), ins('daily'), ins('save'), ins('unsave')];
const before = JSON.stringify([f.at(a), f.fdnOf(z), f.s().lent], (_, x) => (typeof x === 'bigint' ? String(x) : x));
let two = ''; try { const r = w.apply(upd(ups(), [0, 1], 0n)); two = r.type === 'success' ? 'ACCEPTED' : 'refused'; } catch { two = 'refused'; } eq(two, 'refused', 'two keys');
ok(w.apply(upd(ups(), [0, 2, 4], 0n)));
class Both { constructor(x) { this.circuits = { ...new A.Contract(x).circuits, ...new V.mod.Contract(x).circuits }; } } w.contracts[f.a] = { name: 'both', vks: { ...f.C.vks, ...V.vks }, mod: { ...A, Contract: Both } };
eq(JSON.stringify([f.at(a), f.fdnOf(z), f.s().lent], (_, x) => (typeof x === 'bigint' ? String(x) : x)), before, 'vaults, wallets and totals after the update'); console.log('  ok   UPDATE: 2 keys are refused, 3 of 5 add savings; vaults, wallets and the token are unchanged');
const pad = (t) => new Uint8Array(Buffer.from(t.padEnd(32, '\0'))); const sc = L.rawTokenType(pad('fiden:sfdn'), f.a); const M = () => f.s().modules; const look = (m, k) => (m.member(k) ? m.lookup(k) : 0n);
const shares = () => (f.s().moduleUsed.member(pad('fiden:save:shares')) ? f.s().moduleUsed.lookup(pad('fiden:save:shares')) : 0n); const num = (x) => (typeof x === 'bigint' ? x : x.read());
const value = (d = f.today()) => M().lookup(V.mod.pureCircuits.saveKey(d)); const pot = () => look(M(), pad('fiden:save:pot'));
f.daily = async (u = f.founder) => w.apply(await f.build(u, 'daily', [f.today(), ...f.counters(), f.k(), num(shares())]));
f.save = async (u, n) => w.apply(await f.build(u, 'save', [BigInt(n), f.coin((BigInt(n) * value() + 999_999n) / E6), rnd(), f.today()]));
f.unsave = async (u, n) => w.apply(await f.build(u, 'unsave', [BigInt(n), L.encodeShieldedCoinInfo(L.createShieldedCoinInfo(sc, BigInt(n) * E6)), rnd(), f.today()]));
// FDN in wallets + what savers can claim + pot + buffer + founder + waiting = debt + losses not covered
const books = () => { const s = f.s(), c = f.counters(); const all = w.users.reduce((q, u) => q + f.fdnOf(u), 0n); const wait = c[2] * 10000n + c[3] - s.marks.interest + c[4] * 10000n + c[5] - s.marks.fees; const saved = num(shares()) * value(s.lastDay) / E6;
  const left = c[0] * E6 + (c[6] - s.covered) * E6 - all - saved - pot() - (s.buffer + s.founderDue + wait) * 10000n; if (left < 0n) throw new Error('books: ' + left); return left; };
await f.nextDay(0.1, 1); eq(value(), 1_000_000_000_000n); books();
await each('SAVE: 1,000 FDN in, only interest that was paid goes to savers, and it leaves with more', async () => { ok(await f.save(z, 1000)); eq(z.shielded(sc), fdn(1000)); eq(f.fdnOf(z), fdn(500)); books(); await f.nextDay(0.1, 20); ok(await f.repay(a, 0)); ok(await f.repay(b, 0)); books(); let i = 0; for (; i < 20; i++) { await f.nextDay(0.1, 1); books(); }
  const c = f.counters(), paid = (c[2] * 10000n + c[3]) * 10000n; const grew = num(shares()) * (value() - 1_000_000_000_000n) / E6; if (grew * 10n > paid * 4n) throw new Error('savers got more than 40%'); if (grew <= 0n) throw new Error('nothing earned'); ok(await f.unsave(z, 1000)); books(); if (f.fdnOf(z) <= fdn(1500)) throw new Error('less than put in'); return `interest paid ${Number(paid) / 1e6} FDN, savers' share so far ${Number(grew) / 1e6} FDN, still waiting ${Number(pot()) / 1e6}, wallet ${Number(f.fdnOf(z)) / 1e6}`; });
await each('HOP: in just before the daily update and out just after it loses money', async () => { await f.repay(a, 0); await f.nextDay(0.1, 1); ok(await f.save(z, 1000)); await f.nextDay(0.1, 1); const x = f.fdnOf(z); ok(await f.unsave(z, 1000)); const got = f.fdnOf(z) - x; if (got >= fdn(1000)) throw new Error('hopping pays: ' + got); books(); return 'got back ' + Number(got) / 1e6; });
await each('old functions still work after the update', async () => { ok(await f.mint(a, 100)); ok(await f.repay(b, 500)); ok(await f.redeem(b, a, 300)); books(); });
await each('nobody can take out more than they saved, or use fake shares', async () => { ok(await f.save(z, 100)); await refused(f.unsave(z, 101)); await refused(f.unsave(a, 10)); await refused(f.build(z, 'unsave', [10n, f.coin(10n * E6), rnd(), f.today()]).then((t) => w.apply(t)), 'wrong sFDN'); books(); });
done();
