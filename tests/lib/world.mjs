// Offline test world: runs real Compact circuits and applies the resulting transactions with
// Midnight's own ledger code (@midnightntwrk/ledger-v9). No network, no wallet, no real funds.
// NOT covered: ZK proofs (erased before applying), DUST fees, block building, real timing.
import * as L from '@midnightntwrk/ledger-v9';
import * as R from '@midnight-ntwrk/compact-runtime';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';

export { L, R };
export const NET = 'undeployed';
export const OUT = process.env.FDN_OUT ?? path.join(process.cwd(), 'out');
export const hex = (u) => Buffer.from(u).toString('hex');
export const rnd = () => new Uint8Array(randomBytes(32));
const NIGHT = '0'.repeat(64);
const DAY = 86400;

export async function load(name) {
  const dir = path.join(OUT, name);
  const mod = await import(pathToFileURL(path.join(dir, 'contract', 'index.js')).href);
  const vks = {};
  const kd = path.join(dir, 'keys');
  if (fs.existsSync(kd)) for (const f of fs.readdirSync(kd)) if (f.endsWith('.verifier')) vks[f.slice(0, -9)] = new Uint8Array(fs.readFileSync(path.join(kd, f)));
  return { name, mod, vks };
}

export class User {
  constructor(name) {
    this.name = name;
    this.secret = rnd();
    this.z = L.ZswapSecretKeys.fromSeed(rnd());
    this.local = new L.ZswapLocalState();
    this.sk = L.sampleSigningKey();
    this.vk = L.signatureVerifyingKey(this.sk);
    this.addr = L.addressFromKey(this.vk);
  }
  to() { return { bytes: L.encodeUserAddress(this.addr) }; }
  shielded(color) { return [...this.local.coins].filter((c) => c.type === color).reduce((a, c) => a + c.value, 0n); }
}

export class World {
  constructor(time = 1_800_000_000) {
    this.state = L.LedgerState.testingFromGenesis(NET, 0n, 24_000_000_000_000_000n, 0n);
    this.time = time;
    this.users = [];
    this.events = []; // so a wallet made later can catch up
    this.contracts = {};
  }
  date(t = this.time) { return new Date(t * 1000); }
  user(name) { const u = new User(name); for (const r of this.events) u.local = u.local.replayEvents(u.z, r.events); this.users.push(u); return u; }
  block(t = this.time) { return { secondsSinceEpoch: BigInt(t), secondsSinceEpochErr: 0, parentBlockHash: '0'.repeat(64), lastBlockTime: BigInt(t - 6) }; }
  tick(seconds = 6) { this.time += seconds; this.state = this.state.postBlockUpdate(this.date()); return this.time; }

  night(u) { return [...this.state.utxo.filter(u.addr)].filter((x) => x.type === NIGHT).reduce((a, x) => a + x.value, 0n); }
  // Any public token, for example the play dollar in spike 13.
  held(u, type) { return [...this.state.utxo.filter(u.addr)].filter((x) => x.type === type).reduce((a, x) => a + x.value, 0n); }
  give(u, amount) {
    this.state = this.state.testingDistributeNight(u.addr, amount, this.date());
    const c = L.ClaimRewardsTransaction.new(NET, amount, u.vk, L.sampleIntentHash(), 'Reward');
    const r = this.apply(L.Transaction.fromRewards(c.addSignature(L.signData(u.sk, c.dataToSign))));
    if (r.type !== 'success') throw new Error('faucet: ' + r.error);
  }

  // Applies a transaction exactly as built. Proofs are erased; everything else is checked.
  apply(tx, opt = {}) {
    const s = new L.WellFormedStrictness();
    s.enforceBalancing = false; // DUST fees are out of scope; NIGHT and FDN balance is checked in build()
    s.verifyNativeProofs = s.verifyContractProofs = opt.proofs ?? false;
    s.enforceLimits = opt.limits ?? true; s.verifySignatures = true;
    let v;
    try { v = tx.wellFormed(this.state, s, this.date()); } catch (e) { return { type: 'refused', error: String(e.message ?? e) }; }
    const [next, res] = this.state.apply(v, new L.TransactionContext(this.state, this.block()));
    if (res.type !== 'failure') {
      this.state = next; this.events.push(res);
      for (const u of this.users) u.local = u.local.replayEvents(u.z, res.events);
    }
    this.tick(6);
    return { type: res.type, error: res.error, segments: res.successfulSegments };
  }

