// 降妖的招式表：每位修士一套連招。時間單位是秒，t = 0 是這一套的開頭。
// 節奏參考 pixelfx：蓄力 → 瞬間出招 → 命中時整個畫面停頓一下 → 收招。
import { gearById, type GearSlot } from '../../packages/game-core/index.ts';
import type { StrikeFrame } from '../figure/spec.ts';
import type { AvatarId } from '../state/types.ts';
import type { FxId } from '../vendor/pixelfx/index.js';

/** [時間, 姿勢, 位置, 離地]：位置 0 是原位、1 是貼近妖物；姿勢直接切換，位置平滑移動 */
export type Key = [t: number, frame: StrikeFrame, x: number, y?: number];

export interface Hit {
  t: number;
  /** 命中停頓秒數 */
  stop: number;
  /** 擊退與震動的力道（像素） */
  push: number;
  /** 一套的最後一擊：會心與法器都落在這一下 */
  finisher?: boolean;
}

export interface Cue {
  t: number;
  fx: FxId;
  /** 以誰為基準：自己腳下、妖物腳下、妖物身上；fly 是從手上飛到妖物身上 */
  at: 'self' | 'foe' | 'foeBody' | 'fly';
  dx?: number;
  dy?: number;
  /** 播到這麼久就淡出（fly 則是飛行時間） */
  life?: number;
  /** 顏色跟著法衣走 */
  tinted?: boolean;
  options?: Record<string, unknown>;
}

export interface Move {
  dur: number;
  weapon: 'sword' | 'talisman';
  keys: Key[];
  hits: Hit[];
  cues: Cue[];
}

export const MOVES: Record<AvatarId, Move> = {
  // 青衫劍修：突進三連劍（劈、撩、刺）後翻身退回
  sword: {
    dur: 2.6,
    weapon: 'sword',
    keys: [
      [0, 'guard', 0], [0.16, 'wind', 0], [0.26, 'wind', 0.1], [0.4, 'cut', 0.95], [0.45, 'down', 1],
      [0.78, 'down', 1.02], [0.86, 'rise', 1.08], [1.14, 'draw', 1.02], [1.36, 'draw', 0.9], [1.42, 'thrust', 1.15],
      [1.8, 'thrust', 1.17], [1.86, 'leap', 1.1], [2.02, 'leap', 0.5, 26], [2.18, 'guard', 0], [2.6, 'guard', 0],
    ],
    hits: [{ t: 0.46, stop: 0.09, push: 8 }, { t: 0.92, stop: 0.09, push: 9 }, { t: 1.48, stop: 0.15, push: 18, finisher: true }],
    cues: [
      { t: 0.4, fx: 'swordSlash', at: 'self', dx: 4, tinted: true },
      { t: 0.46, fx: 'hitSpark', at: 'foeBody', dy: 40 },
      // 同一道劍光倒過來播，變成由下往上撩
      { t: 0.86, fx: 'swordSlash', at: 'self', dx: 16, dy: -104, tinted: true, options: { flip: true, angle: Math.PI, seed: 7 } },
      { t: 1.41, fx: 'thrust', at: 'self', dx: 14, tinted: true, options: { reach: 44 } },
    ],
  },
  // 素衣丹修：以丹火凝成火球遠攻，第三發引爆
  alchemy: {
    dur: 2.8,
    weapon: 'sword',
    keys: [
      [0, 'guard', 0], [0.12, 'gather', 0], [0.36, 'gather', -0.05], [0.42, 'cast', 0.12], [0.76, 'cast', 0.1],
      [0.84, 'gather', 0], [1.08, 'gather', -0.05], [1.14, 'cast', 0.12], [1.46, 'cast', 0.1],
      [1.54, 'wind', 0], [1.9, 'wind', -0.12], [1.96, 'cast', 0.2], [2.36, 'cast', 0.18], [2.46, 'guard', 0], [2.8, 'guard', 0],
    ],
    hits: [{ t: 0.68, stop: 0.05, push: 7 }, { t: 1.4, stop: 0.05, push: 7 }, { t: 2.24, stop: 0.14, push: 16, finisher: true }],
    cues: [
      { t: 0.44, fx: 'fireball', at: 'fly', life: 0.24 },
      { t: 0.68, fx: 'hitSpark', at: 'foeBody', dy: 40 },
      { t: 1.16, fx: 'fireball', at: 'fly', life: 0.24 },
      { t: 1.4, fx: 'hitSpark', at: 'foeBody', dy: 40 },
      { t: 1.98, fx: 'fireball', at: 'fly', life: 0.26, options: { radius: 8 } },
      { t: 2.24, fx: 'explosion', at: 'foe', life: 0.9, options: { size: 0.7 } },
    ],
  },
  // 紫袍符修：祭符引電，最後召天雷
  talisman: {
    dur: 2.8,
    weapon: 'talisman',
    keys: [
      [0, 'guard', 0], [0.12, 'gather', 0], [0.4, 'gather', -0.05], [0.46, 'cast', 0.12], [0.78, 'cast', 0.1],
      [0.86, 'gather', 0], [1.1, 'gather', -0.05], [1.16, 'cast', 0.12], [1.46, 'cast', 0.1],
      [1.54, 'leap', 0], [1.96, 'leap', -0.05, 10], [2.08, 'cast', 0.16], [2.4, 'cast', 0.14], [2.5, 'guard', 0], [2.8, 'guard', 0],
    ],
    hits: [{ t: 0.54, stop: 0.05, push: 7 }, { t: 1.24, stop: 0.05, push: 7 }, { t: 2.12, stop: 0.14, push: 14, finisher: true }],
    cues: [
      { t: 0.46, fx: 'zap', at: 'foeBody' },
      { t: 1.16, fx: 'zap', at: 'foeBody', options: { seed: 9 } },
      { t: 1.38, fx: 'lightning', at: 'foe', life: 1.3 },
    ],
  },
  // 赤袍體修：重劈、上挑，再躍起震地
  body: {
    dur: 2.8,
    weapon: 'sword',
    keys: [
      [0, 'guard', 0], [0.12, 'wind', 0], [0.34, 'wind', 0.3], [0.44, 'cut', 0.92], [0.48, 'down', 1],
      [0.86, 'down', 1.02], [0.94, 'rise', 1.08], [1.24, 'rise', 1.05], [1.3, 'leap', 0.95], [1.54, 'leap', 0.92, 40], [1.62, 'leap', 0.98, 36],
      [1.7, 'slam', 1.1], [2.14, 'slam', 1.1], [2.2, 'leap', 1], [2.32, 'leap', 0.45, 20], [2.44, 'guard', 0], [2.8, 'guard', 0],
    ],
    hits: [{ t: 0.49, stop: 0.12, push: 10 }, { t: 1, stop: 0.08, push: 8 }, { t: 1.72, stop: 0.18, push: 18, finisher: true }],
    cues: [
      { t: 0.15, fx: 'heavyCleave', at: 'self', dx: 38, life: 0.8 },
      { t: 0.92, fx: 'uppercut', at: 'self', dx: 8 },
      { t: 1.7, fx: 'groundSlam', at: 'self', dx: 40, life: 0.7 },
    ],
  },
};

