import { cacheMatchesQuery } from '../server/atlas.js';

const cached = { query: { origin: 'SIN', destination: 'BKK', departDate: '2026-09-05', adults: 1 } };
const base = { origin: 'SIN', destination: 'BKK', departDate: '2026-09-05', adults: 1 };

const cases = [
  ['exact match', cached, base, true],
  ['lowercase codes still match', cached, { ...base, origin: 'sin', destination: 'bkk' }, true],
  ['different destination (DMK vs BKK)', cached, { ...base, destination: 'DMK' }, false],
  ['different origin', cached, { ...base, origin: 'KUL' }, false],
  ['different date', cached, { ...base, departDate: '2026-09-06' }, false],
  ['different adults', cached, { ...base, adults: 2 }, false],
  ['missing cache file', null, base, false],
  ['cache without query field', { savedAt: 'x' }, base, false],
];

let failed = 0;
for (const [name, cachedArg, queryArg, expected] of cases) {
  const got = cacheMatchesQuery(cachedArg, queryArg);
  const ok = got === expected;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}: expected ${expected}, got ${got}`);
}
process.exit(failed ? 1 : 0);
