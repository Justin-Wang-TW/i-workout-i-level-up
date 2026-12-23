// 法寶圖示（v1.1）：立體造型畫在玉色圓框裡；ART 是平面備援圖
import type { ReactNode } from 'react';
import { gearById } from '../../packages/game-core/index.ts';
import { useFigureImage } from '../figure/useFigure.ts';

const ART: Record<string, ReactNode> = {
  // ───── 頭冠 ─────
  jade_pin: (
    <g>
      <path d="M12 38 L36 12" stroke="#3fae8c" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M12 38 L36 12" stroke="#b6f3dd" strokeWidth="1" strokeLinecap="round" />
      <circle cx="36" cy="12" r="5" fill="#5fd4b0" stroke="#2c7d64" strokeWidth="1.2" />
      <circle cx="34.5" cy="10.5" r="1.6" fill="#e6fff6" />
      <path d="M30 18 q-6 1 -7 7 M30 18 q1 6 7 7" stroke="#8fe3c4" strokeWidth="1.2" fill="none" />
      <circle cx="23" cy="26" r="1.6" fill="#d6455d" />
    </g>
  ),
  gold_crown: (
    <g>
      <path d="M9 34 L11 15 L18 24 L24 10 L30 24 L37 15 L39 34 Z" fill="#f2c94c" stroke="#a8842a" strokeWidth="1.3" strokeLinejoin="round" />
      <rect x="9" y="33" width="30" height="5" rx="1.5" fill="#d9a92f" stroke="#a8842a" strokeWidth="1.2" />
      <circle cx="24" cy="26" r="3" fill="#8e44ad" stroke="#5b2a72" strokeWidth="0.8" />
      <circle cx="15.5" cy="29" r="1.6" fill="#d6455d" />
      <circle cx="32.5" cy="29" r="1.6" fill="#d6455d" />
      <circle cx="24" cy="10" r="1.8" fill="#fff3c8" />
    </g>
  ),
  frost_crown: (
    <g>
      <path d="M8 35 L10 18 L17 26 L21 9 L24 20 L27 9 L31 26 L38 18 L40 35 Z" fill="#d8f2ff" stroke="#6fb8e8" strokeWidth="1.3" strokeLinejoin="round" />
      <rect x="8" y="34" width="32" height="5" rx="1.5" fill="#a9dcf5" stroke="#6fb8e8" strokeWidth="1.2" />
      <path d="M24 22 v10 M19.7 24.5 l8.6 5 M19.7 29.5 l8.6 -5" stroke="#3b8fc4" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  ),
  wolf_crown: (
    <g>
      <path d="M10 36 L8 10 L19 22 Z M38 36 L40 10 L29 22 Z" fill="#bfe6ff" stroke="#5c8fb3" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M11 33 Q24 18 37 33 L35 38 Q24 32 13 38 Z" fill="#8cc6e8" stroke="#5c8fb3" strokeWidth="1.3" />
      <path d="M18 31 l4 2 -4 1z M30 31 l-4 2 4 1z" fill="#1b2a3c" />
      <path d="M12 16 l3 4 M36 16 l-3 4" stroke="#e8f7ff" strokeWidth="1" />
    </g>
  ),
  // ───── 法衣 ─────
  cloud_robe: (
    <g>
      <path d="M17 9 L24 14 L31 9 L41 15 L37 23 L34 21 L34 40 L14 40 L14 21 L11 23 L7 15 Z" fill="#e8f7ff" stroke="#7cc8ff" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M17 9 L24 22 L31 9" stroke="#7cc8ff" strokeWidth="1.3" fill="none" />
      <path d="M17 30 q3 -4 6 -1 q2 3 -2 4 M27 34 q3 -4 6 -1 q2 3 -2 4" stroke="#5aa9e0" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      <rect x="14" y="24" width="20" height="3" fill="#9fd4f5" />
    </g>
  ),
  star_robe: (
    <g>
      <path d="M17 9 L24 14 L31 9 L41 15 L37 23 L34 21 L34 40 L14 40 L14 21 L11 23 L7 15 Z" fill="#4b3a8f" stroke="#b28dff" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M17 9 L24 22 L31 9" stroke="#d9c8ff" strokeWidth="1.3" fill="none" />
      <path d="M14 33 Q24 26 34 31" stroke="#9fb6ff" strokeWidth="2" fill="none" opacity="0.7" />
      {[[19, 29], [28, 27], [22, 36], [31, 35], [17, 24], [30, 21]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 2 ? 1 : 1.5} fill="#fffbe8" />
      ))}
    </g>
  ),
  herb_robe: (
    <g>
      <path d="M17 9 L24 14 L31 9 L41 15 L37 23 L34 21 L34 40 L14 40 L14 21 L11 23 L7 15 Z" fill="#d9f5df" stroke="#4fae6c" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M17 9 L24 22 L31 9" stroke="#4fae6c" strokeWidth="1.3" fill="none" />
      {[[18, 28, -30], [29, 27, 30], [21, 36, -10], [30, 35, 20], [11, 18, -50], [37, 18, 50]].map(([x, y, r], i) => (
        <path key={i} d="M0 0 q3 -5 0 -9 q-3 4 0 9 Z" fill="#5cc47e" transform={`translate(${x} ${y}) rotate(${r})`} />
      ))}
    </g>
  ),
  python_scale: (
    <g>
      <path d="M15 10 L33 10 L39 18 L36 40 L12 40 L9 18 Z" fill="#7a1f10" stroke="#e0563b" strokeWidth="1.3" strokeLinejoin="round" />
      {[0, 1, 2, 3].map((row) =>
        [0, 1, 2].map((c) => {
          const x = 16 + c * 8 + (row % 2) * 4;
          const y = 17 + row * 6;
          return x < 37 ? <path key={`${row}-${c}`} d={`M${x - 4} ${y} Q${x} ${y - 6} ${x + 4} ${y} Q${x} ${y + 3} ${x - 4} ${y}Z`} fill="#e0563b" stroke="#ff9a7a" strokeWidth="0.6" /> : null;
        }),
      )}
      <path d="M15 10 Q24 15 33 10" stroke="#f2c94c" strokeWidth="1.3" fill="none" />
    </g>
  ),
  fox_robe: (
    <g>
      <path d="M17 11 L24 15 L31 11 L40 17 L36 24 L34 22 L34 40 L14 40 L14 22 L12 24 L8 17 Z" fill="#fbe3ea" stroke="#f28fb1" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M10 12 Q24 22 38 12 Q36 20 24 21 Q12 20 10 12Z" fill="#ffffff" stroke="#f7b6cb" strokeWidth="1.2" />
      <path d="M33 40 Q44 34 40 24 Q38 32 32 34Z" fill="#f7b6cb" stroke="#f28fb1" strokeWidth="1" />
      <circle cx="24" cy="29" r="1.8" fill="#f28fb1" />
    </g>
  ),
  // ───── 腰佩 ─────
  warm_jade: (
    <g>
      <path d="M24 5 V13" stroke="#c9a85c" strokeWidth="1.6" />
      <circle cx="24" cy="23" r="10" fill="#8fe3c4" stroke="#3f9c7c" strokeWidth="1.5" />
      <circle cx="24" cy="23" r="3.5" fill="#0e1220" stroke="#3f9c7c" strokeWidth="1.2" />
      <path d="M18 19 a7 7 0 0 1 5 -3" stroke="#e6fff6" strokeWidth="1.4" fill="none" strokeLinecap="round" />
      <path d="M24 33 V36 M24 36 L20 44 M24 36 L24 45 M24 36 L28 44" stroke="#d6455d" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  ),
  cosmos_bag: (
    <g>
      <path d="M17 13 Q24 17 31 13 L30 17 Q40 24 37 34 Q34 42 24 42 Q14 42 11 34 Q8 24 18 17 Z" fill="#8a5a2b" stroke="#c9a85c" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M17 13 L14 7 M31 13 L34 7" stroke="#c9a85c" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M18 17 Q24 20 30 17" stroke="#d6455d" strokeWidth="2" fill="none" />
      <circle cx="24" cy="30" r="6" fill="none" stroke="#f2d48a" strokeWidth="1" />
      <text x="24" y="33.5" fontSize="9" textAnchor="middle" fill="#f2d48a" fontWeight="700">乾</text>
    </g>
  ),
  night_charm: (
    <g>
      <path d="M24 4 V9" stroke="#c9a85c" strokeWidth="1.6" />
      <rect x="15" y="9" width="18" height="31" rx="2" fill="#f3e6b8" stroke="#b9a3ff" strokeWidth="1.4" />
      <path d="M18 14 H30 M18 35 H30" stroke="#c0392b" strokeWidth="1.2" />
      <text x="24" y="23" fontSize="8" textAnchor="middle" fill="#7a5cc7" fontWeight="700">夜</text>
      <text x="24" y="32" fontSize="8" textAnchor="middle" fill="#7a5cc7" fontWeight="700">明</text>
      <path d="M33 13 a5 5 0 1 0 5 6 a4 4 0 1 1 -5 -6Z" fill="#fff6c8" />
    </g>
  ),
  // ───── 足履 ─────
  cloud_boots: (
    <g>
      <path d="M13 8 H25 V27 Q34 27 39 32 Q41 37 36 38 H13 Z" fill="#e8f7ff" stroke="#7cc8ff" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M13 14 H25" stroke="#9fd4f5" strokeWidth="2" />
      <path d="M6 42 q3 -5 8 -2 q3 -5 9 -1 q4 -4 9 0 q5 -3 9 2" stroke="#bfefff" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  ),
  flame_boots: (
    <g>
      <path d="M13 8 H25 V27 Q34 27 39 32 Q41 37 36 38 H13 Z" fill="#c0392b" stroke="#f2c94c" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M13 14 H25" stroke="#f2c94c" strokeWidth="2" />
      <path d="M10 44 Q8 38 13 36 Q12 40 16 41 Q15 36 20 34 Q19 39 23 41 Q24 37 28 37 Q27 41 31 43 Z" fill="#f2785c" />
      <path d="M17 42 Q17 39 20 38 Q20 41 22 42Z" fill="#ffd36b" />
    </g>
  ),
  // ───── 法器 ─────
  gourd: (
    <g>
      <path d="M24 4 V9" stroke="#6b4a1c" strokeWidth="2" strokeLinecap="round" />
      <path d="M24 7 q5 -3 8 0" stroke="#5aa864" strokeWidth="1.6" fill="none" />
      <circle cx="24" cy="15" r="6.5" fill="#d6a14a" stroke="#8a6326" strokeWidth="1.2" />
      <ellipse cx="24" cy="32" rx="11" ry="11.5" fill="#c98f35" stroke="#8a6326" strokeWidth="1.2" />
      <rect x="18.5" y="20" width="11" height="3" rx="1" fill="#a8432f" />
      <text x="24" y="36" fontSize="9" textAnchor="middle" fill="#fff3c8" fontWeight="700">福</text>
      <path d="M17 28 a8 8 0 0 1 4 -5" stroke="#f2d48a" strokeWidth="1.2" fill="none" />
    </g>
  ),
  thunder_bell: (
    <g>
      <path d="M24 5 V10" stroke="#e9e3ff" strokeWidth="1.6" />
      <path d="M13 34 Q12 12 24 10 Q36 12 35 34 Z" fill="#a78bfa" stroke="#e9e3ff" strokeWidth="1.3" />
      <rect x="10" y="33" width="28" height="4" rx="1.5" fill="#e9e3ff" />
      <circle cx="24" cy="41" r="3" fill="#f2c94c" />
      <path d="M22 16 L19 24 L24 23 L21 31" stroke="#fff6c8" strokeWidth="1.6" fill="none" strokeLinejoin="round" />
    </g>
  ),
  thunder_horn: (
    <g>
      <path d="M9 38 Q14 14 38 7 Q27 18 27 38 Z" fill="#f2c94c" stroke="#a8842a" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M12 32 Q20 30 27 32 M14 25 Q21 23 27 25" stroke="#a8842a" strokeWidth="1" fill="none" />
      <ellipse cx="18" cy="38" rx="9" ry="3" fill="#d9a92f" stroke="#a8842a" strokeWidth="1.2" />
      <path d="M34 15 L31 22 L35 22 L32 29" stroke="#7cc8ff" strokeWidth="1.6" fill="none" strokeLinejoin="round" />
    </g>
  ),
  dragon_pearl: (
    <g>
      <path d="M8 34 Q14 22 24 30 Q34 38 40 26" stroke="#3d6e8c" strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="24" cy="20" r="11" fill="#4f8fb3" stroke="#bfe6ff" strokeWidth="1.4" />
      <circle cx="24" cy="20" r="7" fill="#6fb2d6" opacity="0.7" />
      <circle cx="20" cy="16" r="3" fill="#e8f7ff" opacity="0.85" />
      <path d="M30 26 q3 -3 1 -7" stroke="#e8f7ff" strokeWidth="1" fill="none" opacity="0.6" />
    </g>
  ),
};

/** 法寶圖示：與穿在身上的是同一組立體造型；畫不出來時退回平面圖 */
export function GearIcon({ id, size = 44, dim = false }: { id: string; size?: number; dim?: boolean }) {
  const g = gearById(id);
  const color = g?.color ?? '#9a9eb3';
  const { url, failed } = useFigureImage(g ? { kind: 'icon', id } : null);
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={`gear-icon ${dim ? 'dim' : ''}`}
      role="img"
      aria-label={g?.name ?? id}
      style={{ ['--gear-glow' as string]: color }}
    >
      <circle cx="24" cy="24" r="23" fill="#1a2236" stroke={color} strokeOpacity="0.55" strokeWidth="1.2" />
      <circle cx="24" cy="24" r="21" fill={color} opacity="0.16" />
      {url && <image href={url} x="6" y="6" width="36" height="36" />}
      {(failed || !g) && <g transform="translate(4.8 4.8) scale(0.8)">{ART[id] ?? <circle cx="24" cy="24" r="8" fill={color} />}</g>}
    </svg>
  );
}
