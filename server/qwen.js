// Alibaba Cloud Model Studio (Qwen) integration via the OpenAI-compatible API.
// Qwen is used for exactly two things:
//   1. Turning the traveller's natural-language mission into structured constraints.
//   2. Explaining the deterministic recommendation in natural language.
// Qwen never creates or modifies flight facts, prices, or timings: all facts
// shown to the user come from the normalized Atlas data, not from model output.

const API_KEY = process.env.QWEN_API_KEY || '';
const BASE_URL = (process.env.QWEN_BASE_URL || 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1').replace(/\/$/, '');
const MODEL = process.env.QWEN_MODEL || 'qwen3.7-plus';
const TIMEOUT_MS = 30_000;

export function qwenConfigured() {
  return Boolean(API_KEY) && API_KEY !== 'your-dashscope-api-key-here';
}

async function chat(messages, { json = false } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        temperature: 0,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Qwen API HTTP ${res.status}`);
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) throw new Error('Qwen API returned empty content');
    return content;
  } finally {
    clearTimeout(timer);
  }
}

const CONSTRAINT_SYSTEM = `You extract structured travel constraints from a traveller's request.
Respond with ONLY a JSON object, no prose. Schema:
{
  "origin": "IATA airport code",
  "destination": "IATA airport code (keep distinct airports distinct, e.g. DMK vs BKK)",
  "departDate": "YYYY-MM-DD",
  "arrivalDate": "YYYY-MM-DD (date by which the traveller must arrive, usually same as departDate)",
  "arrivalDeadline": "HH:MM 24h, destination-local time the traveller must arrive before",
  "maxTotalPrice": number,
  "currency": "ISO 4217 code, e.g. USD",
  "adults": number,
  "preferDirect": boolean
}
Never invent flights, prices, or times. Only extract constraints from the text.`;

function fallbackConstraints() {
  // Deterministic demo fallback (used when Qwen is unavailable).
  return {
    origin: 'SIN',
    destination: 'BKK',
    departDate: '2026-09-05',
    arrivalDate: '2026-09-05',
    arrivalDeadline: '09:00',
    maxTotalPrice: 300,
    currency: 'USD',
    adults: 1,
    preferDirect: true,
  };
}

/**
 * Extract constraints from the mission text with Qwen.
 * Returns { constraints, source: 'qwen' | 'fallback' }.
 */
export async function extractConstraints(mission) {
  if (!qwenConfigured()) {
    return { constraints: fallbackConstraints(), source: 'fallback' };
  }
  try {
    const content = await chat([
      { role: 'system', content: CONSTRAINT_SYSTEM },
      { role: 'user', content: mission },
    ], { json: true });
    const parsed = JSON.parse(content);
    const fb = fallbackConstraints();
    const constraints = {
      origin: parsed.origin || fb.origin,
      destination: parsed.destination || fb.destination,
      departDate: parsed.departDate || fb.departDate,
      arrivalDate: parsed.arrivalDate || parsed.departDate || fb.arrivalDate,
      arrivalDeadline: parsed.arrivalDeadline || fb.arrivalDeadline,
      maxTotalPrice: Number(parsed.maxTotalPrice) > 0 ? Number(parsed.maxTotalPrice) : fb.maxTotalPrice,
      currency: parsed.currency || fb.currency,
      adults: Number(parsed.adults) > 0 ? Number(parsed.adults) : fb.adults,
      preferDirect: parsed.preferDirect !== false,
    };
    return { constraints, source: 'qwen' };
  } catch {
    return { constraints: fallbackConstraints(), source: 'fallback' };
  }
}

/**
 * Ask Qwen to explain the deterministic outcome. The model only receives
 * already-computed facts and scores, and only produces narrative text.
 * Returns { text, source: 'qwen' | 'fallback' }.
 */
export async function explainRecommendation({ mission, constraints, recommendation, alternatives }) {
  const factLines = (o) =>
    `${o.flightNumbers.join(' + ')} | ${o.origin} ${o.departureTime} -> ${o.destination} ${o.arrivalTime} | ${o.currency} ${o.totalPrice} | ${o.direct ? 'direct' : `${o.stops} stop(s)`} | Mission Score ${o.missionScore} | ${o.evaluation.reasons.join(' ')}`;

  const facts = recommendation
    ? [
        `Recommended: ${factLines(recommendation)}`,
        ...alternatives.map((o, i) => `Alternative ${i + 1}: ${factLines(o)}`),
      ].join('\n')
    : 'No offer satisfied all hard constraints.';

  const fallbackText = recommendation
    ? `${recommendation.flightNumbers.join(' + ')} is the top-ranked recovery option with a Mission Score of ${recommendation.missionScore}/100: it departs ${recommendation.origin} at ${recommendation.departureTime} and arrives at ${recommendation.destination} at ${recommendation.arrivalTime}, ahead of the ${constraints.arrivalDeadline} deadline, at ${recommendation.currency} ${recommendation.totalPrice}, within the ${constraints.currency} ${constraints.maxTotalPrice} budget${recommendation.direct ? ', and it is direct as preferred' : ''}.`
    : 'No returned flight satisfies every hard constraint; review the per-flight reasons below.';

  if (!qwenConfigured()) {
    return { text: fallbackText, source: 'fallback' };
  }
  try {
    const text = await chat([
      {
        role: 'system',
        content:
          'You are a travel operations assistant. Explain the given deterministic recommendation and its trade-offs in 2-4 concise sentences. ' +
          'Use ONLY the facts provided. Never invent or alter flights, times, airports, prices, or scores. Do not suggest booking or payment.',
      },
      {
        role: 'user',
        content: `Traveller mission: "${mission}"\nConstraints: arrive ${constraints.destination} before ${constraints.arrivalDeadline} on ${constraints.arrivalDate}, budget ${constraints.currency} ${constraints.maxTotalPrice}, direct preferred: ${constraints.preferDirect}.\nDeterministic results:\n${facts}`,
      },
    ]);
    return { text: text.trim(), source: 'qwen' };
  } catch {
    return { text: fallbackText, source: 'fallback' };
  }
}
