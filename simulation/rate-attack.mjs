// Somebody redeems on purpose to push the interest rate up. The curve of the whitepaper, with and without the limit of 1 point a day.
const curve = (m) => Math.min(0.2, m <= 0.01 ? 0.03 + 3 * m : 0.06 + 3.5 * (m - 0.01));
const run = (share, days, limit) => { let m = 0, r = 0.03, peak = 0, day = 0; for (let d = 1; d <= 90; d++) { m += ((d <= days ? share : 0) - m) / 7; r = Math.min(curve(m), r + limit); if (r > peak) { peak = r; day = d; } } return `${(100 * peak).toFixed(1)}% on day ${day}`; };
for (const [share, days] of [[0.35, 1], [0.1, 5], [0.05, 15]]) console.log(`${100 * share}% of all debt a day for ${days} days: cost ${(100 * share * days * 0.005).toFixed(3)}% of all debt | without limit ${run(share, days, 1)} | with limit ${run(share, days, 0.01)}`);
