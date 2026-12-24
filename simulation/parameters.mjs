// Which ratios and which market multiple? node parameters.mjs [part/parts]
import { simulate, SEEDS, mean, around, CALM, JULY } from './sim.mjs';

const low = { mintRatio: 2, liquidationRatio: 1.5 };
const runs = [
  ['50% in 1 hour, ratios 250/200', around(CALM, { crash: 0.5 })], ['50% in 1 hour, ratios 200/150', around(CALM, { crash: 0.5, ...low })],
  ['30% on top of July, ratios 250/200', around(JULY, { crash: 0.3 })], ['30% on top of July, ratios 200/150', around(JULY, { crash: 0.3, ...low })],
  ...[2, 4, 8, 16].map((marketMultiple) => [`60% in 1 hour, market multiple ${marketMultiple}`, around(CALM, { crash: 0.6, marketMultiple })]),
];
const [part, parts] = (process.argv[2] ?? '0/1').split('/').map(Number);
runs.forEach(([name, o], i) => {
  if (i % parts !== part) return;
  const losses = SEEDS.map((seed) => { const r = simulate({ seed, ...o }); return 100 * r.loss / r.peakDebt; });
  console.log(name.padEnd(42), 'loss, share of all debt: mean', mean(losses, (x) => x).toFixed(2) + '%', 'largest', Math.max(...losses).toFixed(2) + '%');
});
