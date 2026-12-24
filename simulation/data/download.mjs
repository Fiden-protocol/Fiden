// Downloads the NIGHT prices again from Binance: node download.mjs   (writes night-5m.new.json and night-1h.new.json)
import fs from 'node:fs';
const start = Date.parse('2026-03-11T00:00:00Z'), end = Date.now();
const fetchAll = async (interval, ms) => { const jobs = [], out = []; for (let t = start; t < end; t += ms * 1000) jobs.push(t); let i = 0;
  await Promise.all([1, 2, 3, 4].map(async () => { while (i < jobs.length) { const t = jobs[i++]; const r = await fetch(`https://api.binance.com/api/v3/klines?symbol=NIGHTUSDT&interval=${interval}&startTime=${t}&endTime=${t + ms * 1000 - 1}&limit=1000`); if (!r.ok) throw new Error('HTTP ' + r.status); out.push(...await r.json()); } })); return out.sort((a, b) => a[0] - b[0]); };
fs.writeFileSync('night-5m.new.json', JSON.stringify((await fetchAll('5m', 3e5)).map((x) => [x[0], +x[3], +x[4]])));
fs.writeFileSync('night-1h.new.json', JSON.stringify((await fetchAll('1h', 36e5)).map((x) => [x[0], +x[1], +x[2], +x[3], +x[4]])));
