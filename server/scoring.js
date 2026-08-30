// Deterministic mission evaluation and scoring.
// No AI is involved here: every number comes from actual Atlas fields and
// every rule is a pure function of the extracted constraints.

/** Atlas time format "YYYYMMDDHHMM" (airport-local wall time). */
export function parseAtlasTime(value) {
  if (typeof value !== 'string' || value.length < 12) return null;
  const y = value.slice(0, 4);
  const mo = value.slice(4, 6);
  const d = value.slice(6, 8);
  const h = value.slice(8, 10);
  const mi = value.slice(10, 12);
  return { date: `${y}-${mo}-${d}`, time: `${h}:${mi}`, sortable: `${y}-${mo}-${d}T${h}:${mi}` };
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** Normalize one raw Atlas offer into the shape the UI and scorer use. */
export function normalizeOffer(offer) {
  const segments = Array.isArray(offer.segments) ? offer.segments : [];
  const first = segments[0] || {};
  const last = segments[segments.length - 1] || {};
  const dep = parseAtlasTime(first.departure_time);
  const arr = parseAtlasTime(last.arrival_time);
  const stops = Math.max(0, segments.length - 1);
  const totalDuration = segments.reduce((sum, s) => sum + (Number(s.duration_minutes) || 0), 0);
  return {
    offerId: offer.offer_id, // opaque; never hardcoded, only echoed back
    currency: offer.currency,
    totalPrice: offer.total_price,
    priceStatus: offer.price_status, // e.g. "reference"
    bookable: offer.bookable,
    origin: first.departure_airport,
    destination: last.arrival_airport, // DMK and BKK stay distinct
    departureDate: dep?.date ?? null,
    departureTime: dep?.time ?? null,
    arrivalDate: arr?.date ?? null,
    arrivalTime: arr?.time ?? null,
    arrivalSortable: arr?.sortable ?? null,
    stops,
    direct: stops === 0,
    flightNumbers: segments.map((s) => s.flight_number).filter(Boolean),
    carriers: [...new Set(segments.map((s) => s.carrier).filter(Boolean))],
    durationMinutes: totalDuration,
    viaAirports: segments.slice(0, -1).map((s) => s.arrival_airport),
    expireTime: offer.expire_time ?? null,
  };
}

/**
 * Evaluate one normalized offer against the constraints.
 * Returns { valid, reasons, checks }.
 */
export function evaluateOffer(offer, constraints) {
  const reasons = [];
  const checks = {};

  // Hard constraint 1: arrival before the deadline (destination-local wall time).
  const deadlineSortable = `${constraints.arrivalDate}T${constraints.arrivalDeadline}`;
  const arrivesInTime = offer.arrivalSortable !== null && offer.arrivalSortable < deadlineSortable;
  checks.arrival = arrivesInTime;
  reasons.push(
    arrivesInTime
      ? `Arrives ${offer.arrivalDate} ${offer.arrivalTime} at ${offer.destination}, before the ${constraints.arrivalDeadline} deadline.`
      : `Arrives ${offer.arrivalDate ?? '?'} ${offer.arrivalTime ?? '?'} at ${offer.destination}, after the ${constraints.arrivalDeadline} deadline on ${constraints.arrivalDate}.`,
  );

  // Hard constraint 2: total price within budget (same currency only).
  let priceOk = false;
  if (offer.currency !== constraints.currency) {
    reasons.push(`Fare is in ${offer.currency}, not ${constraints.currency}; cannot compare against budget.`);
  } else {
    priceOk = Number(offer.totalPrice) <= Number(constraints.maxTotalPrice);
    reasons.push(
      priceOk
        ? `Total ${offer.currency} ${offer.totalPrice} is within the ${constraints.currency} ${constraints.maxTotalPrice} budget.`
        : `Total ${offer.currency} ${offer.totalPrice} exceeds the ${constraints.currency} ${constraints.maxTotalPrice} budget.`,
    );
  }
  checks.price = priceOk;

  // Soft preference: direct flight.
  checks.direct = offer.direct;
  reasons.push(
    offer.direct
      ? 'Direct flight, matching the stated preference.'
      : `${offer.stops} stop${offer.stops > 1 ? 's' : ''}${offer.viaAirports.length ? ` via ${offer.viaAirports.join(', ')}` : ''}; direct was preferred.`,
  );

  return { valid: arrivesInTime && priceOk, reasons, checks };
}

/**
 * Mission Score 0-100, deterministic, only meaningful for valid offers:
 *  - Price efficiency   0-40: cheaper relative to budget scores higher
 *  - Directness         0-30: direct = 30, one stop = 8, more = 0
 *  - Arrival buffer     0-20: more slack before the deadline scores higher (caps at 3h)
 *  - Speed              0-10: relative to the fastest valid option
 * Invalid offers score 0. Ties break on lower price, then earlier arrival.
 */
export function scoreOffers(evaluated, constraints) {
  const valid = evaluated.filter((o) => o.evaluation.valid);
  const fastest = valid.length ? Math.min(...valid.map((o) => o.durationMinutes || Infinity)) : null;
  const deadlineMin = toMinutes(constraints.arrivalDeadline);

  for (const o of evaluated) {
    if (!o.evaluation.valid) {
      o.missionScore = 0;
      continue;
    }
    const priceScore = 40 * Math.max(0, 1 - o.totalPrice / constraints.maxTotalPrice);
    const directScore = o.stops === 0 ? 30 : o.stops === 1 ? 8 : 0;
    const arrivalMin = o.arrivalTime ? toMinutes(o.arrivalTime) : deadlineMin;
    const bufferMin = Math.max(0, deadlineMin - arrivalMin);
    const bufferScore = 20 * Math.min(bufferMin, 180) / 180;
    const speedScore = fastest && o.durationMinutes ? 10 * (fastest / o.durationMinutes) : 0;
    o.missionScore = Math.round(priceScore + directScore + bufferScore + speedScore);
  }

  const ranked = [...evaluated].sort((a, b) => {
    if (a.evaluation.valid !== b.evaluation.valid) return a.evaluation.valid ? -1 : 1;
    if (b.missionScore !== a.missionScore) return b.missionScore - a.missionScore;
    if (a.totalPrice !== b.totalPrice) return a.totalPrice - b.totalPrice;
    return (a.arrivalSortable || '').localeCompare(b.arrivalSortable || '');
  });

  return {
    ranked,
    recommendation: ranked.find((o) => o.evaluation.valid) ?? null,
    // Next two ranked options; each keeps its own pass/fail verdict so the UI
    // can clearly mark any alternative that fails a hard constraint.
    alternatives: ranked.slice(1, 3),
  };
}

/** Full deterministic pipeline over a raw Atlas envelope. */
export function evaluateEnvelope(envelope, constraints) {
  const rawOffers = envelope?.data?.offers ?? [];
  const evaluated = rawOffers.map((raw) => {
    const offer = normalizeOffer(raw);
    return { ...offer, evaluation: evaluateOffer(offer, constraints) };
  });
  return scoreOffers(evaluated, constraints);
}
