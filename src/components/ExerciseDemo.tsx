// 立體動作示範：可以拖曳旋轉、切換視角、放慢或停在某個要點。縮圖只播放，不接受操作。
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { MOVES3, MUSCLE_LABEL, cueAt } from '../demo3d/motion.ts';
import type { Shot } from '../demo3d/stage.ts';
import { useGame } from '../state/GameContext.tsx';
import { ExerciseDemoFlat } from './ExerciseDemoFlat.tsx';

type Stage = { drawDemo: (c: HTMLCanvasElement, s: Shot) => void };
let stage: Stage | null = null;
let broken = false;

const still = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const VIEWS = [
  { name: '側面', yaw: 0 },
  { name: '正面', yaw: 90 },
  { name: '背面', yaw: -90 },
] as const;

/** 轉到目標角度，走最近的方向 */
const turn = (from: number, to: number, k: number) => from + ((((to - from) % 360) + 540) % 360 - 180) * k;

export function ExerciseDemo({ id, name, size = 'lg', mirror = false, animate = true }: { id: string; name: string; size?: 'sm' | 'lg'; mirror?: boolean; animate?: boolean }) {
  const { save } = useGame();
  const look = save.player?.look;
  const hair = look?.hairColor ?? '#c9ccd6';
  const sash = look?.robe ?? '#e9e4d8';
  const move = MOVES3[id];
  const lg = size === 'lg';
  // 換邊時人偶左右對調，視角也要跟著對調
  const facing = mirror ? -1 : 1;

  const canvas = useRef<HTMLCanvasElement>(null);
  const wrong = useRef<HTMLCanvasElement>(null);
  /** 正在對照第幾個常見錯誤；null 為只看標準動作 */
  const [fault, setFault] = useState<number | null>(null);
  const [failed, setFailed] = useState(broken);
  // 清單很長時縮圖只畫一張靜止姿勢，不持續耗電
  const frozen = () => !animate || still();
  const [playing, setPlaying] = useState(() => !frozen());
  const [slow, setSlow] = useState(false);
  const [cue, setCue] = useState(() => (move ? cueAt(move, frozen() ? move.still : 0) : 0));
  // 每一格都會變的數值放在 ref，不觸發重新渲染
  const live = useRef({ phase: move && frozen() ? move.still : 0, yaw: (move?.view ?? 0) * facing, goal: null as number | null, drag: null as number | null, dirty: true });

  useEffect(() => {
    if (!move || failed) return;
    let raf = 0;
    let off = false;
    let last = 0;
    let shown = -1;
    let retried = false;
    live.current.dirty = true;
    const tick = (now: number) => {
      if (off) return;
      raf = requestAnimationFrame(tick);
      const s = live.current;
      const c = canvas.current;
      // 縮圖每秒 20 格、大圖 40 格就夠順，省電
      if (!c || !stage || now - last < (lg ? 23 : 48)) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (playing) s.phase = (s.phase + (dt * (slow ? 0.5 : 1)) / move.duration) % 1;
      if (s.goal !== null) {
        s.yaw = still() ? s.goal : turn(s.yaw, s.goal, Math.min(1, dt * 9));
        if (Math.abs(turn(s.yaw, s.goal, 1) - s.yaw) < 0.3) s.goal = null;
      }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const views = wrong.current && fault !== null ? [c, wrong.current] : [c];
      for (const v of views) {
        const [w, h] = [Math.round(v.clientWidth * dpr), Math.round(v.clientHeight * dpr)];
        if (!w || !h) return;
        if (v.width !== w || v.height !== h) {
          v.width = w;
          v.height = h;
          s.dirty = true;
        }
      }
      if (!playing && s.goal === null && s.drag === null && !s.dirty) return;
      try {
        const shot = { id, phase: s.phase, yaw: s.yaw, hair, sash, mirror, pulse: playing ? 0.5 + 0.5 * Math.sin(now / 420) : 0.6, footer: lg && fault === null ? 0.16 : 0 };
        views.forEach((v, i) => stage!.drawDemo(v, i ? { ...shot, fault: fault! } : shot));
        s.dirty = false;
        retried = false;
      } catch {
        // 切到背景時 WebGL 可能被系統收回：重建一次，再失敗才改用平面示範
        if (retried) {
          broken = true;
          setFailed(true);
        }
        retried = true;
        s.dirty = true;
      }
      const n = cueAt(move, s.phase);
      if (lg && n !== shown) {
        shown = n;
        setCue(n);
      }
    };
    const start = () => {
      if (!off) raf = requestAnimationFrame(tick);
    };
    if (stage) start();
    else
      import('../demo3d/stage.ts').then(
        (m) => {
          stage = m;
          start();
        },
        // 離線且尚未下載過：這次先用平面示範，下次再試
        () => !off && setFailed(true),
      );
    return () => {
      off = true;
      cancelAnimationFrame(raf);
    };
  }, [id, move, failed, playing, slow, lg, hair, sash, mirror, fault]);

  if (!move) return null;
  if (failed) return <ExerciseDemoFlat id={id} name={name} size={size} />;
  if (!lg) return <canvas ref={canvas} className="demo3d-thumb" role="img" aria-label={`${name}動作示範`} />;

  const down = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    live.current.drag = e.clientX;
    live.current.goal = null;
  };
  const drag = (e: PointerEvent) => {
    const s = live.current;
    if (s.drag === null) return;
    s.yaw -= (e.clientX - s.drag) * 0.6;
    s.drag = e.clientX;
  };
  const release = () => {
    live.current.drag = null;
    live.current.dirty = true;
  };

  const spin = { onPointerDown: down, onPointerMove: drag, onPointerUp: release, onPointerCancel: release };
  const compare = (n: number | null) => {
    setFault(n);
    live.current.goal = (n === null ? move.view : move.faults[n].view) * facing;
  };
  const bad = fault === null ? null : move.faults[fault];

  return (
    <div className="demo3d">
      <div className={bad ? 'demo3d-pair' : undefined}>
        <div className="demo3d-stage">
          <canvas ref={canvas} role="img" aria-label={`${name}標準動作示範`} {...spin} />
          {bad ? (
            <span className="demo3d-tag good">✓ 標準</span>
          ) : (
            <>
              <span className="demo3d-muscles">鍛鍊：{move.muscles.map((m) => MUSCLE_LABEL[m]).join('・')}</span>
              <span className="demo3d-hint">↔ 拖曳旋轉</span>
              <p className="demo3d-cue">{move.cues[cue].text}</p>
            </>
          )}
        </div>
        {bad && (
          <div className="demo3d-stage bad">
            <canvas ref={wrong} role="img" aria-label={`${name}錯誤示範：${bad.label}`} {...spin} />
            <span className="demo3d-tag bad">✕ 錯誤</span>
          </div>
        )}
      </div>
      <div className="demo3d-faults" role="group" aria-label="常見錯誤對比">
        <button type="button" className="demo3d-btn" aria-pressed={fault === null} onClick={() => compare(null)}>
          標準動作
        </button>
        {move.faults.map((f, i) => (
          <button key={f.label} type="button" className="demo3d-btn fault" aria-pressed={fault === i} onClick={() => compare(i)}>
            ✕ {f.label}
          </button>
        ))}
      </div>
      {bad && (
        <p className="demo3d-fix" aria-live="polite">
          <b>改正：</b>
          {bad.fix}
        </p>
      )}
      <div className="demo3d-bar">
        <button type="button" className="demo3d-btn" aria-label={playing ? '暫停示範' : '播放示範'} onClick={() => setPlaying((p) => !p)}>
          {playing ? '❚❚' : '▶'}
        </button>
        <button type="button" className="demo3d-btn" aria-pressed={slow} onClick={() => setSlow((v) => !v)}>
          慢放
        </button>
        <span className="demo3d-cues" role="group" aria-label="動作要點">
          {move.cues.map((c, i) => (
            <button
              key={c.text}
              type="button"
              className="demo3d-btn"
              aria-label={`要點 ${i + 1}：${c.text}`}
              aria-current={i === cue}
              onClick={() => {
                // 停在這個要點的中段，姿勢最清楚
                const end = move.cues[i + 1]?.t ?? 1;
                live.current.phase = (c.t + end) / 2;
                live.current.dirty = true;
                setCue(i);
                setPlaying(false);
              }}
            >
              {i + 1}
            </button>
          ))}
        </span>
        <span className="demo3d-views" role="group" aria-label="視角">
          {VIEWS.map((v) => (
            <button
              key={v.name}
              type="button"
              className="demo3d-btn"
              onClick={() => {
                live.current.goal = v.yaw * facing;
              }}
            >
              {v.name}
            </button>
          ))}
        </span>
      </div>
    </div>
  );
}
