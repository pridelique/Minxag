import type { ReactNode } from 'react';

const R = 150;
const C = 2 * Math.PI * R;

/**
 * ver.2: a soft progress ring around the Focus clock. For a countdown it fills
 * towards the target; for the stopwatch it sweeps once a minute. It breathes
 * gently while the timer runs.
 */
export default function TimerRing({ progress, status, children }: { progress: number; status: string; children: ReactNode }) {
  return (
    <div className={`v2-ring ${status}`}>
      <svg viewBox="0 0 340 340" aria-hidden="true">
        <circle className="v2-ring-track" cx="170" cy="170" r={R} />
        <circle
          className="v2-ring-bar"
          cx="170" cy="170" r={R}
          strokeDasharray={C}
          strokeDashoffset={C * (1 - progress)}
          transform="rotate(-90 170 170)"
        />
      </svg>
      <div className="v2-ring-inner">{children}</div>
    </div>
  );
}
