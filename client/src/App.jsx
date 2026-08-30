import { useEffect, useRef, useState } from 'react';
import { fetchDisruption, rescueTrip, refreshOptions } from './api.js';

const TIMELINE_STEPS = [
  'Understanding mission',
  'Extracting constraints with Alibaba Cloud Qwen',
  'Searching Atlas live inventory',
  'Checking hard constraints',
  'Ranking viable recovery options',
  'Recovery plan ready',
];

function fmtDuration(minutes) {
  if (!minutes && minutes !== 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

function ScoreRing({ score }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const filled = (score / 100) * c;
  return (
    <div className="score-ring" title={`Mission Score ${score}/100`}>
      <svg width="64" height="64" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r={r} className="score-ring-bg" />
        <circle
          cx="32" cy="32" r={r}
          className="score-ring-fg"
          strokeDasharray={`${filled} ${c}`}
        />
      </svg>
      <span className="score-value">{score}</span>
    </div>
  );
}

function FlightCard({ offer, variant }) {
  if (!offer) return null;
  const failed = !offer.evaluation.valid;
  return (
    <div className={`flight-card ${variant} ${failed ? 'failed' : ''}`}>
      {failed && <div className="fail-banner">Does not meet hard constraints</div>}
      <div className="flight-card-head">
        <span className="flight-numbers">{offer.flightNumbers.join(' + ')}</span>
        <ScoreRing score={offer.missionScore} />
      </div>
      <div className="flight-route">
        <div className="flight-point">
          <span className="flight-time">{offer.departureTime}</span>
          <span className="flight-airport">{offer.origin}</span>
        </div>
        <div className="flight-path">
          <span className="flight-duration">{fmtDuration(offer.durationMinutes)}</span>
          <div className="flight-line">
            <span className={`dot ${offer.direct ? 'direct' : 'stop'}`} />
          </div>
          <span className="flight-stops">
            {offer.direct ? 'Direct' : `${offer.stops} stop${offer.stops > 1 ? 's' : ''} via ${offer.viaAirports.join(', ')}`}
          </span>
        </div>
        <div className="flight-point right">
          <span className="flight-time">{offer.arrivalTime}</span>
          <span className="flight-airport">{offer.destination}</span>
        </div>
      </div>
      <div className="flight-meta">
        <span className="flight-price">{offer.currency} {Number(offer.totalPrice).toFixed(2)}</span>
        <span className="flight-date">{offer.departureDate}</span>
      </div>
      <ul className="reason-list">
        {offer.evaluation.reasons.map((r, i) => (
          <li key={i} className={r.startsWith('Arrives') && !offer.evaluation.checks.arrival ? 'fail' : (r.includes('exceeds') || r.includes('after the') || r.includes('not ')) ? 'fail' : 'pass'}>
            {r}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function App() {
  const [disruption, setDisruption] = useState(null);
  const [mission, setMission] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(-1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const timers = useRef([]);

  useEffect(() => {
    fetchDisruption()
      .then((d) => {
        setDisruption(d.disruptedJourney);
        setMission(d.defaultMission);
      })
      .catch(() => {});
    return () => timers.current.forEach(clearTimeout);
  }, []);

  function startTimeline() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setStep(0);
    TIMELINE_STEPS.forEach((_, i) => {
      if (i === 0) return;
      timers.current.push(setTimeout(() => setStep(i), i * 1400));
    });
  }

  async function run(action) {
    setLoading(true);
    setError(null);
    startTimeline();
    try {
      const data = await action();
      // Let the timeline finish its animation, then show results.
      await new Promise((resolve) => {
        timers.current.push(setTimeout(resolve, TIMELINE_STEPS.length * 1400 + 200));
      });
      setResult(data);
    } catch (e) {
      setError(e.message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const isCached = result?.source === 'cache';

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">✈</span>
          <h1>TripGuard AI</h1>
          <span className="brand-sub">Travel Operations Dashboard</span>
        </div>
        {result && !isCached && <span className="badge badge-live">Atlas Live Search</span>}
        {isCached && <span className="badge badge-cached">Cached Atlas result — not current fare</span>}
      </header>

      <main className="grid">
        <section className="panel disruption-panel">
          <div className="panel-title">
            <span className="pulse" />
            <h2>{disruption?.status ?? 'FLIGHT DISRUPTED'}</h2>
          </div>
          {disruption && (
            <div className="disruption-body">
              <div className="disruption-route">
                <span className="big-flight">{disruption.flightNumber}</span>
                <span className="route">{disruption.route}</span>
              </div>
              <div className="disruption-times">
                <span>Departs {disruption.departure}</span>
                <span>Arrives {disruption.arrival}</span>
              </div>
              <p className="disruption-reason">{disruption.reason}</p>
            </div>
          )}

          <label className="mission-label" htmlFor="mission">Mission</label>
          <textarea
            id="mission"
            className="mission-input"
            rows={4}
            value={mission}
            onChange={(e) => setMission(e.target.value)}
            placeholder="Describe your situation and where you need to be…"
          />
          <div className="cta-row">
            <button className="cta" disabled={loading} onClick={() => run(() => rescueTrip(mission))}>
              {loading ? 'Working…' : 'Rescue my trip'}
            </button>
            <button className="cta secondary" disabled={loading} onClick={() => run(refreshOptions)}>
              Refresh live Atlas options
            </button>
          </div>

          {(loading || result) && (
            <div className="timeline">
              {TIMELINE_STEPS.map((label, i) => (
                <div
                  key={label}
                  className={`timeline-step ${step > i || (!loading && result) ? 'done' : step === i ? 'active' : ''}`}
                >
                  <span className="timeline-dot" />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          )}
          {error && <div className="error-box">{error}</div>}
        </section>

        <section className="panel results-panel">
          {!result && !loading && (
            <div className="empty-state">
              <p>No recovery plan yet.</p>
              <p>Describe the mission and press <strong>Rescue my trip</strong>.</p>
            </div>
          )}

          {result && (
            <>
              <div className="constraints-strip">
                <span>Arrive <strong>{result.constraints.destination}</strong> before <strong>{result.constraints.arrivalDeadline}</strong> on {result.constraints.arrivalDate}</span>
                <span>Budget <strong>{result.constraints.currency} {result.constraints.maxTotalPrice}</strong></span>
                <span>{result.constraints.preferDirect ? 'Direct preferred' : 'Connections OK'}</span>
                <span className="constraints-source">
                  Constraints: {result.constraintsSource === 'qwen' ? 'Alibaba Cloud Qwen' : 'deterministic fallback'}
                </span>
              </div>

              {result.searchError && isCached && (
                <div className="warning-box">
                  Live Atlas search failed ({result.searchError}). Showing the most recently cached real Atlas response — not a current fare.
                </div>
              )}
              {result.referenceOnly && (
                <div className="notice-box">
                  Atlas returned reference fares (bookable=false). This prototype is search-and-compare only — no fare verification, booking, payment, or ticketing.
                  See <a href="https://resources.atriptech.com/api-wen-dang/api-reference/booking-apis/price-compare-search#price-compare-search" target="_blank" rel="noreferrer">Price search &amp; comparison notes</a>.
                </div>
              )}

              {result.recommendation ? (
                <>
                  <h2 className="section-title">Recommended recovery</h2>
                  <FlightCard offer={result.recommendation} variant="recommended" />
                  {result.explanation?.text && (
                    <p className="explanation">
                      {result.explanation.text}
                      <span className="explanation-source">
                        {result.explanation.source === 'qwen' ? ' — explained by Alibaba Cloud Qwen' : ' — deterministic explanation'}
                      </span>
                    </p>
                  )}
                  {result.alternatives.length > 0 && (
                    <>
                      <h2 className="section-title">Alternatives</h2>
                      <div className="alternatives-grid">
                        {result.alternatives.map((o) => (
                          <FlightCard key={o.offerId} offer={o} variant="alternative" />
                        ))}
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div className="warning-box">No returned flight satisfies every hard constraint. See the full evaluation below.</div>
              )}

              <h2 className="section-title">All evaluated offers ({result.offerCount})</h2>
              <div className="all-offers">
                {result.allOffers.map((o) => (
                  <div key={o.offerId} className={`offer-row ${o.evaluation.valid ? 'valid' : 'invalid'}`}>
                    <span className="offer-flights">{o.flightNumbers.join(' + ')}</span>
                    <span>{o.origin} {o.departureTime} → {o.destination} {o.arrivalTime}</span>
                    <span>{o.direct ? 'Direct' : `${o.stops} stop(s)`}</span>
                    <span>{o.currency} {Number(o.totalPrice).toFixed(2)}</span>
                    <span className={`offer-verdict ${o.evaluation.valid ? 'pass' : 'fail'}`}>
                      {o.evaluation.valid ? `PASS · Score ${o.missionScore}` : 'FAIL'}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </main>

      <footer className="footer">Powered by Atlas • Alibaba Cloud Qwen • Built with Qoder</footer>
    </div>
  );
}
