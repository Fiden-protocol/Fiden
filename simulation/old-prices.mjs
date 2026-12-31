// Can a redeemer profit while FDN is worth exactly $1? Five-minute prices; one price record every five minutes, at most 10% per step.
import fs from 'node:fs';
const K = JSON.parse(fs.readFileSync(new URL('data/night-5m.json', import.meta.url))); // [time, low, close]
const market = K.map((x) => x[2]), record = [market[0]];
for (let i = 1; i < market.length; i++) record.push(Math.max(record[i - 1] * 0.9, Math.min(record[i - 1] * 1.1, market[i])));
const high = (i) => Math.max(record[i], record[i - 1]);
const FEE = 0.005, SELL = 0.002; // redemption fee, and the cost of selling NIGHT
const all = new Set(K.map((x) => Math.floor(x[0] / 864e5))).size;

// one step: the redeemer picks the best record of the last 20 minutes
{ let n = 0; const days = new Set(); for (let j = 6; j < market.length; j++) { let best = -1; for (let i = j - 3; i <= j; i++) best = Math.max(best, market[j] * (1 - SELL) / high(i) - 1 - FEE); if (best > 0) { n++; days.add(Math.floor(K[j][0] / 864e5)); } }
  console.log('one step, any record of 20 minutes: profit possible at', (100 * n / market.length).toFixed(1) + '% of all moments, on', (100 * days.size / all).toFixed(0) + '% of all days'); }
// two steps: the first record after the request, or the one before it if that is higher
{ let n = 0, sum = 0, cases = 0; for (let j = 6; j < market.length - 2; j++) { const gain = market[j + 1] * (1 - SELL) / Math.max(record[j + 1], record[j]) - 1 - FEE; cases++; sum += gain; if (gain > 0) n++; }
  console.log('two steps, next record: profit at settlement in', n, 'of', cases, 'moments, mean result', (100 * sum / cases).toFixed(2) + '%'); }
// the same two steps, but the next record may be made from posts that are older than the request (up to 5 minutes). The redeemer sees
// those posts, waits, and asks only when NIGHT has risen since. This is why Fiden wants all five posts to be newer than the request.
{ const late = [market[0]]; for (let i = 1; i < market.length; i++) late.push(Math.max(late[i - 1] * 0.9, Math.min(late[i - 1] * 1.1, market[i - 1])));
  let n = 0, best = 0, cases = 0; const days = new Set(); for (let j = 6; j < market.length - 1; j++) { const gain = market[j + 1] * (1 - SELL) / Math.max(late[j + 1], late[j]) - 1 - FEE; cases++; if (gain > 0) { n++; days.add(Math.floor(K[j][0] / 864e5)); } best = Math.max(best, gain); }
  console.log('two steps, next record made from posts before the request: profit possible at', n, 'of', cases, 'moments, on', (100 * days.size / all).toFixed(0) + '% of all days, at most', (100 * best).toFixed(1) + '%'); }
// the worst real falls
for (const [name, k] of [['20 minutes', 4], ['1 hour', 12], ['24 hours', 288]]) { let worst = 0, at = 0; for (let i = k; i < market.length; i++) { let low = Infinity; for (let q = i - k + 1; q <= i; q++) low = Math.min(low, K[q][1]); const fall = low / market[i - k] - 1; if (fall < worst) { worst = fall; at = K[i][0]; } } console.log('largest real fall in', name + ':', (100 * worst).toFixed(1) + '%', new Date(at).toISOString()); }
