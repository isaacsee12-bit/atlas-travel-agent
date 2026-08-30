import { IconAlert, IconPlane } from './icons.jsx';

/** Hero alert card for the (simulated) disrupted original journey. */
export default function DisruptionCard({ disruption }) {
  if (!disruption) return null;
  return (
    <section className="disruption" aria-label="Flight disruption">
      <div className="disruption-flag">
        <span className="disruption-icon"><IconAlert size={16} /></span>
        <span className="disruption-status">{disruption.status}</span>
      </div>
      <div className="disruption-main">
        <span className="disruption-flight">{disruption.flightNumber}</span>
        <span className="disruption-route">
          <IconPlane size={15} /> {disruption.route}
        </span>
      </div>
      <div className="disruption-times">
        <div>
          <span className="dt-label">Scheduled departure</span>
          <span className="dt-value">{disruption.departure}</span>
        </div>
        <div>
          <span className="dt-label">Scheduled arrival</span>
          <span className="dt-value">{disruption.arrival}</span>
        </div>
      </div>
      <p className="disruption-reason">{disruption.reason}</p>
    </section>
  );
}
