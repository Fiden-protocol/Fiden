// Builds contracts/v2/savings.compact from version 1: the same contract state, with only the functions that version 2 adds or replaces.
const fs=require('fs');const D=require('path').join(__dirname,'..','contracts')+'/';let s=fs.readFileSync(D+'v1/fiden.compact','utf8');const rep=(a,b)=>{if(!s.includes(a))throw new Error('missing '+a.slice(0,60));s=s.replace(a,()=>b)};
{const a=s.indexOf('// The owner of another vault takes over'),b=s.indexOf('// ---------- once a day, by anyone ----------');if(a<0||b<a)throw new Error('redemption part');s=s.slice(0,a)+'\n'+s.slice(b)}
for(const c of['deposit','mint','repay','withdraw','liquidate','post','claim','manage'])rep('export circuit '+c+'(','circuit '+c+'(');
s=s.replace(/^circuit (deposit|mint|repay|withdraw|liquidate|post|settle|fresh|claim|manage)\([\s\S]*?\n\}\n/gm,'');
rep('// ---------- once a day, by anyone ----------',`// ---------- version 2: savings ----------
// One sFDN is a share. Its value only rises, once a day, and is paid from interest that borrowers really paid.
// Everything lives in the two maps that version 1 left empty.
export pure circuit saveKey(day: Uint<32>): Bytes<32> { return persistentHash<Vector<2, Bytes<32>>>([pad(32, "fiden:save:value"), (day as Field) as Bytes<32>]); }
circuit savePot(): Bytes<32> { return pad(32, "fiden:save:pot"); }        // millionths of FDN waiting for savers
circuit saveShares(): Bytes<32> { return pad(32, "fiden:save:shares"); }  // whole sFDN
circuit valueOn(day: Uint<32>): Uint<64> { const d = dayOf(day); return modules.lookup(disclose(saveKey(day))); }
export circuit save(shares: Uint<18>, coin: ShieldedCoinInfo, nonce: Bytes<32>, day: Uint<32>): [] {
  const n = disclose(shares); assert(n > 0, "nothing to save");
  burn(coin, up(n * valueOn(day), 1000000));
  for (const i of 0 .. 4) { const x = piece(n, i); if (x > 0) { moduleUsed.lookup(saveShares()).increment(x); } }
  mintShieldedToken(pad(32, "fiden:sfdn"), (n * 1000000) as Uint<64>, disclose(nonce), left<ZswapCoinPublicKey, ContractAddress>(disclose(ownPublicKey())));
}
// Leaving costs 0.1%, which stays with the other savers. It is more than one day can ever pay (0.055%).
export circuit unsave(shares: Uint<18>, coin: ShieldedCoinInfo, nonce: Bytes<32>, day: Uint<32>): [] {
  const n = disclose(shares); const c = disclose(coin); assert(n > 0, "nothing to take out");
  assert(c.color == tokenType(pad(32, "fiden:sfdn"), kernel.self()) && c.value == n * 1000000, "wrong sFDN");
  receiveShielded(c); sendImmediateShielded(c, shieldedBurnAddress(), c.value);
  for (const i of 0 .. 4) { const x = piece(n, i); if (x > 0) { moduleUsed.lookup(saveShares()).decrement(x); } }
  mintTo(down(n * valueOn(day) * 999, 1000000000) as Uint<64>, nonce);
}

// ---------- once a day, by anyone ----------`);
rep('feSmall: Uint<48>, losses: Uint<64>, k: Uint<32>)','feSmall: Uint<48>, losses: Uint<64>, k: Uint<32>, shares: Uint<64>)');
rep('  const newInterest = (interest - m.interest) as Uint<64>; const newFees','  const allInterest = (interest - m.interest) as Uint<64>;\n  const open0 = (X - covered) as Uint<64>;\n  const forSavers = (open0 > 0 ? 0 : down(allInterest * 4, 10)) as Uint<64>; // 40% of the interest\n  const newInterest = (allInterest - forSavers) as Uint<64>; const newFees');
rep('  // 3. debt ceiling',`  // 2b. savings: each day one thirtieth of the pot, at most 20% a year
  const S = disclose(shares); const key = disclose(saveKey(d));
  if (!moduleUsed.member(saveShares())) { moduleUsed.insertDefault(saveShares()); }
  const most = (S + down(S, 50) + 100) as Uint<64>; // room for people who join while this is on its way
  assert(!moduleUsed.lookup(saveShares()).lessThan(S) && moduleUsed.lookup(saveShares()).lessThan(most), "wrong savings total");
  const lastKey = disclose(saveKey(before));
  const value = modules.member(lastKey) ? modules.lookup(lastKey) : 1000000000000 as Uint<64>;
  const pot0 = ((modules.member(savePot()) ? modules.lookup(savePot()) : 0) + forSavers * 10000) as Uint<64>;
  const add = min64(down(down(pot0, 30) * 1000000, most) as Uint<64>, down(value * 20, 36500) as Uint<64>);
  modules.insert(savePot(), (pot0 - up(add * most, 1000000)) as Uint<64>);
  modules.insert(key, (value + add) as Uint<64>);

  // 3. debt ceiling`);
rep('  const last = days.lookup(lastDay);','  const before = lastDay; const last = days.lookup(before);');
// comments of functions that are not in version 2
rep(`// ---------- vault owner ----------
// Pays all interest up to today plus \`amount\` of the debt. Needs no price and no shared total.

`,'');
rep(`// ---------- anyone ----------
// The liquidator burns 104% of the debt that is closed and receives NIGHT worth 8% more than that.
// If the vault holds too little, they receive everything and burn its value divided by 1.08.

`,'');
rep(`// ---------- founder ----------
// Two powers in one function, to keep the contract small enough to deploy.
// Same poster twice: stop NEW FDN for 10 days, then not again for 10 days. Everything else keeps working.
// Two posters: replace the first by the second. Announced by the founder, done by anyone 7 days later.
`,'');
{const i=s.indexOf('// ---------- prices ----------');if(i<0||/circuit (post|settle|manage|claim)\(/.test(s.slice(i)))throw new Error('price part');s=s.slice(0,i).trimEnd()+'\n';}
rep('// PROTOTYPE for the Fiden whitepaper. Not audited, not for any public network.',`// PROTOTYPE for the Fiden whitepaper. Not audited, not for any public network.
//
// GENERATED from contracts/v1/fiden.compact by scripts/make-savings.cjs. Do not edit this file by hand.
// It is not a complete contract: it holds the savings functions and the new daily update that are
// added to a running version 1. The state below is the same as in version 1.`);
fs.writeFileSync(process.argv[2]??D+'v2/savings.compact',s);
