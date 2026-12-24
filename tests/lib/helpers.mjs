// Small helpers for the tests: units, checks and the test runner.
import { L, R, rnd, NIGHT, DAY } from './world.mjs';
export { L, R, rnd, NIGHT, DAY };
export const E6 = 1_000_000n; export const E8 = 100_000_000n; export const E18 = 10n ** 18n;
export const usd = (x) => BigInt(Math.round(x * 1e8));           // price with 8 decimals
export const fdn = (x) => BigInt(Math.round(x * 1e6));
const divmod = ({ privateState }, n, d) => [privateState, [n / d, n % d]];
export const wit = (u) => ({ secret: ({ privateState }) => [privateState, u.secret], divmod });
export const up = (n, d) => (n + d - 1n) / d;

export const ok = (r) => { if (r.type !== 'success') throw new Error(`${r.type}: ${r.error}`); return r; };
let pass = 0, failn = 0, count = 0;
const [part, parts] = (process.env.PART ?? '0/1').split('/').map(Number); // run independent tests in parallel: PART=0/2 and PART=1/2
export async function test(name, fn) { if (count++ % parts !== part) return; try { const note = await fn(); pass++; console.log('  ok   ' + name + (note ? `  [${note}]` : '')); } catch (e) { failn++; console.log('  FAIL ' + name + '\n       ' + String(e?.stack ?? e).split('\n').slice(0, 6).join('\n       ')); } }
export async function refused(p, why) { let r; try { r = await p; } catch (e) { const m = String(e.message ?? e); if (why && !m.includes(why)) throw new Error('refused for the wrong reason: ' + m); return m; } if (r.type === 'success') throw new Error('was accepted, should be refused'); if (why && !String(r.error).includes(why)) throw new Error('refused for the wrong reason: ' + r.error); return r.error; }
export const eq = (a, b, m = '') => { if (a !== b) throw new Error(`${m} expected ${b}, got ${a}`); };
export const near = (a, b, tol, m = '') => { const d = a > b ? a - b : b - a; if (d > tol) throw new Error(`${m} expected about ${b}, got ${a}`); };
export const done = () => { console.log(`${pass} passed, ${failn} failed`); process.exit(failn ? 1 : 0); };
