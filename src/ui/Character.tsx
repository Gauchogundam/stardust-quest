import { FIGURE_IMAGE, FIGURE_SIZE, SLOT_BOX, layersFor, type PersonaState, type WardrobePiece, type WardrobeSlot } from '../core';

/** Darker version of a colour for the shapes' shading (placeholder art only). */
function shade(hex: string, amt = 0.78): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * amt)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => c(v).toString(16).padStart(2, '0')).join('')}`;
}

/** Simple placeholder drawing for one piece, inside the 120 x 230 picture. No art, just clean shapes. */
function Shape({ shape, color }: { shape: string; color: string }) {
  const d = shade(color);
  const stroke = { stroke: d, strokeWidth: 1.2 };
  switch (shape) {
    case 'tee':
      return <g><path d="M34 66 L48 62 Q60 70 72 62 L86 66 L94 90 L82 94 L80 124 L40 124 L38 94 L26 90 Z" fill={color} {...stroke} /></g>;
    case 'sweater':
      return <g><path d="M32 66 L48 62 Q60 72 72 62 L88 66 L98 108 L84 110 L82 128 L38 128 L36 110 L22 108 Z" fill={color} {...stroke} /><path d="M38 120 H82" stroke={d} strokeWidth="2" /></g>;
    case 'jacket':
      return <g><path d="M32 66 L48 62 Q60 70 72 62 L88 66 L98 112 L84 114 L82 128 L38 128 L36 114 L22 112 Z" fill={color} {...stroke} /><path d="M60 68 V128" stroke={d} strokeWidth="2" /><circle cx="52" cy="86" r="2" fill={d} /><circle cx="68" cy="92" r="2" fill={d} /></g>;
    case 'pants':
      return <g><path d="M38 122 H82 L84 180 H66 L60 142 L54 180 H36 Z" fill={color} {...stroke} /></g>;
    case 'skirt':
      return <g><path d="M38 122 H82 L94 168 Q60 178 26 168 Z" fill={color} {...stroke} /></g>;
    case 'shoes':
      return <g><path d="M30 196 Q30 186 42 186 H54 V200 H28 Z" fill={color} {...stroke} /><path d="M90 196 Q90 186 78 186 H66 V200 H92 Z" fill={color} {...stroke} /></g>;
    case 'boots':
      return <g><path d="M34 178 H54 V200 H28 Q28 192 34 190 Z" fill={color} {...stroke} /><path d="M86 178 H66 V200 H92 Q92 192 86 190 Z" fill={color} {...stroke} /></g>;
    case 'skates':
      return <g><path d="M30 194 Q30 184 42 184 H54 V198 H28 Z" fill={color} {...stroke} /><path d="M90 194 Q90 184 78 184 H66 V198 H92 Z" fill={color} {...stroke} /><circle cx="34" cy="206" r="4" fill={d} /><circle cx="48" cy="206" r="4" fill={d} /><circle cx="72" cy="206" r="4" fill={d} /><circle cx="86" cy="206" r="4" fill={d} /></g>;
    case 'scrunchie':
      return <g><ellipse cx="86" cy="26" rx="9" ry="6" fill={color} {...stroke} transform="rotate(-25 86 26)" /><circle cx="86" cy="26" r="2.5" fill={d} /></g>;
    case 'hoops':
      return <g fill="none" stroke={color} strokeWidth="3"><circle cx="35" cy="48" r="6" /><circle cx="85" cy="48" r="6" /></g>;
    case 'walkman':
      return <g><rect x="68" y="108" width="16" height="22" rx="3" fill={color} {...stroke} /><circle cx="76" cy="116" r="3" fill="#cfd6e4" /><path d="M76 108 Q60 80 48 56" fill="none" stroke={d} strokeWidth="1" /></g>;
    case 'brooch':
      return <g><path d="M60 80 l-8 -5 l4 10 l4 -3 l4 3 l4 -10 z" fill={color} {...stroke} /></g>;
    default: {
      // generic placeholder for any piece without a shape: a rounded box in the slot's area
      return null;
    }
  }
}

function GenericBox({ slot, color }: { slot: WardrobeSlot; color: string }) {
  const b = SLOT_BOX[slot];
  return <rect x={b.x + 4} y={b.y + 4} width={b.w - 8} height={b.h - 8} rx="8" fill={color} stroke={shade(color)} strokeWidth="1.2" />;
}

/**
 * The character: a simple placeholder figure with layer slots (bottom, shoes, top, extra).
 * `worn` is slot -> piece id. Each piece is a clean CSS/SVG shape, or Katja's own image when
 * its "image" path is set in src/data/characterArt.json. Pieces layer in a fixed order, so unequipping just removes a layer.
 */
export function Character({ persona, worn, height = 220, label }: { persona: PersonaState; worn: Partial<Record<WardrobeSlot, string>>; height?: number; label?: string }) {
  const layers = layersFor(worn);
  const { look } = persona;
  const skin = '#f2d3b8';
  return (
    <svg
      className="character"
      viewBox={`0 0 ${FIGURE_SIZE.w} ${FIGURE_SIZE.h}`}
      width={(height * FIGURE_SIZE.w) / FIGURE_SIZE.h}
      height={height}
      role="img"
      aria-label={label ?? `${persona.name || 'Your character'}${layers.length ? ` wearing ${layers.map((l: { piece: WardrobePiece }) => l.piece.name).join(', ')}` : ''}`}
      data-worn={layers.map((l: { piece: WardrobePiece }) => l.piece.id).join(' ')}
    >
      {FIGURE_IMAGE ? (
        <image href={FIGURE_IMAGE} x="0" y="0" width={FIGURE_SIZE.w} height={FIGURE_SIZE.h} />
      ) : (
        <g className="character-body">
          {/* legs, arms, torso, neck, head (placeholder figure) */}
          <rect x="40" y="122" width="16" height="66" rx="7" fill={skin} />
          <rect x="64" y="122" width="16" height="66" rx="7" fill={skin} />
          <rect x="14" y="68" width="14" height="52" rx="7" fill={skin} />
          <rect x="92" y="68" width="14" height="52" rx="7" fill={skin} />
          <rect x="32" y="62" width="56" height="66" rx="12" fill={look.color} opacity="0.55" />
          <rect x="53" y="50" width="14" height="16" rx="5" fill={skin} />
          <circle cx="60" cy="34" r="24" fill={look.color} />
          <text x="60" y="44" textAnchor="middle" fontSize="28">{look.face}</text>
        </g>
      )}
      {layers.map(({ slot, piece, art }) => (
        <g key={slot} className={`character-layer layer-${slot}`} data-piece={piece.id}>
          {art.image ? (
            <image href={art.image} x={SLOT_BOX[slot].x} y={SLOT_BOX[slot].y} width={SLOT_BOX[slot].w} height={SLOT_BOX[slot].h} preserveAspectRatio="xMidYMid meet" />
          ) : (
            Shape({ shape: art.shape, color: piece.color }) ?? <GenericBox slot={slot} color={piece.color} />
          )}
        </g>
      ))}
    </svg>
  );
}
