import { useEffect, useRef, useState, type ReactNode } from 'react';

export function Meter({ value, max, color, label, right }: { value: number; max: number; color: string; label?: string; right?: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="meter-wrap">
      {(label || right) && (
        <div className="meter-head">
          <span>{label}</span>
          <span>{right}</span>
        </div>
      )}
      <div className="meter" role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
        <div className="meter-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

/** Semicircle level gauge. `fraction` 0..1 of the way to the next level. */
export function Gauge({ fraction, level, caption, instant }: { fraction: number; level: number; caption?: string; instant?: boolean }) {
  const f = Math.max(0, Math.min(1, fraction));
  return (
    <div className="gauge">
      <svg viewBox="0 0 200 118" aria-hidden>
        <path d="M 20 100 A 80 80 0 0 1 180 100" className="gauge-track" pathLength={100} />
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          className="gauge-fill"
          pathLength={100}
          style={{ strokeDasharray: 100, strokeDashoffset: 100 - f * 100, transition: instant ? 'none' : 'stroke-dashoffset 1.1s ease' }}
        />
        <text x="100" y="84" textAnchor="middle" className="gauge-level">
          {level}
        </text>
      </svg>
      {caption && <div className="gauge-caption">{caption}</div>}
    </div>
  );
}

/** Small round info button; the text stays hidden until it is tapped. */
export function InfoButton({ label, title, text, icon }: { label: string; title: string; text: string; icon: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="info-btn" aria-label={label} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {icon}
      </button>
      {open && (
        <div className="info-panel" role="note">
          <strong>{title}</strong>
          <p>{text}</p>
        </div>
      )}
    </>
  );
}

export function Segmented<T extends string>({ value, options, onChange, disabled }: { value: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="segmented" role="radiogroup">
      {options.map((o) => (
        <button key={o.id} role="radio" aria-checked={value === o.id} className={value === o.id ? 'on' : ''} disabled={disabled} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Calls `onTick` once a second while `active`. */
export function useTicker(active: boolean, onTick: () => void) {
  const cb = useRef(onTick);
  cb.current = onTick;
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => cb.current(), 1000);
    return () => clearInterval(id);
  }, [active]);
}

export const mmss = (secs: number) => {
  const s = Math.max(0, Math.ceil(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const round = (n: number) => Math.round(n);
