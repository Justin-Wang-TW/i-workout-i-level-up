// 降妖畫面的導演：推進招式時間，切換人物姿勢、移動位置、播放 pixelfx 特效，
// 並在命中時讓整個畫面停頓、妖物被擊退。每一格都直接改 DOM，不經過 React 重繪。
import { useEffect, useRef } from 'react';
import type { StrikeHandle } from '../components/StrikeFrames.tsx';
import { FX, clearFrame, composite, createFrame, createFx, type Frame, type Fx } from '../vendor/pixelfx/index.js';
import { stanceAt, type Cue, type Hit, type Move } from './moves.ts';

/** 一格特效像素等於幾個畫面像素 */
const PIXEL = 2;
/** 每幾套連招，最後一擊會心一次（平均每 6 下一次） */
const CRIT_EVERY = 2;

interface Playing {
  fx: Fx;
  age: number;
  life: number;
  fly?: { x: number; y: number; dx: number; dy: number };
}

export function useBattle({ move, trail, paused, onHit }: { move: Move; trail?: string[]; paused: boolean; onHit: (h: Hit, crit: boolean) => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLDivElement>(null);
  const foe = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const figure = useRef<StrikeHandle>(null);

  useEffect(() => {
    const [S, P, F, C] = [stage.current, player.current, foe.current, canvas.current];
    const ctx = C?.getContext('2d');
    if (paused || !S || !P || !F || !C || !ctx) return;

    let frame: Frame = createFrame(1, 1);
    let img = new ImageData(1, 1);
    /** 舞台上的位置（畫面像素）：自己與妖物的中心、地面、身高、貼近時要走的距離 */
    const at = { self: 0, foe: 0, ground: 0, foeGround: 0, tall: 0, foeTall: 0, dash: 0 };
    // 用 offset 系列量位置，不受動畫中的 transform 影響
    const measure = () => {
      const w = Math.max(1, Math.ceil(S.clientWidth / PIXEL));
      const h = Math.max(1, Math.ceil(S.clientHeight / PIXEL));
      if (frame.w !== w || frame.h !== h) {
        frame = createFrame(w, h);
        img = new ImageData(w, h);
        C.width = w;
        C.height = h;
        C.style.width = `${w * PIXEL}px`;
        C.style.height = `${h * PIXEL}px`;
      }
      const box = F.offsetParent as HTMLElement;
      at.tall = P.offsetHeight;
      at.self = P.offsetLeft + P.offsetWidth / 2;
      at.ground = P.offsetTop + P.offsetHeight * 0.94;
      at.foeTall = F.offsetHeight;
      at.foe = box.offsetLeft + F.offsetLeft + F.offsetWidth / 2;
      at.foeGround = box.offsetTop + F.offsetTop + F.offsetHeight * 0.92;
      at.dash = Math.max(0, at.foe - at.self - F.offsetWidth * 0.3 - P.offsetWidth * 0.5);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(S);
    ro.observe(F);

    let t = 0;
    let round = 0;
    let freeze = 0;
    let nextHit = 0;
    let nextCue = 0;
    let x = 0;
    // 妖物的擊退（彈簧）、閃白、吃痛表情與畫面震動
    let push = 0;
    let pushV = 0;
    let flash = 0;
    let ouch = 0;
    let shake = 0;
    let dirty = false;
    let live: Playing[] = [];

    const spawn = (c: Omit<Cue, 't'>) => {
      const mod = FX[c.fx];
      // pixelfx 的座標：往右為 x、往下為 y
      const px = (v: number) => Math.round(v / PIXEL);
      const body = at.foeGround - at.foeTall * 0.45;
      let [cx, cy] = [at.foe, at.foeGround];
      if (c.at === 'self') [cx, cy] = [at.self + x, at.ground];
      if (c.at === 'foeBody') cy = body;
      const from = { x: at.self + x + at.tall * 0.58, y: at.ground - at.tall * 0.36 };
      if (c.at === 'fly') [cx, cy] = [from.x, from.y];
      const fx = createFx(mod, {
        ...c.options,
        ...(c.tinted && trail ? { palette: trail } : {}),
        x: px(cx + (c.dx ?? 0)),
        y: px(cy + (c.dy ?? 0)),
      });
      live.push({ fx, age: 0, life: c.life ?? Infinity, fly: c.at === 'fly' ? { x: px(from.x), y: px(from.y), dx: px(at.foe - from.x), dy: px(body - from.y) } : undefined });
    };

    const step = (dt: number) => {
      t += dt;
      while (nextCue < move.cues.length && move.cues[nextCue].t <= t) spawn(move.cues[nextCue++]);
      while (nextHit < move.hits.length && move.hits[nextHit].t <= t) {
        const h = move.hits[nextHit++];
        const crit = !!h.finisher && round % CRIT_EVERY === CRIT_EVERY - 1;
        // 最後一擊本來就有大特效時，會心只放大傷害數字，畫面才不會一片白
        if (crit && !move.cues.some((c) => c.at === 'foe' || c.fx === 'groundSlam')) spawn({ fx: 'critHit', at: 'foe' });
        freeze = h.stop;
        flash = 0.1;
        ouch = h.finisher ? 0.42 : 0.26;
        shake = h.finisher ? 0.22 : 0.08;
        pushV = h.push * 28;
        onHit(h, crit);
      }
      if (t >= move.dur) {
        t -= move.dur;
        round++;
        nextHit = 0;
        nextCue = 0;
      }
      pushV += (-push * 420 - pushV * 24) * dt;
      push += pushV * dt;
      for (const p of live) {
        p.age += dt;
        if (p.fly) {
          const k = Math.min(1, p.age / p.life);
          p.fx.options.x = Math.round(p.fly.x + p.fly.dx * k);
          p.fx.options.y = Math.round(p.fly.y + p.fly.dy * k);
        }
        p.fx.update(dt);
        if (p.age >= p.life) p.fx.stop();
      }
      // 飛到了就消失，其他的淡出
      live = live.filter((p) => !p.fx.done() && !(p.fly && p.age >= p.life));
    };

    const paint = () => {
      const s = stanceAt(move, t);
      x = s.x * at.dash;
      figure.current?.show(s.frame);
      P.style.transform = `translate(${x.toFixed(1)}px, ${(-s.y).toFixed(1)}px)`;
      F.style.transform = `translateX(${push.toFixed(1)}px) rotate(${(push * 0.35).toFixed(1)}deg)`;
      F.style.filter = flash > 0 ? 'brightness(2.4) saturate(0.4)' : '';
      F.classList.toggle('is-hurt', ouch > 0);
      const amp = shake > 0 ? Math.ceil(shake * 14) : 0;
      S.style.transform = amp ? `translate(${(Math.random() * 2 - 1) * amp}px, ${(Math.random() * 2 - 1) * amp}px)` : '';
      if (!live.length && !dirty) return;
      clearFrame(frame);
      for (const p of live) p.fx.draw(frame);
      composite(frame, img.data, null);
      ctx.putImageData(img, 0, 0);
      dirty = live.length > 0;
    };

    let last = performance.now();
    let raf = requestAnimationFrame(function tick(now) {
      // 切到背景再回來時，不要一次補播很久
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      flash -= dt;
      ouch -= dt;
      shake -= dt;
      // 命中停頓：人物、妖物、特效一起定住
      if (freeze > 0) freeze -= dt;
      else step(dt);
      paint();
      raf = requestAnimationFrame(tick);
    });

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      figure.current?.show('guard');
      for (const el of [S, P, F]) el.style.transform = '';
      F.style.filter = '';
      F.classList.remove('is-hurt');
      ctx.clearRect(0, 0, C.width, C.height);
    };
  }, [move, trail, paused, onHit]);

  return { stage, player, foe, canvas, figure };
}