  async deploy(c, args, { witnesses = {}, authority = new L.ContractMaintenanceAuthority([], 1, 0n), circuits } = {}) {
    const con = new c.mod.Contract(witnesses);
    const { currentContractState } = await con.initialState(R.createConstructorContext({}, '0'.repeat(64)), ...args);
    const st = L.ContractState.deserialize(currentContractState.serialize());
    const full = new L.ContractState();
    full.data = st.data;
    for (const id of circuits ?? st.operations()) {
      const op = new L.ContractOperation();
      if (c.vks[id]) op.verifierKey = c.vks[id];
      full.setOperation(id, op);
    }
    full.maintenanceAuthority = authority;
    const dep = new L.ContractDeploy(full);
    const tx = L.Transaction.fromParts(NET, undefined, undefined, L.Intent.new(this.date(this.time + 3600)).addDeploy(dep));
    const cost = tx.cost(L.LedgerParameters.initialParameters());
    const r = await this.apply(tx, { limits: false });
    if (r.type !== 'success') throw new Error('deploy: ' + r.error);
    this.contracts[dep.address] = c;
    return { address: dep.address, cost };
  }

  ledger(addr) { return this.contracts[addr].mod.ledger(this.rtState(addr).data); }
  rtState(addr, from = this.state) { return R.ContractState.deserialize(from.index(addr).serialize()); }