/** 法器讓最後一擊帶上屬性。lead：特效開始後多久才打到 */
const RELIC_FX: Record<string, { fx: FxId; at: Cue['at']; lead: number; life: number; options?: Record<string, unknown> }> = {
  gourd: { fx: 'explosion', at: 'foe', lead: 0, life: 0.9, options: { size: 0.6 } },
  thunder_bell: { fx: 'lightning', at: 'foe', lead: 0.74, life: 1.3 },
  thunder_horn: { fx: 'lightning', at: 'foe', lead: 0.74, life: 1.3, options: { palette: ['#33240a', '#78501b', '#c08a30', '#f0b45a', '#ffd158', '#ffe99e', '#fff8e4', '#ffffff'] } },
  dragon_pearl: { fx: 'splash', at: 'foe', lead: 0.16, life: 1.2, options: { stone: false } },
};

/** 依裝備組出這一套連招 */
export function moveFor(avatar: AvatarId, gear: Partial<Record<GearSlot, string>>): Move {
  const m = MOVES[avatar];
  const relic = gear.relic ? RELIC_FX[gear.relic] : undefined;
  // 本來就有同樣特效時（例如符修帶雷鈴）不重複播放
  if (!relic || m.cues.some((c) => c.fx === relic.fx)) return m;
  const end = m.hits.find((h) => h.finisher)!;
  const { lead, ...cue } = relic;
  return { ...m, cues: [...m.cues, { ...cue, t: end.t - lead }].sort((a, b) => a.t - b.t) };
}

/** 劍光的顏色：穿了法衣就用法衣的顏色，沒穿用特效原本的顏色 */
export function trailColors(gear: Partial<Record<GearSlot, string>>): string[] | undefined {
  const c = gearById(gear.robe)?.color;
  if (!c) return undefined;
  const n = parseInt(c.slice(1), 16);
  const rgb = [n >> 16, (n >> 8) & 255, n & 255];
  // 負值往黑、正值往白
  return [-0.7, -0.45, -0.15, 0, 0.45, 0.8, 1].map((k) => `#${rgb.map((v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, '0')).join('')}`);
}

export function stanceAt(m: Move, t: number): { frame: StrikeFrame; x: number; y: number } {
  let i = 0;
  while (i < m.keys.length - 1 && m.keys[i + 1][0] <= t) i++;
  const [t0, frame, x0, y0 = 0] = m.keys[i];
  const next = m.keys[i + 1];
  if (!next) return { frame, x: x0, y: y0 };
  const k = Math.min(1, Math.max(0, (t - t0) / (next[0] - t0)));
  const e = k * k * (3 - 2 * k);
  return { frame, x: x0 + (next[2] - x0) * e, y: y0 + ((next[3] ?? 0) - y0) * e };
}

/** 這套連招用到的姿勢（待機的 guard 排第一，最先畫） */
export const framesOf = (m: Move): StrikeFrame[] => [...new Set<StrikeFrame>(['guard', ...m.keys.map((k) => k[1])])];
