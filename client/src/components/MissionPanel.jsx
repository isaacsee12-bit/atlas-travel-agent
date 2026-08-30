import { IconRefresh, IconSpark, IconTarget } from './icons.jsx';

/** Mission input + primary/secondary actions. */
export default function MissionPanel({ mission, setMission, loading, onRescue, onRefresh }) {
  return (
    <section className="mission" aria-label="Mission">
      <label className="mission-label" htmlFor="mission">
        <IconTarget size={14} /> Your mission
      </label>
      <textarea
        id="mission"
        className="mission-input"
        rows={4}
        value={mission}
        onChange={(e) => setMission(e.target.value)}
        placeholder="Describe your situation and where you need to be…"
      />
      <p className="mission-hint">
        Qwen turns this into structured constraints; Atlas searches live inventory; the scoring engine ranks every option deterministically.
      </p>
      <div className="mission-actions">
        <button className="btn btn-primary" disabled={loading} onClick={onRescue}>
          {loading ? <span className="spinner" aria-hidden="true" /> : <IconSpark size={16} />}
          {loading ? 'Working…' : 'Rescue my trip'}
        </button>
        <button className="btn btn-ghost" disabled={loading} onClick={onRefresh}>
          <IconRefresh size={15} />
          Refresh live Atlas options
        </button>
      </div>
    </section>
  );
}
