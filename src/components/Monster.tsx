// 原創妖物：8 種剪影，依顏色區分。頭目會變大並戴上妖冠。
import type { MonsterDef } from '../../packages/game-core/index.ts';

function Eyes({ y = 50, gap = 12, r = 4.5, angry = false }: { y?: number; gap?: number; r?: number; angry?: boolean }) {
  return (
    <g className="m-eyes">
      <circle cx={50 - gap} cy={y} r={r} fill="#fff" />
      <circle cx={50 + gap} cy={y} r={r} fill="#fff" />
      <circle cx={50 - gap + 1} cy={y + 0.5} r={r * 0.5} fill="#1a1420" />
      <circle cx={50 + gap - 1} cy={y + 0.5} r={r * 0.5} fill="#1a1420" />
      {angry && (
        <path
          d={`M${50 - gap - r - 1} ${y - r - 3} L${50 - gap + r} ${y - r + 1} M${50 + gap + r + 1} ${y - r - 3} L${50 + gap - r} ${y - r + 1}`}
          stroke="#1a1420"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

function Body({ m }: { m: MonsterDef }) {
  const c = m.color;
  const a = m.accent;
  switch (m.shape) {
    case 'slime':
      return (
        <g>
          <path d="M18 80 Q16 46 50 32 Q84 46 82 80 Q66 86 50 84 Q34 86 18 80Z" fill={c} stroke={a} strokeWidth="2.5" />
          <path d="M30 50 Q36 42 44 42" stroke="#fff" strokeOpacity="0.55" strokeWidth="4" strokeLinecap="round" fill="none" />
          <Eyes y={60} gap={11} />
          <path d="M44 70 Q50 74 56 70" stroke={a} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'bat':
      return (
        <g>
          <path className="m-wing-l" d="M38 52 Q20 30 6 40 Q14 46 12 56 Q22 50 26 60 Q32 54 38 60Z" fill={a} />
          <path className="m-wing-r" d="M62 52 Q80 30 94 40 Q86 46 88 56 Q78 50 74 60 Q68 54 62 60Z" fill={a} />
          <path d="M36 34 L40 22 L46 33 Q50 32 54 33 L60 22 L64 34 Q70 46 64 62 Q57 72 50 72 Q43 72 36 62 Q30 46 36 34Z" fill={c} stroke={a} strokeWidth="2" />
          <Eyes y={48} gap={7} r={3.6} angry />
          <path d="M46 60 L47.5 65 L49 60 M51 60 L52.5 65 L54 60" fill="#fff" />
        </g>
      );
    case 'imp':
      return (
        <g>
          <path d="M32 34 Q24 18 30 12 Q34 24 40 28Z M68 34 Q76 18 70 12 Q66 24 60 28Z" fill={a} />
          <path d="M28 52 Q28 26 50 26 Q72 26 72 52 Q72 66 62 70 L64 86 L56 82 L50 88 L44 82 L36 86 L38 70 Q28 66 28 52Z" fill={c} stroke={a} strokeWidth="2.2" />
          <Eyes y={46} gap={10} r={4.2} angry />
          <path d="M40 60 Q50 68 60 60 L56 62 L53 59 L50 62 L47 59 L44 62Z" fill="#3a1a10" />
          <path d="M70 66 Q86 58 84 44" stroke={a} strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M80 40 L84 44 L88 40" stroke={a} strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'skull':
      return (
        <g>
          <rect x="36" y="64" width="28" height="20" rx="4" fill={a} />
          <path d="M40 66 L40 84 M46 66 L46 84 M54 66 L54 84 M60 66 L60 84" stroke={c} strokeWidth="2" />
          <path d="M26 46 Q26 20 50 20 Q74 20 74 46 Q74 60 64 64 L64 72 L36 72 L36 64 Q26 60 26 46Z" fill={c} stroke={a} strokeWidth="2.2" />
          <ellipse cx="40" cy="46" rx="7" ry="8" fill="#1a1420" />
          <ellipse cx="60" cy="46" rx="7" ry="8" fill="#1a1420" />
          <circle cx="40" cy="47" r="2.2" fill="#ff5a3c" className="m-glow" />
          <circle cx="60" cy="47" r="2.2" fill="#ff5a3c" className="m-glow" />
          <path d="M47 58 L50 53 L53 58Z" fill="#1a1420" />
          <path d="M14 30 L22 86" stroke="#8a7a5a" strokeWidth="3" strokeLinecap="round" />
          <path d="M8 34 L22 26 L20 36Z" fill="#cfd6dd" />
        </g>
      );
    case 'treant':
      return (
        <g>
          <path d="M20 40 Q18 16 40 16 Q50 6 62 14 Q84 12 82 36 Q90 48 78 54 Q70 60 50 56 Q28 60 20 52 Q12 46 20 40Z" fill={a} />
          <path d="M34 50 L32 88 L44 86 L50 92 L56 86 L68 88 L66 50Z" fill={c} stroke="#3e2a14" strokeWidth="2" />
          <path d="M34 66 Q22 60 16 66 M66 66 Q78 60 84 66" stroke={c} strokeWidth="5" strokeLinecap="round" fill="none" />
          <Eyes y={64} gap={8} r={3.8} angry />
          <path d="M43 77 Q50 73 57 77" stroke="#2a1a0a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'wisp':
      return (
        <g className="m-flicker">
          <path d="M50 12 Q60 30 72 34 Q66 40 76 50 Q80 76 50 84 Q20 76 24 50 Q34 40 28 34 Q42 30 50 12Z" fill={a} opacity="0.75" />
          <path d="M50 26 Q58 40 64 44 Q70 70 50 76 Q30 70 36 44 Q42 40 50 26Z" fill={c} />
          <ellipse cx="50" cy="60" rx="9" ry="12" fill="#e9fbff" opacity="0.8" />
          <Eyes y={56} gap={7} r={3.2} />
        </g>
      );
    case 'golem':
      return (
        <g>
          <path d="M22 44 L14 72 L26 76 L32 52Z M78 44 L86 72 L74 76 L68 52Z" fill={a} />
          <path d="M28 40 L36 24 L64 24 L72 40 L70 76 L58 86 L42 86 L30 76Z" fill={c} stroke={a} strokeWidth="2.5" />
          <path d="M36 24 L44 40 L56 40 L64 24 M44 40 L42 60 M56 40 L60 58 M42 60 L58 70" stroke={a} strokeWidth="1.6" fill="none" />
          <rect x="36" y="44" width="10" height="5" fill="#ffd34d" className="m-glow" />
          <rect x="54" y="44" width="10" height="5" fill="#ffd34d" className="m-glow" />
        </g>
      );
    case 'serpent':
      return (
        <g>
          <path d="M20 84 Q8 70 26 64 Q46 58 40 78 Q36 90 60 86 Q82 82 74 64" stroke={c} strokeWidth="14" fill="none" strokeLinecap="round" />
          <path d="M20 84 Q8 70 26 64 Q46 58 40 78 Q36 90 60 86 Q82 82 74 64" stroke={a} strokeWidth="3" strokeDasharray="2 7" fill="none" />
          <path d="M62 64 Q56 40 62 26 Q70 14 82 22 Q90 30 84 44 Q80 54 76 66Z" fill={c} stroke={a} strokeWidth="2" />
          <circle cx="70" cy="30" r="3.4" fill="#ffe14d" />
          <circle cx="80" cy="30" r="3.4" fill="#ffe14d" />
          <path d="M69 28 L69 32 M79 28 L79 32" stroke="#1a1420" strokeWidth="1.6" />
          <path d="M75 42 L75 50 L72 54 M75 50 L78 54" stroke="#d6334a" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </g>
      );
  }
}

export function MonsterArt({ m, boss = false, size = 120 }: { m: MonsterDef; boss?: boolean; size?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={`monster-art ${boss ? 'boss' : ''}`} aria-label={boss ? `頭目・${m.name}` : m.name} role="img">
      <ellipse cx="50" cy="92" rx="30" ry="5" fill="#000" opacity="0.25" />
      {boss && <circle cx="50" cy="52" r="46" fill={m.color} opacity="0.16" className="m-aura" />}
      <Body m={m} />
      {boss && (
        <g>
          <path d="M36 14 L40 2 L46 10 L50 0 L54 10 L60 2 L64 14Z" fill="#f2c14e" stroke="#8a5a10" strokeWidth="1.5" />
          <circle cx="50" cy="9" r="2" fill="#d6334a" />
        </g>
      )}
    </svg>
  );
}
