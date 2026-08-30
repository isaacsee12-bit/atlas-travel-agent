import { IconCheck, IconCross, IconClock, IconRoute } from './icons.jsx';

export function fmtDuration(minutes) {
  if (!minutes && minutes !== 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

function ScoreRing({ score }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  const filled = (Math.max(0, Math.min(100, score)) / 100) * c;
  return (
    <div className="score" title={`Mission Score ${score} out of 100`}>
      <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true">
        <circle cx="38" cy="38" r={r} className="score-track" />
        <circle cx="38" cy="38" r={r} className="score-fill" strokeDasharray={`${filled} ${c}`} />
      </svg>
      <div className="score-label">
        <span className="score-number">{score}</span>
        <span className="score-caption">Mission<br />Score</span>
      </div>
    </div>
  );
}

// Reasons are produced by the backend in a stable order aligned with these keys.
const CHECK_KEYS = ['arrival', 'price', 'direct'];

function Reasons({ offer }) {
  const { reasons, checks } = offer.evaluation;
  return (
    <ul className="reasons">
      {reasons.map((text, i) => {
        const ok = checks[CHECK_KEYS[i]] ?? offer.evaluation.valid;
        return (
          <li key={i} className={ok ? 'ok' : 'no'}>
            <span className="reason-icon">{ok ? <IconCheck size={12} /> : <IconCross size={12} />}</span>
            <span>{text}</span>
          </li>
        );
      })}
    </ul>
  );
}

export default function FlightCard({ offer, variant = 'alternative' }) {
  if (!offer) return null;
  const failed = !offer.evaluation.valid;
  const recommended = variant === 'recommended';
  return (
    <article className={`flight-card ${variant} ${failed ? 'failed' : ''}`}>
      {recommended && <div className="ribbon">Recommended</div>}
      {failed && <div className="ribbon ribbon-fail">Does not meet hard constraints</div>}

      <div className="fc-top">
        <div className="fc-identity">
          <span className="fc-flight">{offer.flightNumbers.join(' + ')}</span>
          <span className="fc-carrier">Operated by {offer.carriers.join(', ')} · {offer.departureDate}</span>
        </div>
        <ScoreRing score={offer.missionScore} />
      </div>

      <div className="fc-route">
        <div className="fc-point">
          <span className="fc-time">{offer.departureTime}</span>
          <span className="fc-airport">{offer.origin}</span>
        </div>
        <div className="fc-path">
          <span className="fc-meta-line"><IconClock size={13} /> {fmtDuration(offer.durationMinutes)}</span>
          <span className="fc-arc"><span className={`fc-arc-dot ${offer.direct ? 'ok' : 'warn'}`} /></span>
          <span className="fc-meta-line">
            <IconRoute size={13} />
            {offer.direct ? 'Direct' : `${offer.stops} stop${offer.stops > 1 ? 's' : ''} · via ${offer.viaAirports.join(', ')}`}
          </span>
        </div>
        <div className="fc-point right">
          <span className="fc-time">{offer.arrivalTime}</span>
          <span className="fc-airport">{offer.destination}</span>
        </div>
      </div>

      <div className="fc-foot">
        <div className="fc-price">
          <span className="fc-amount">{offer.currency} {Number(offer.totalPrice).toFixed(2)}</span>
          <span className="fc-price-note">total · {offer.priceStatus} fare</span>
        </div>
      </div>

      <Reasons offer={offer} />
    </article>
  );
}
