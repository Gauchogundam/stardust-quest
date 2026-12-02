// Plain SVG/CSS placeholder visuals for the magic skin.
// Obvious stand-ins: replace each component with Katja's own art (an <img> works fine).
import type { CSSProperties } from 'react';
import type { ThemeMode } from '../../core/types';

const fade = (on: boolean): CSSProperties => ({ opacity: on ? 1 : 0, transition: 'opacity .35s ease' });

function starPath(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join('L')}Z`;
}

/** Sealed / open envelope. `open` lifts the letter out. */
export function Envelope({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 200 170" className="visual visual-envelope" role="img" aria-label={open ? 'Open envelope' : 'Sealed envelope'}>
      <rect x="10" y="50" width="180" height="105" rx="10" fill="#c9a6f2" />
      {/* open flap, behind the letter */}
      <g style={fade(open)}>
        <polygon points="10,52 190,52 100,6" fill="#a97fe0" />
      </g>
      {/* letter */}
      <g style={{ transform: open ? 'translateY(-38px)' : 'translateY(0)', transition: 'transform .5s ease' }}>
        <rect x="28" y="62" width="144" height="86" rx="6" fill="#fffaf0" />
        <path d={starPath(100, 100, 20)} fill="#ffd36e" />
        <rect x="52" y="132" width="96" height="5" rx="2.5" fill="#e6d8c0" />
      </g>
      {/* front pockets */}
      <polygon points="10,155 100,95 190,155" fill="#dcc2f7" />
      <polygon points="10,52 100,115 10,155" fill="#d3b3f4" />
      <polygon points="190,52 100,115 190,155" fill="#d3b3f4" />
      {/* closed flap + wax seal, in front */}
      <g style={fade(!open)}>
        <polygon points="10,52 190,52 100,118" fill="#b78ced" />
        <circle cx="100" cy="106" r="11" fill="#ff7fb5" />
        <path d={starPath(100, 106, 6)} fill="#fff3" />
      </g>
    </svg>
  );
}

/** Closed / open treasure chest with a glow and sparkles when open. */
export function Chest({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 200 180" className="visual visual-chest" role="img" aria-label={open ? 'Open chest' : 'Closed chest'}>
      <defs>
        <radialGradient id="chest-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff6c2" stopOpacity="1" />
          <stop offset="100%" stopColor="#ffd36e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g style={fade(open)}>
        <circle cx="100" cy="70" r="70" fill="url(#chest-glow)" />
        <polygon points="42,88 158,88 148,32 52,32" fill="#6b3d1d" />
        <path d={starPath(60, 30, 9)} fill="#fff6c2" />
        <path d={starPath(140, 22, 7)} fill="#fff6c2" />
        <path d={starPath(100, 8, 8)} fill="#ffd36e" />
      </g>
      <rect x="28" y="88" width="144" height="70" rx="8" fill="#9a5b2b" />
      <rect x="28" y="88" width="144" height="12" fill="#7a4520" />
      <rect x="28" y="120" width="144" height="6" fill="#ffd36e" opacity=".85" />
      <ellipse cx="100" cy="90" rx="62" ry="10" fill="#ffe08a" style={fade(open)} />
      <g style={fade(!open)}>
        <path d="M28 90 L28 64 Q28 28 100 28 Q172 28 172 64 L172 90 Z" fill="#b87333" />
        <rect x="28" y="62" width="144" height="6" fill="#ffd36e" opacity=".85" />
      </g>
      <rect x="90" y="84" width="20" height="26" rx="4" fill="#ffd36e" style={fade(!open)} />
      <circle cx="100" cy="97" r="3.5" fill="#7a4520" style={fade(!open)} />
    </svg>
  );
}

/** Glass jar that fills with little stars (one per caught moment, up to 40 drawn). */
export function Jar({ count }: { count: number }) {
  const n = Math.min(count, 40);
  const colors = ['#ffd36e', '#ff9ad5', '#7ee7ff', '#c58bff', '#7dffb2'];
  const stars = Array.from({ length: n }, (_, i) => {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const x = 54 + col * 18 + (row % 2) * 9 + ((i * 7) % 5);
    const y = 218 - row * 20 - ((i * 3) % 4);
    return <path key={i} d={starPath(x, y, 11)} fill={colors[i % colors.length]} />;
  });
  return (
    <svg viewBox="0 0 200 250" className="visual visual-jar" role="img" aria-label={`Star jar with ${count} stars`}>
      <rect x="62" y="14" width="76" height="20" rx="6" fill="#b78ced" />
      <path d="M68 34 L132 34 L132 52 Q166 66 166 100 L166 218 Q166 238 146 238 L54 238 Q34 238 34 218 L34 100 Q34 66 68 52 Z" fill="rgba(255,255,255,0.10)" style={{ stroke: 'var(--glass)' }} strokeWidth="3" />
      <path d="M48 104 Q48 80 70 70" style={{ stroke: 'var(--glass)' }} strokeWidth="4" fill="none" strokeLinecap="round" />
      {stars}
    </svg>
  );
}

/** Magic wand; `charge` is 0..1 and fills the stick and lights the tip. */
export function Wand({ charge }: { charge: number }) {
  const c = Math.max(0, Math.min(1, charge));
  return (
    <svg viewBox="0 0 240 100" className="visual visual-wand" role="img" aria-label={`Wand ${Math.round(c * 100)} percent charged`}>
      <g transform="rotate(-22 120 50)">
        <rect x="30" y="46" width="150" height="9" rx="4.5" fill="rgba(255,255,255,0.2)" />
        <rect x="30" y="46" width={150 * c} height="9" rx="4.5" fill="#7ee7ff" style={{ transition: 'width .6s ease' }} />
        <rect x="30" y="44" width="26" height="13" rx="4" fill="#7a4520" />
        <circle cx="188" cy="50" r={14 * (0.35 + 0.65 * c)} fill="#7ee7ff" opacity={0.15 + 0.5 * c} style={{ transition: 'all .6s ease' }} />
        <path d={starPath(190, 50, 8 + 6 * c)} fill={c >= 1 ? '#ffd36e' : '#e8e0ff'} style={{ transition: 'all .6s ease' }} />
      </g>
    </svg>
  );
}

/** Small wand icon for the top of Today. Glows when the wand is fully charged (2x active). */
export function WandBadge({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 40 40" className={`wand-badge ${lit ? 'lit' : ''}`} role="img" aria-label={lit ? 'Wand charged' : 'Wand not charged'}>
      <circle cx="29" cy="11" r="9" fill="#ffd36e" opacity={lit ? 0.35 : 0} />
      <path d="M6 34 L25 15" stroke={lit ? '#7fd8ff' : '#9a93b5'} strokeWidth="4" strokeLinecap="round" />
      <path d={starPath(29, 11, 8)} fill={lit ? '#ffd36e' : '#c9c3dc'} />
    </svg>
  );
}

const GOLD = '#e9b949';

function NightScene() {
  const stars: [number, number, number][] = [
    [120, 40, 1.6], [170, 90, 1.2], [230, 30, 1.8], [300, 70, 1.3], [340, 150, 1.6], [90, 140, 1.2], [260, 130, 1.1],
    [40, 230, 1.4], [350, 260, 1.2], [60, 420, 1.1], [330, 400, 1.5], [200, 210, 1], [30, 520, 1.2], [360, 560, 1.1],
  ];
  const arcs = (cx: number, cy: number, sx: number, sy: number) =>
    [18, 30, 42].map((r) => (
      <path key={r} d={`M ${cx + sx * r} ${cy} A ${r} ${r} 0 0 ${sx * sy > 0 ? 1 : 0} ${cx} ${cy + sy * r}`} />
    ));
  return (
    <svg className="scene-svg" viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice" aria-hidden>
      <defs>
        <mask id="moon-cut">
          <rect width="390" height="844" fill="#fff" />
          <circle cx="203" cy="26" r="11.5" fill="#000" />
        </mask>
        <radialGradient id="moon-glow">
          <stop offset="0%" stopColor="#f6dc9a" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#f6dc9a" stopOpacity="0" />
        </radialGradient>
      </defs>
      {stars.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#f6e3a6" opacity={0.35 + (i % 4) * 0.15} />
      ))}
      <circle cx="196" cy="30" r="34" fill="url(#moon-glow)" />
      <circle cx="196" cy="30" r="14" fill="#f6dc9a" mask="url(#moon-cut)" />
      {/* gold line art: corner fans, side pillars, arch */}
      <g fill="none" stroke={GOLD} strokeWidth="1.1" opacity="0.42">
        {arcs(8, 8, 1, 1)}
        {arcs(382, 8, -1, 1)}
        <path d="M120 64 q75 -92 150 0" />
        <path d="M138 64 q57 -70 114 0" />
        <path d="M5 120 V760 M11 120 V760" />
        <path d="M385 120 V760 M379 120 V760" />
        <path d="M60 844 V760 Q60 690 195 690 Q330 690 330 760 V844" opacity="0.6" />
        <path d="M80 844 V764 Q80 712 195 712 Q310 712 310 764 V844" opacity="0.5" />
      </g>
      <g fill={GOLD} opacity="0.5">
        {[180, 300, 420, 540, 660].map((y) => (
          <g key={y}>
            <path d={`M8 ${y - 5} l3 5 l-3 5 l-3 -5 z`} />
            <path d={`M382 ${y - 5} l3 5 l-3 5 l-3 -5 z`} />
          </g>
        ))}
        
      </g>
    </svg>
  );
}

function DayScene() {
  const rays = Array.from({ length: 14 }, (_, i) => i * (360 / 14));
  const cloud = (x: number, y: number, s: number, o: number) => (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o} fill="#ffffff">
      <ellipse cx="0" cy="0" rx="34" ry="14" />
      <ellipse cx="-18" cy="-8" rx="18" ry="14" />
      <ellipse cx="12" cy="-12" rx="22" ry="16" />
    </g>
  );
  return (
    <svg className="scene-svg" viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice" aria-hidden>
      <circle cx="196" cy="34" r="96" fill="#ffe27a" opacity="0.26" />
      <g transform="translate(196 34)" stroke="#ffc83d" strokeWidth="3" strokeLinecap="round" opacity="0.95">
        {rays.map((a) => (
          <line key={a} x1="22" y1="0" x2="34" y2="0" transform={`rotate(${a})`} />
        ))}
      </g>
      <circle cx="196" cy="34" r="17" fill="#ffd34d" />
      <circle cx="196" cy="34" r="17" fill="none" stroke="#ffb31a" strokeWidth="1.5" opacity="0.6" />
      {cloud(70, 110, 0.9, 0.9)}
      {cloud(330, 150, 0.8, 0.85)}
      {cloud(120, 250, 0.8, 0.55)}
      {cloud(320, 430, 0.9, 0.5)}
      {cloud(70, 620, 0.7, 0.4)}
      <path d="M0 800 Q100 740 200 790 T390 770 V844 H0 Z" fill="#bfe8b0" opacity="0.55" />
      <path d="M0 830 Q120 790 230 825 T390 810 V844 H0 Z" fill="#9fd89a" opacity="0.55" />
    </svg>
  );
}

/** Backdrop behind every screen: sun scene by day, moon and gold line art by night. */
export function Scene({ mode }: { mode: ThemeMode }) {
  return <div className={`scene scene-${mode}`}>{mode === 'night' ? <NightScene /> : <DayScene />}</div>;
}
