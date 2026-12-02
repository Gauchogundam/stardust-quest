// Plain SVG/CSS placeholder visuals for the magic skin.
// Obvious stand-ins: replace each component with Katja's own art (an <img> works fine).
import type { CSSProperties } from 'react';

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
      <path d="M68 34 L132 34 L132 52 Q166 66 166 100 L166 218 Q166 238 146 238 L54 238 Q34 238 34 218 L34 100 Q34 66 68 52 Z" fill="rgba(255,255,255,0.10)" stroke="rgba(255,255,255,0.55)" strokeWidth="3" />
      <path d="M48 104 Q48 80 70 70" stroke="rgba(255,255,255,0.5)" strokeWidth="4" fill="none" strokeLinecap="round" />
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
