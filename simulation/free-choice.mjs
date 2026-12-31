// What was the free choice worth in the first rule for refunds? A redeemer sends two requests for the same vault: one for its
// whole debt, and one for a tenth of it. The vault can pay only one of them. After a rise the redeemer collects the large one,
// after a fall the small one, and the other comes back as FDN. FDN is worth exactly $1. Five-minute prices.
// tests/v1/choice.mjs does the same with the real contract.
import fs from 'node:fs';
const market = JSON.parse(fs.readFileSync(new URL('data/night-5m.json', import.meta.url))).map((x) => x[2]);
const SMALL = 0.1, FEE = 0.005 * (1 + SMALL); // the small request compared with the large one, and the fee over both
for (const [name, steps] of [['1 hour', 12], ['1 day', 288], ['7 days', 2016]]) {
  let first = 0, now = 0, cases = 0;
  for (let i = 0; i + steps < market.length; i++) { const move = market[i + steps] / market[i] - 1;
    first += (move > 0 ? move : SMALL * move) - FEE;        // the FDN that comes back is complete
    now += (move > 0 ? move : (1 + SMALL) * move) - FEE;    // the FDN that comes back falls with NIGHT
    cases++; }
  console.log(('after ' + name).padEnd(13), 'complete refund:', (100 * first / cases).toFixed(2) + '% of the large request on average | refund that falls with NIGHT:', (100 * now / cases).toFixed(2) + '%');
}
