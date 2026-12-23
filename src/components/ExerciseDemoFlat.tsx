// 動作示範的平面備援：手機無法使用 WebGL 時，用玉色火柴人循環演示
import { useEffect, useRef } from 'react';
import { GROUND_Y, LEN, MOVES, poseAt, skeleton, type Move, type Skeleton, type Vec } from './exerciseMoves.ts';

type Seg = [string, (s: Skeleton) => [Vec, Vec]];

// 遠側肢體先畫（較暗），近側後畫（較亮）
const FAR: Seg[] = [
  ['leg-u-1', (s) => [s.hip, s.knees[1]]],
  ['leg-l-1', (s) => [s.knees[1], s.feet[1]]],
  ['arm-u-1', (s) => [s.neck, s.elbows[1]]],
  ['arm-l-1', (s) => [s.elbows[1], s.hands[1]]],
];
const NEAR: Seg[] = [
  ['torso', (s) => [s.hip, s.neck]],
  ['leg-u-0', (s) => [s.hip, s.knees[0]]],
  ['leg-l-0', (s) => [s.knees[0], s.feet[0]]],
  ['arm-u-0', (s) => [s.neck, s.elbows[0]]],
  ['arm-l-0', (s) => [s.elbows[0], s.hands[0]]],
];

function draw(svg: SVGSVGElement, s: Skeleton) {
  for (const [id, get] of [...FAR, ...NEAR]) {
    const el = svg.querySelector(`[data-part="${id}"]`);
    if (!el) continue;
    const [a, b] = get(s);
    el.setAttribute('x1', a[0].toFixed(2));
    el.setAttribute('y1', a[1].toFixed(2));
    el.setAttribute('x2', b[0].toFixed(2));
    el.setAttribute('y2', b[1].toFixed(2));
  }
  const head = svg.querySelector('[data-part="head"]');
  head?.setAttribute('cx', s.head[0].toFixed(2));
  head?.setAttribute('cy', s.head[1].toFixed(2));
}

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function ExerciseDemoFlat({ id, name, size = 'lg' }: { id: string; name: string; size?: 'sm' | 'lg' }) {
  const ref = useRef<SVGSVGElement>(null);
  const move: Move | undefined = MOVES[id];

  useEffect(() => {
    const svg = ref.current;
    if (!svg || !move) return;
    if (reducedMotion()) {
      draw(svg, skeleton(move, move.keys[move.still].pose));
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const phase = (now - start) / 1000 / move.duration;
      draw(svg, skeleton(move, poseAt(move, phase)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [move]);

  if (!move) return null;
  const farClass = move.front ? 'demo-limb' : 'demo-limb far';
  return (
    <svg
      ref={ref}
      className={`exercise-demo ${size}`}
      viewBox="0 -10 200 150"
      role="img"
      aria-label={`${name}動作示範`}
    >
      <ellipse cx="100" cy={GROUND_Y + 2} rx="88" ry="5" className="demo-ground" />
      <line x1="10" y1={GROUND_Y} x2="190" y2={GROUND_Y} className="demo-ground-line" />
      <g className="demo-figure">
        {FAR.map(([part]) => (
          <line key={part} data-part={part} className={farClass} />
        ))}
        {NEAR.map(([part]) => (
          <line key={part} data-part={part} className={part === 'torso' ? 'demo-limb torso' : 'demo-limb'} />
        ))}
        <circle data-part="head" r={LEN.head} className="demo-head" />
      </g>
    </svg>
  );
}
