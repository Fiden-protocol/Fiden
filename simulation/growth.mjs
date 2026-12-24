// Growth from a ceiling of 100,000 FDN with enough demand to fill it. Writes results/growth.json for the chart in the whitepaper.
import fs from 'node:fs';
import { simulate, SEEDS, mean } from './sim.mjs';

const all = SEEDS.map((seed) => simulate({ seed, start: 100_000 }));
const n = (x) => Math.round(x).toLocaleString('en-US');
const first = (r, f) => r.days.findIndex(f);
console.log('days until the ceiling is 1,000,000:', first(all[0], (d) => d.limit >= 1e6), '| days until the market limit decides:', first(all[0], (d, i) => i > 0 && d.limit < all[0].days[i - 1].limit));
console.log('after', all[0].days.length, 'days, mean of eight runs: debt', n(mean(all, (r) => r.debt)), '| interest', n(mean(all, (r) => r.interest)), '| development', n(mean(all, (r) => r.development)), '| reserve', n(mean(all, (r) => r.reserve)), '=', (100 * mean(all, (r) => r.reserve / r.debt)).toFixed(2) + '% of all debt');
console.log('days with a reserve below 1%:', mean(all, (r) => r.days.filter((d) => d.reserve < d.debt * 0.01).length).toFixed(0), '| first day with income for development:', all.map((r) => first(r, (d) => d.development > 0)).join(', '));
console.log('largest debt above the ceiling:', (100 * Math.max(...all.map((r) => Math.max(...r.days.map((d) => d.debt / d.limit - 1))))).toFixed(0) + '%');
for (const debt of [1e6, 5e6]) { let reserve = 0, a = 0, b = 0; for (let d = 1; !b; d++) { const income = debt * 0.03 / 365; reserve += income * (reserve < debt * 0.01 ? 1 : 0.5); if (!a && reserve >= debt * 0.01) a = d; if (reserve >= debt * 0.05) b = d; } console.log('constant debt', n(debt), ': reserve at 1% after', a, 'days, at 5% after', b, 'days'); }
fs.writeFileSync(new URL('results/growth.json', import.meta.url), JSON.stringify(all[2].days.map((d) => ({ time: d.time, debt: Math.round(d.debt), limit: Math.round(d.limit), reserve: Math.round(d.reserve) }))));
