import { useEffect, useRef, useState } from 'react';
import { fetchDisruption, rescueTrip, refreshOptions } from './api.js';
import { Logo } from './components/icons.jsx';
import Timeline, { TIMELINE_STEPS } from './components/Timeline.jsx';
import DisruptionCard from './components/DisruptionCard.jsx';
import MissionPanel from './components/MissionPanel.jsx';
import FlightCard from './components/FlightCard.jsx';
import OffersTable from './components/OffersTable.jsx';

const STEP_INTERVAL_MS = 1400;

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
      timers.current.push(setTimeout(() => setStep(i), i * STEP_INTERVAL_MS));
    });
  }

  async function run(action) {
    setLoading(true);
    setError(null);
    startTimeline();
    try {
      const data = await action();
      // Let the timeline finish its progression, then reveal results.
      await new Promise((resolve) => {
        timers.current.push(setTimeout(resolve, TIMELINE_STEPS.length * STEP_INTERVAL_MS + 200));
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
      <header className="header">
        <div className="brand">
          <Logo size={40} />
          <div className="brand-text">
            <span className="brand-name">TripGuard <em>AI</em></span>
            <span className="brand-sub">Goal-Aware Flight Recovery</span>
          </div>
        </div>
        {result && !isCached && (
          <span className="badge badge-live"><span className="badge-dot" />Atlas Live Search</span>
        )}
        {isCached && (
          <span className="badge badge-cached"><span className="badge-dot" />Cached Atlas result — not current fare</span>
        )}
      </header>

      <main className="layout">
        <aside className="rail">
          <DisruptionCard disruption={disruption} />
          <div className="card">
            <MissionPanel
              mission={mission}
              setMission={setMission}
              loading={loading}
              onRescue={() => run(() => rescueTrip(mission))}
              onRefresh={() => run(refreshOptions)}
            />
            {(loading || result) && (
              <Timeline current={step} finished={!loading && Boolean(result)} />
            )}
            {error && (
              <div className="alert alert-error" role="alert">
                <strong>Something went wrong.</strong> {error}
              </div>
            )}
          </div>
        </aside>

        <section className="results">
          {!result && !loading && !error && (
            <div className="empty card">
              <Logo size={56} />
              <h2>No recovery plan yet</h2>
              <p>Describe the mission on the left and press <strong>Rescue my trip</strong>. TripGuard will search live Atlas inventory and rank every option against your constraints.</p>
            </div>
          )}

          {result && (
            <>
              <div className="card constraints">
                <div className="constraints-items">
                  <span className="constraint"><label>Arrive by</label><strong>{result.constraints.arrivalDeadline} · {result.constraints.arrivalDate}</strong><em>{result.constraints.destination}</em></span>
                  <span className="constraint"><label>Budget</label><strong>{result.constraints.currency} {result.constraints.maxTotalPrice}</strong><em>total, {result.constraints.adults} adult{result.constraints.adults > 1 ? 's' : ''}</em></span>
                  <span className="constraint"><label>Preference</label><strong>{result.constraints.preferDirect ? 'Direct flights' : 'Connections OK'}</strong><em>soft preference</em></span>
                </div>
                <span className="constraints-source">
                  Constraints via {result.constraintsSource === 'qwen' ? 'Alibaba Cloud Qwen' : 'deterministic fallback'}
                </span>
              </div>

              {result.searchError && isCached && (
                <div className="alert alert-warn" role="status">
                  Live Atlas search failed ({result.searchError}). Showing the most recent cached real Atlas response for this exact search — not a current fare.
                </div>
              )}
              {result.referenceOnly && (
                <div className="alert alert-info" role="status">
                  Atlas returned reference fares (bookable=false). This prototype is search-and-compare only — no fare verification, booking, payment, or ticketing.{' '}
                  <a href="https://resources.atriptech.com/api-wen-dang/api-reference/booking-apis/price-compare-search#price-compare-search" target="_blank" rel="noreferrer">Price search &amp; comparison notes</a>
                </div>
              )}

              {result.recommendation ? (
                <>
                  <h2 className="section-title">Recommended recovery</h2>
                  <FlightCard offer={result.recommendation} variant="recommended" />
                  {result.explanation?.text && (
                    <blockquote className="explanation">
                      <p>{result.explanation.text}</p>
                      <cite>{result.explanation.source === 'qwen' ? 'Explained by Alibaba Cloud Qwen' : 'Deterministic explanation'}</cite>
                    </blockquote>
                  )}
                  {result.alternatives.length > 0 && (
                    <>
                      <h2 className="section-title">Alternatives</h2>
                      <div className="alternatives">
                        {result.alternatives.map((o) => (
                          <FlightCard key={o.offerId} offer={o} variant="alternative" />
                        ))}
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div className="alert alert-warn" role="status">
                  No returned flight satisfies every hard constraint. Review the full evaluation below.
                </div>
              )}

              <h2 className="section-title">All evaluated offers <span className="count">{result.offerCount}</span></h2>
              <OffersTable offers={result.allOffers} />
            </>
          )}
        </section>
      </main>

      <footer className="footer">
        <Logo size={20} />
        <span>Powered by Atlas • Alibaba Cloud Qwen • Built with Qoder</span>
      </footer>
    </div>
  );
}
