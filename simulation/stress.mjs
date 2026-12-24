// Stress test: node stress.mjs [part/parts]   (example: node stress.mjs 0/4)
import { simulate, SEEDS, mean, around, CALM, JULY } from './sim.mjs';

const scarce = { stock: 0.1, refill: 0.005 }; // liquidators own FDN worth 10% of all debt and find another 0.5% every hour
const events = [
  ['real prices, March to December 2026', {}],
  ['50% fall in 1 hour', around(CALM, { crash: 0.5 })],
  ['50% fall in 1 hour, no owner reacts', around(CALM, { crash: 0.5, passive: 1 })],
  ['50% fall in 1 hour, liquidators have a quarter of the money', around(CALM, { crash: 0.5, liquidatorMoney: 0.25 })],
  ['50% fall in 1 hour, no prices for 6 hours', around(CALM, { crash: 0.5, outage: 6 })],
  ['another 30% on top of the July fall', around(JULY, { crash: 0.3 })],
  ['60% fall in 1 hour', around(CALM, { crash: 0.6 })],
  ['70% fall in 24 hours', around(CALM, { crash: 0.7, crashSteps: 288 })],
  ['70% fall in 1 hour', around(CALM, { crash: 0.7 })],
];
const rules = [
  ['liquidation, FDN always for sale', {}],
  ['liquidation, FDN scarce', scarce],
  ['with takeovers, 10% spare NIGHT', { ...scarce, spare: 0.1 }],
  ['with takeovers, 20% spare NIGHT', { ...scarce, spare: 0.2 }],
];
const runs = events.flatMap(([event, e]) => rules.map(([rule, o]) => [event, rule, { ...e, ...o }]));
const [part, parts] = (process.argv[2] ?? '0/1').split('/').map(Number);

runs.forEach(([event, rule, o], i) => {
  if (i % parts !== part) return;
  const all = SEEDS.map((seed) => simulate({ seed, ...o }));
  const losses = all.map((r) => 100 * r.loss / r.peakDebt);
  const line = [event.padEnd(60), rule.padEnd(33), 'loss, share of all debt: mean', mean(losses, (x) => x).toFixed(2) + '%', 'largest', Math.max(...losses).toFixed(2) + '%'];
  if (o.crash) line.push('| closed within 24 hours', mean(all, (r) => 100 * r.liquidatedInDay / r.debtAtCrash).toFixed(0) + '%', '| taken over', mean(all, (r) => 100 * r.takenOver / r.debtAtCrash).toFixed(0) + '%', '| debt before', (mean(all, (r) => r.debtAtCrash) / 1e6).toFixed(1) + 'M');
  console.log(line.join(' '));
});