  // Runs the circuit against the CURRENT state and returns a finished transaction. It can be
  // applied later, after other transactions: that is how conflicts are tested.
  async build(u, addr, circuit, args, { witnesses = {}, time = this.time, payer = u, margin = 1 } = {}) {
    const c = this.contracts[addr]; const from = this.state;
    const contract = new c.mod.Contract(witnesses);
    const ctx = R.createCircuitContext({
      circuitId: circuit, contractAddress: addr, coinPublicKeyOrZswapState: u.z.coinPublicKey,
      contractState: this.rtState(addr), privateState: {}, time, parentBlockHash: '0'.repeat(64),
      crossContract: {
        stateProvider: { getContractState: async (_h, a) => this.rtState(a, from) },
        moduleProvider: { resolve: (a) => (this.contracts[a] ? async () => this.contracts[a].mod : undefined) },
      },
    });
    const { result, context } = await contract.circuits[circuit](ctx, ...args);
    const calls = []; const ins = []; const outs = []; const trans = [];
    for (const p of context.callProofDataTrace) {
      const q = new L.QueryContext(new L.ChargedState(L.StateValue.decode(p.initialQueryContext.state.state.encode())), p.contractAddress);
      q.block = p.initialQueryContext.block;
      const rand = p.commCommData?.commCommRand ?? L.communicationCommitmentRandomness();
      p.rand = rand; p.op = from.index(p.contractAddress).operation(p.circuitId);
      calls.push(new L.PrePartitionContractCall(p.contractAddress, p.circuitId, from.index(p.contractAddress).operation(p.circuitId),
        new L.PreTranscript(q, p.publicTranscript, p.commCommData?.commComm), p.privateTranscriptOutputs, p.input, p.output, rand, p.circuitId));
      const z = R.decodeZswapLocalState(p.zswapLocalState);
      const used = new Set();
      for (const o of z.outputs) {
        if (o.recipient.is_left) { outs.push(L.ZswapOutput.new(o.coinInfo, 1, o.recipient.left, u.z.encryptionPublicKey)); continue; }
        const out = L.ZswapOutput.newContractOwned(o.coinInfo, 1, o.recipient.right);
        const i = z.inputs.findIndex((x, k) => !used.has(k) && x.nonce === o.coinInfo.nonce && x.type === o.coinInfo.type && x.value === o.coinInfo.value);
        if (i >= 0) { used.add(i); trans.push(L.ZswapTransient.newFromContractOwnedOutput({ ...z.inputs[i], mt_index: 0n }, 1, out)); } else outs.push(out);
      }
      z.inputs.forEach((x, k) => { if (!used.has(k)) ins.push(L.ZswapInput.newContractOwned(x, 1, p.contractAddress, from.zswap)); });
    }
    const params = L.LedgerParameters.initialParameters();
    const ttl = this.date(this.time + 3600);
    let tx = L.Transaction.fromParts(NET).addCalls({ tag: 'specific', value: 1 }, calls, params, ttl, ins, outs, trans);
    if (margin !== 1) tx = this.addMargin(tx, context.callProofDataTrace, calls, params, ttl, margin);

    // NIGHT: add the payouts the contract promised and the inputs the payer owes.
    const intent = tx.intents.get(1);
    const paid = []; const tr = [];
    for (const a of intent.actions) for (const [part, t] of [['g', a.guaranteedTranscript], ['f', a.fallibleTranscript]]) if (t) {
      tr.push(part);
      for (const [[tt, to], v] of t.effects.claimedUnshieldedSpends) if (to.tag === 'user') paid.push({ part, value: v, owner: to.address, type: tt.raw });
    }
    for (const part of ['g', 'f']) {
      const seg = part === 'g' ? 0 : 1;
      const o = paid.filter((x) => x.part === part).map(({ part: _p, ...x }) => x);
      const inputs = [];
      for (const [t, v] of tx.imbalances(seg)) if (t.tag === 'unshielded') {
      const owed = -v;
      // imbalance counts money leaving the contract as surplus; a deposit shows up as a deficit
      if (owed > 0n) {
        let got = 0n;
        for (const x of from.utxo.filter(payer.addr)) { if (got >= owed) break; if (x.type !== t.raw) continue; inputs.push({ value: x.value, owner: payer.vk, type: x.type, intentHash: x.intentHash, outputNo: x.outputNo }); got += x.value; }
        if (got < owed) throw new Error(`${payer.name} has too little ${t.raw === NIGHT ? 'NIGHT' : 'of a public token'}: needs ${owed}, has ${got}`);
        if (got > owed) o.push({ value: got - owed, owner: payer.addr, type: t.raw });
      }
      }
      if (inputs.length || o.length) intent[part === 'g' ? 'guaranteedUnshieldedOffer' : 'fallibleUnshieldedOffer'] = L.UnshieldedOffer.new(inputs, o, []);
    }
    for (const k of ['guaranteedUnshieldedOffer', 'fallibleUnshieldedOffer']) {
      const f = intent[k];
      if (f?.inputs.length) { const sig = L.signData(payer.sk, intent.signatureData(1)); intent[k] = f.addSignatures(f.inputs.map(() => new L.SignatureEnabled(sig))); }
    }
    tx.intents = new Map([[1, intent]]);

    // Shielded tokens: the payer spends coins to cover what the circuit asked for.
    for (const seg of [0, 1]) for (const [t, v] of tx.imbalances(seg)) if (t.tag === 'shielded' && v < 0n) {
      let got = 0n; let local = payer.local; let offer;
      for (const coin of payer.local.coins) {
        if (got >= -v) break; if (coin.type !== t.raw) continue;
        const [nl, inp] = local.spend(payer.z, coin, seg); local = nl; got += coin.value;
        const part = L.ZswapOffer.fromInput(inp, coin.type, coin.value); offer = offer ? offer.merge(part) : part;
      }
      if (got < -v) throw new Error(`${payer.name} has too few shielded tokens: needs ${-v}, has ${got}`);
      if (got > -v) { const ch = L.createShieldedCoinInfo(t.raw, got + v); offer = offer.merge(L.ZswapOffer.fromOutput(L.ZswapOutput.new(ch, seg, payer.z.coinPublicKey, payer.z.encryptionPublicKey), ch.type, ch.value)); }
      // merge by hand: addZswapOffer replaces an offer that is already there
      if (seg === 0) tx.guaranteedOffer = tx.guaranteedOffer ? tx.guaranteedOffer.merge(offer) : offer;
      else { const m = tx.fallibleOffer ?? new Map(); const old = m.get(1); m.set(1, old ? old.merge(offer) : offer); tx.fallibleOffer = m; }
    }
    const left = [];
    for (const seg of [0, 1]) for (const [t, v] of tx.imbalances(seg)) if (t.tag !== 'dust' && v !== 0n) left.push(`${t.tag}:${v}`);
    if (left.length) throw new Error('unbalanced: ' + left.join(', '));
    const fin = tx.eraseProofs(); fin.result = result; fin.parts = tr.join(''); fin.calls = calls.length;
    fin.priced = tx.cost(params); fin.raw = tx; fin.payer = payer; // raw: still provable
    return fin;
  }
  // Gives every call a larger gas budget than it needs now. Without it, a call is refused when a
  // neighbouring record in the same map grows by even one byte before it lands (spike 13).
  addMargin(tx, trace, calls, params, ttl, margin) {
    const more = (t) => t && { ...t, gas: Object.fromEntries(Object.entries(t.gas).map(([k, v]) => [k, k === 'bytesDeleted' ? 0n : BigInt(Math.ceil(Number(v) * margin)) + (k === 'bytesWritten' ? 3000n : 0n)])) };
    let intent = L.Intent.new(ttl);
    tx.intents.get(1).actions.forEach((c, i) => {
      const k = trace.findIndex((p) => p.contractAddress === c.address && p.circuitId === String(c.entryPoint)); const p = trace[k];
      if (!p?.rand) throw new Error('no call data for ' + c.entryPoint);
      intent = intent.addCall(new L.ContractCallPrototype(c.address, p.circuitId, p.op, more(c.guaranteedTranscript), more(c.fallibleTranscript), p.privateTranscriptOutputs, p.input, p.output, p.rand, p.circuitId));
    });
    const out = L.Transaction.fromParts(NET, tx.guaranteedOffer, tx.fallibleOffer?.get(1), undefined);
    out.intents = new Map([[1, intent]]);
    return out;
  }
  async run(u, addr, circuit, args, o) { return this.apply(await this.build(u, addr, circuit, args, o)); }
}
export { NIGHT, DAY };
