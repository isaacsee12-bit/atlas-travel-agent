import { IconCheck, IconCross } from './icons.jsx';
import { fmtDuration } from './FlightCard.jsx';

/** Structured list-card hybrid for every evaluated offer. */
export default function OffersTable({ offers }) {
  if (!offers?.length) return null;
  return (
    <div className="offers" role="table" aria-label="All evaluated offers">
      <div className="offers-head" role="row">
        <span>Flight</span>
        <span>Schedule</span>
        <span>Stops</span>
        <span>Duration</span>
        <span>Total</span>
        <span>Verdict</span>
      </div>
      {offers.map((o) => (
        <div key={o.offerId} role="row" className={`offer-row ${o.evaluation.valid ? 'valid' : 'invalid'}`}>
          <span className="ocell flight" title={o.carriers.join(', ')}>{o.flightNumbers.join(' + ')}</span>
          <span className="ocell schedule">
            {o.origin} {o.departureTime} → {o.destination} {o.arrivalTime}
          </span>
          <span className="ocell">{o.direct ? 'Direct' : `${o.stops} stop${o.stops > 1 ? 's' : ''}`}</span>
          <span className="ocell">{fmtDuration(o.durationMinutes)}</span>
          <span className="ocell price">{o.currency} {Number(o.totalPrice).toFixed(2)}</span>
          <span className="ocell">
            <span className={`verdict ${o.evaluation.valid ? 'pass' : 'fail'}`}>
              {o.evaluation.valid ? <IconCheck size={11} /> : <IconCross size={11} />}
              {o.evaluation.valid ? `Pass · ${o.missionScore}` : 'Fail'}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}
