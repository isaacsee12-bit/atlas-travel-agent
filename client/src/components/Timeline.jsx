import { IconCheck } from './icons.jsx';

export const TIMELINE_STEPS = [
  'Understanding mission',
  'Extracting constraints with Alibaba Cloud Qwen',
  'Searching Atlas live inventory',
  'Checking hard constraints',
  'Ranking viable recovery options',
  'Recovery plan ready',
];

/**
 * Vertical agent-activity rail.
 * current: index of the in-flight step (-1 = idle)
 * finished: true once the whole pipeline has completed
 */
export default function Timeline({ current, finished }) {
  return (
    <div className="timeline" aria-label="Agent activity">
      <div className="timeline-head">
        <span className="timeline-title">Agent Activity</span>
        {!finished && current >= 0 && <span className="timeline-status">Working…</span>}
        {finished && <span className="timeline-status done">Complete</span>}
      </div>
      <ol className="timeline-rail">
        {TIMELINE_STEPS.map((label, i) => {
          const state = finished || current > i ? 'done' : current === i ? 'active' : 'idle';
          return (
            <li key={label} className={`tl-step ${state}`}>
              <span className="tl-node">
                {state === 'done' ? <IconCheck size={11} /> : <span className="tl-num">{i + 1}</span>}
              </span>
              <span className="tl-label">{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
