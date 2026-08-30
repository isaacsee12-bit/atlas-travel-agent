// Atlas Flight Booking CLI adapter.
// Read-only: this module ONLY ever runs `atlas-flight search`.
// It never calls verify/booking/order/payment/ticketing commands.
import { execFile } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = path.join(__dirname, 'cache');
const CACHE_FILE = path.join(CACHE_DIR, 'last-successful-search.json');

const SEARCH_TIMEOUT_MS = 90_000;

function runAtlasSearch({ origin, destination, departDate, adults }) {
  const args = [
    'search',
    '--origin', String(origin),
    '--destination', String(destination),
    '--depart', String(departDate),
    '--adults', String(adults ?? 1),
    '--json',
  ];
  return new Promise((resolve, reject) => {
    execFile('atlas-flight', args, { timeout: SEARCH_TIMEOUT_MS, windowsHide: true }, (err, stdout, stderr) => {
      // The CLI reports terminal errors with a non-zero exit code but still
      // prints a JSON envelope; try to parse stdout first either way.
      const raw = (stdout || '').trim();
      if (raw) {
        try {
          return resolve(JSON.parse(raw));
        } catch {
          // fall through to hard error
        }
      }
      reject(new Error(`atlas-flight search failed: ${err?.message || stderr || 'no JSON output'}`));
    });
  });
}

async function saveCache(query, envelope) {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    const payload = { savedAt: new Date().toISOString(), query, envelope };
    await fs.writeFile(CACHE_FILE, JSON.stringify(payload, null, 2), 'utf8');
  } catch {
    // Cache failure must never break a live search.
  }
}

export async function readCache() {
  try {
    const raw = await fs.readFile(CACHE_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * A cached response may ONLY stand in for a live search when the cached query
 * exactly matches the requested origin, destination, departure date and adults.
 */
export function cacheMatchesQuery(cached, query) {
  if (!cached?.query || !query) return false;
  const norm = (v) => String(v ?? '').trim().toUpperCase();
  return (
    norm(cached.query.origin) === norm(query.origin) &&
    norm(cached.query.destination) === norm(query.destination) &&
    String(cached.query.departDate) === String(query.departDate) &&
    Number(cached.query.adults) === Number(query.adults)
  );
}

/**
 * Perform a fresh Atlas search. On failure, fall back to the most recent
 * cached successful response (clearly flagged by the caller as cached).
 *
 * Returns:
 *  { source: 'live',  envelope, searchedAt, cachedAt: null }
 *  { source: 'cache', envelope, searchedAt: cachedAt, cachedAt }
 * Throws if both live search and cache are unavailable.
 */
export async function searchFlights(query) {
  try {
    const envelope = await runAtlasSearch(query);
    if (envelope?.status === 'success' && envelope?.data?.offers) {
      await saveCache(query, envelope);
      return { source: 'live', envelope, searchedAt: new Date().toISOString(), cachedAt: null, error: null };
    }
    const code = envelope?.code || 'UNKNOWN';
    const cached = await readCache();
    if (cacheMatchesQuery(cached, query)) {
      return { source: 'cache', envelope: cached.envelope, searchedAt: cached.savedAt, cachedAt: cached.savedAt, error: `Atlas search returned ${code}` };
    }
    const err = new Error(`Atlas search returned ${code}`);
    err.atlasCode = code;
    throw err;
  } catch (err) {
    const cached = await readCache();
    if (cacheMatchesQuery(cached, query)) {
      return { source: 'cache', envelope: cached.envelope, searchedAt: cached.savedAt, cachedAt: cached.savedAt, error: err.message };
    }
    throw err;
  }
}
