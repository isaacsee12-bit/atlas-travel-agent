import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { searchFlights } from './atlas.js';
import { evaluateEnvelope } from './scoring.js';
import { extractConstraints, explainRecommendation, qwenConfigured } from './qwen.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json());

const PORT = Number(process.env.PORT) || 3001;

// Simulated disruption (demo assumption): the traveller's original journey.
const DISRUPTED_JOURNEY = {
  status: 'FLIGHT DISRUPTED',
  flightNumber: 'TR606',
  route: 'SIN → BKK',
  departure: '2026-09-04 21:55',
  arrival: '2026-09-04 23:25',
  reason: 'Cancelled - simulated disruption for demo purposes',
};

const DEFAULT_MISSION =
  'My flight was cancelled and I have a client meeting in Bangkok at 9 AM on 5 September. Get me there before then, under US$300, preferably direct.';

// Last successful mission constraints, reused by "Refresh live Atlas options".
let lastMission = null;

function shapeResult({ mission, constraints, constraintsSource, search, explanation }) {
  const { ranked, recommendation, alternatives } = evaluateEnvelope(search.envelope, constraints);
  return {
    mission,
    constraints,
    constraintsSource,
    source: search.source, // 'live' | 'cache'
    searchedAt: search.searchedAt,
    cachedAt: search.cachedAt,
    searchError: search.error,
    referenceOnly: ranked.some((o) => o.priceStatus === 'reference'),
    recommendation,
    alternatives,
    allOffers: ranked,
    offerCount: ranked.length,
    explanation,
    disruptedJourney: DISRUPTED_JOURNEY,
  };
}

async function runPipeline(mission) {
  // 1. Qwen: natural language -> structured constraints
  const { constraints, source: constraintsSource } = await extractConstraints(mission);

  // 2. Atlas CLI: fresh live search (read-only), with cache fallback
  const search = await searchFlights({
    origin: constraints.origin,
    destination: constraints.destination,
    departDate: constraints.departDate,
    adults: constraints.adults,
  });

  // 3. Deterministic evaluation happens inside shapeResult/evaluateEnvelope.

  // 4. Qwen: explain the deterministic outcome (narrative only)
  const { ranked, recommendation, alternatives } = evaluateEnvelope(search.envelope, constraints);
  void ranked;
  const explanation = await explainRecommendation({ mission, constraints, recommendation, alternatives });

  lastMission = mission;
  return shapeResult({ mission, constraints, constraintsSource, search, explanation });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, qwenConfigured: qwenConfigured() });
});

app.get('/api/disruption', (_req, res) => {
  res.json({ disruptedJourney: DISRUPTED_JOURNEY, defaultMission: DEFAULT_MISSION });
});

app.post('/api/rescue', async (req, res) => {
  const mission = (req.body?.mission || '').trim() || DEFAULT_MISSION;
  try {
    const result = await runPipeline(mission);
    res.json(result);
  } catch (err) {
    res.status(502).json({
      error: 'Atlas search failed and no cached result is available.',
      detail: err?.message || String(err),
    });
  }
});

app.post('/api/refresh', async (_req, res) => {
  const mission = lastMission || DEFAULT_MISSION;
  try {
    const result = await runPipeline(mission);
    res.json(result);
  } catch (err) {
    res.status(502).json({
      error: 'Atlas search failed and no cached result is available.',
      detail: err?.message || String(err),
    });
  }
});

// Serve the built frontend in production/demo mode.
const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist));
app.get(/^(?!\/api\/).*/, (_req, res) => {
  res.sendFile(path.join(clientDist, 'index.html'), (err) => {
    if (err) res.status(503).send('Frontend not built yet. Run: npm run build');
  });
});

app.listen(PORT, () => {
  console.log(`TripGuard AI server listening on http://localhost:${PORT}`);
  console.log(`Qwen integration: ${qwenConfigured() ? 'configured' : 'not configured (deterministic fallback active)'}`);
});
