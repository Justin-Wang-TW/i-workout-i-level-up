// 立體動作示範：每個功法的關鍵姿勢與骨架計算（原創數據，不含任何外部模型或動作捕捉檔）。
// 座標：面向 +x、上方 +y、地面 y = 0；index 0 在 +z 側、1 在 -z 側。單位約 1.5 公分。
// 角度：軀幹 0 = 直立、90 = 俯臥（頭朝 +x）、-90 = 仰臥；腳掌 0 = 踩平、正值 = 腳尖朝下。

export type V3 = [number, number, number];
type Pair<T> = [T, T];

export const BONE = {
  thigh: 26,
  shin: 25,
  abdomen: 14,
  chest: 21,
  upperArm: 18,
  forearm: 16,
  hipHalf: 5.2,
  shoulderHalf: 10.5,
  /** 腳踝到腳尖、腳跟、腳底 */
  toe: 10,
  heel: 3.4,
  sole: 4.2,
  /** 手掌貼地時手腕的高度 */
  wrist: 2.6,
};
const TORSO = BONE.abdomen + BONE.chest;
const LEG = BONE.thigh + BONE.shin;

export type Muscle = 'chest' | 'shoulder' | 'arm' | 'abs' | 'back' | 'glute' | 'thigh' | 'calf' | 'neck';
export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: '胸',
  shoulder: '肩',
  arm: '手臂',
  abs: '核心',
  back: '背',
  glute: '臀',
  thigh: '大腿',
  calf: '小腿',
  neck: '頸',
};

export interface Pose3 {
  hip: V3;
  torso: number;
  /** 胸椎相對骨盆的彎曲：正值前彎、負值後仰 */
  curl: number;
  /** 頭的角度（世界座標，同軀幹定義） */
  head: number;
  feet: Pair<V3>;
  /** 腳掌俯仰 */
  toe: Pair<number>;
  /** 手腕位置：hold 為 true 時是相對肩膀的位移，否則是世界座標 */
  hands: Pair<V3>;
  hold: boolean;
  /** 沿脊椎側轉：0 = 不轉、90 = 側躺（胸口朝 +z、index 0 在上） */
  roll?: number;
  /** 胸口相對骨盆再多轉的角度 */
  twist?: number;
  /** 個別指定手肘、膝蓋彎的方向與手掌貼地時指尖的方向（世界座標） */
  elbows?: Pair<V3>;
  knees?: Pair<V3>;
  palms?: Pair<V3>;
}

type FullPose = Required<Pose3>;

/** 常見錯誤：在標準姿勢上改動，時間點完全相同，才能同步對照 */
export interface Fault {
  label: string;
  /** 怎麼改正 */
  fix: string;
  /** 用紅光標出的部位 */
  parts: Muscle[];
  /** 最看得出差別的視角 */
  view: number;
  change: (p: Pose3, t: number) => Pose3;
}

export interface Move3 {
  /** 一次循環的秒數 */
  duration: number;
  muscles: Muscle[];
  /** 預設視角：0 = 正側面、90 = 正面 */
  view: number;
  knee: V3;
  elbow: V3;
  keys: { t: number; pose: Pose3 }[];
  /** 動作要點：對應到循環中的時間點，依序排列，第一個從 0 開始 */
  cues: { t: number; text: string }[];
  /** 靜止時（減少動態效果）顯示的時間點 */
  still: number;
  faults: Fault[];
}

export interface Frame {
  up: V3;
  front: V3;
}

export interface Skeleton3 {
  hip: V3;
  waist: V3;
  neck: V3;
  /** 骨盆、腰、胸、頭的朝向：up 向頭頂、front 向正面 */
  frame: Record<'pelvis' | 'waist' | 'chest' | 'head', Frame>;
  feet: Pair<Frame>;
  palms: Pair<V3>;
  hips: Pair<V3>;
  knees: Pair<V3>;
  ankles: Pair<V3>;
  /** 這個腳掌姿勢下，腳踝最低的高度 */
  floor: Pair<number>;
  shoulders: Pair<V3>;
  elbows: Pair<V3>;
  wrists: Pair<V3>;
}

const rad = (d: number) => (d * Math.PI) / 180;
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3): V3 => add(a, b, -1);
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3) => Math.hypot(...a);
const unit = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixV = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const both = <T,>(f: (i: 0 | 1) => T): Pair<T> => [f(0), f(1)];
const side = (i: 0 | 1) => (i === 0 ? 1 : -1);
/** 軀幹方向（骨盆 → 頭） */
export const up = (deg: number): V3 => [Math.sin(rad(deg)), Math.cos(rad(deg)), 0];

/** 繞軸旋轉；正值讓俯臥的人轉成胸口朝 +z */
const turn = (v: V3, axis: V3, deg: number): V3 => {
  const [c, s] = [Math.cos(rad(-deg)), Math.sin(rad(-deg))];
  const x: V3 = [axis[1] * v[2] - axis[2] * v[1], axis[2] * v[0] - axis[0] * v[2], axis[0] * v[1] - axis[1] * v[0]];
  const d = dot(axis, v) * (1 - c);
  return [v[0] * c + x[0] * s + axis[0] * d, v[1] * c + x[1] * s + axis[1] * d, v[2] * c + x[2] * s + axis[2] * d];
};
const frame = (deg: number, roll: number): Frame => {
  const u = up(deg);
  return { up: u, front: turn([Math.cos(rad(deg)), -Math.sin(rad(deg)), 0], u, roll) };
};

/** 腳掌在某個俯仰角時，腳踝至少要多高才不會穿過地面 */
export function ankleHeight(toe: number) {
  const s = Math.sin(rad(toe));
  const c = Math.cos(rad(toe));
  return Math.max(BONE.toe * s + BONE.sole * c, -BONE.heel * s + BONE.sole * c, 2.4);
}

/** 兩節 IK。關節會落到地面以下時，往身體外側轉開 */
export function solve(root: V3, target: V3, l1: number, l2: number, pole: V3, minY: number, out: number): [V3, V3] {
  const d0 = sub(target, root);
  const raw = len(d0) || 0.001;
  const d = Math.min(Math.max(raw, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const u = unit(d0);
  const flat = (v: V3) => add(v, u, -dot(v, u));
  const p = unit(flat(pole));
  const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const r = l1 * Math.sqrt(Math.max(0, 1 - cos * cos));
  const base = add(root, u, l1 * cos);
  let mid = add(base, p, r);
  if (mid[1] < minY) {
    const o = unit(flat([0, 0.35, out]));
    for (let k = 0.1; k <= 1.001 && mid[1] < minY; k += 0.1) mid = add(base, unit(mixV(p, o, k)), r);
  }
  return [mid, add(root, u, d)];
}

const shouldersOf = (p: Pose3): { waist: V3; neck: V3; shoulders: Pair<V3> } => {
  const waist = add(p.hip, up(p.torso + p.curl * 0.4), BONE.abdomen);
  const neck = add(waist, up(p.torso + p.curl), BONE.chest);
  const across = turn([0, 0, 1], up(p.torso + p.curl), (p.roll ?? 0) + (p.twist ?? 0));
  return { waist, neck, shoulders: both((i) => add(neck, across, side(i) * BONE.shoulderHalf)) };
};

const ease = (t: number) => t * t * (3 - 2 * t);

/** 手臂擺動沿弧線走，手肘才不會在途中折起來 */
function swing(a: V3, b: V3, t: number): V3 {
  const [ua, ub] = [unit(a), unit(b)];
  const ang = Math.acos(Math.min(1, Math.max(-1, dot(ua, ub))));
  const l = mix(len(a), len(b), t);
  if (ang < 0.01) return mixV(a, b, t);
  const s = Math.sin(ang) || 0.001;
  return add([0, 0, 0], unit(add([ua[0] * (Math.sin((1 - t) * ang) / s), ua[1] * (Math.sin((1 - t) * ang) / s), ua[2] * (Math.sin((1 - t) * ang) / s)], ub, Math.sin(t * ang) / s)), l);
}

const worldHands = (p: Pose3): Pair<V3> => {
  if (!p.hold) return p.hands;
  const { shoulders } = shouldersOf(p);
  return both((i) => add(shoulders[i], p.hands[i]));
};

const full = (m: Move3, p: Pose3): FullPose => ({
  roll: 0,
  twist: 0,
  elbows: both((i) => [m.elbow[0], m.elbow[1], m.elbow[2] * side(i)]),
  knees: both((i) => turn([m.knee[0], m.knee[1], m.knee[2] * side(i)], up(p.torso), p.roll ?? 0)),
  palms: [[1, 0, 0], [1, 0, 0]],
  ...p,
});

export function poseAt3(m: Move3, phase: number, fault?: Fault): FullPose {
  const t = ((phase % 1) + 1) % 1;
  let i = 0;
  while (i < m.keys.length - 2 && t > m.keys[i + 1].t) i += 1;
  const [ka, kb] = [m.keys[i], m.keys[i + 1]];
  const [a, b] = [ka, kb].map((q) => full(m, fault ? fault.change(q.pose, q.t) : q.pose));
  const k = ease(Math.min(1, Math.max(0, (t - ka.t) / (kb.t - ka.t || 1))));
  const arc = a.hold && b.hold;
  const [ha, hb] = arc ? [a.hands, b.hands] : [worldHands(a), worldHands(b)];
  return {
    hip: mixV(a.hip, b.hip, k),
    torso: mix(a.torso, b.torso, k),
    curl: mix(a.curl, b.curl, k),
    head: mix(a.head, b.head, k),
    feet: both((n) => mixV(a.feet[n], b.feet[n], k)),
    toe: both((n) => mix(a.toe[n], b.toe[n], k)),
    hands: both((n) => (arc ? swing(ha[n], hb[n], k) : mixV(ha[n], hb[n], k))),
    hold: arc,
    roll: mix(a.roll, b.roll, k),
    twist: mix(a.twist, b.twist, k),
    elbows: both((n) => mixV(a.elbows[n], b.elbows[n], k)),
    knees: both((n) => mixV(a.knees[n], b.knees[n], k)),
    palms: both((n) => mixV(a.palms[n], b.palms[n], k)),
  };
}

export function skeleton3(p: FullPose): Skeleton3 {
  const { waist, neck, shoulders } = shouldersOf(p);
  const hands = worldHands(p);
  const hips = both((i) => add(p.hip, turn([0, 0, 1], up(p.torso), p.roll), side(i) * BONE.hipHalf));
  // 側躺時是腳的外側著地
  const flat = Math.cos(rad(p.roll)) ** 2;
  const floor = both((i) => mix(3.2, ankleHeight(p.toe[i]), flat));
  const legs = both((i) => {
    const f = p.feet[i];
    return solve(hips[i], [f[0], Math.max(f[1], floor[i]), f[2]], BONE.thigh, BONE.shin, p.knees[i], 4, side(i));
  });
  const arms = both((i) => {
    const h = hands[i];
    return solve(shoulders[i], [h[0], Math.max(h[1], BONE.wrist), h[2]], BONE.upperArm, BONE.forearm, p.elbows[i], 2.6, side(i));
  });
  return {
    hip: p.hip,
    waist,
    neck,
    frame: {
      pelvis: frame(p.torso, p.roll),
      waist: frame(p.torso + p.curl * 0.4, p.roll + p.twist * 0.4),
      chest: frame(p.torso + p.curl, p.roll + p.twist),
      head: frame(p.head, p.roll + p.twist),
    },
    feet: both((i) => {
      const t = rad(p.toe[i]);
      const u = up(p.torso);
      return { front: turn([Math.cos(t), -Math.sin(t), side(i) * 0.16], u, p.roll), up: turn([Math.sin(t), Math.cos(t), 0], u, p.roll) };
    }),
    palms: p.palms,
    hips,
    knees: both((i) => legs[i][0]),
    ankles: both((i) => legs[i][1]),
    floor,
    shoulders,
    elbows: both((i) => arms[i][0]),
    wrists: both((i) => arms[i][1]),
  };
}

/** 目前播到第幾個要點 */
export function cueAt(m: Move3, phase: number) {
  const t = ((phase % 1) + 1) % 1;
  let n = 0;
  m.cues.forEach((c, i) => {
    if (t + 1e-6 >= c.t) n = i;
  });
  return n;
}

// ───── 姿勢工具 ─────
/** 左右對稱：z 以外側為正 */
const sym = (x: number, y: number, z: number): Pair<V3> => [
  [x, y, z],
  [x, y, -z],
];
/** 左右不同：第一組給 index 0、第二組給 index 1，z 都以外側為正 */
const pair = (a: V3, b: V3): Pair<V3> => [a, [b[0], b[1], -b[2]]];
const swap = (v: Pair<V3>): Pair<V3> => both((i) => [v[1 - i][0], v[1 - i][1], -v[1 - i][2]]);
const flip = (p: Pose3): Pose3 => ({
  ...p,
  feet: both((i) => [p.feet[1 - i][0], p.feet[1 - i][1], -p.feet[1 - i][2]]),
  toe: [p.toe[1], p.toe[0]],
  hands: both((i) => [p.hands[1 - i][0], p.hands[1 - i][1], -p.hands[1 - i][2]]),
  ...(p.roll ? { roll: -p.roll } : {}),
  ...(p.twist ? { twist: -p.twist } : {}),
  ...(p.elbows ? { elbows: swap(p.elbows) } : {}),
  ...(p.knees ? { knees: swap(p.knees) } : {}),
});
const key = (t: number, pose: Pose3) => ({ t, pose });

const HANG = sym(1, -33, 3.5);
const STAND: Pose3 = { hip: [0, 54.6, 0], torso: 0, curl: 0, head: 0, feet: sym(0, BONE.sole, 8), toe: [0, 0], hands: HANG, hold: true };

/** 肩、髖、踝成一直線的撐地姿勢 */
function line(shoulderY: number, ankleX: number, toe: number, hands: Pair<V3>, sag = 0): Pose3 {
  const ankle: V3 = [ankleX, ankleHeight(toe), 0];
  const total = LEG - 0.3 + TORSO;
  const a = Math.asin((shoulderY - ankle[1]) / total);
  const hip = add(ankle, [Math.cos(a), Math.sin(a), 0], LEG - 0.3);
  hip[1] -= sag;
  return { hip, torso: 90 - (a * 180) / Math.PI, curl: 0, head: 84 - (a * 180) / Math.PI, feet: sym(ankleX, ankle[1], 6), toe: [toe, toe], hands, hold: false };
}

/** 撐地時抬高（或壓低）髖部，肩膀留在原處 */
function moveHip(p: Pose3, dy: number, curl = 0): Pose3 {
  const neck = add(p.hip, up(p.torso), TORSO);
  const hip: V3 = [p.hip[0], p.hip[1] + dy, p.hip[2]];
  return { ...p, hip, torso: (Math.atan2(neck[0] - hip[0], neck[1] - hip[1]) * 180) / Math.PI, curl: p.curl + curl };
}
const sagging = (label = '腰部塌陷'): Fault => ({ label, fix: '收緊腹部與臀部，身體成一直線', parts: ['abs', 'back'], view: 8, change: (p) => (p.hold ? p : moveHip(p, -8.5, -8)) });
const piking = (): Fault => ({ label: '臀部翹高', fix: '臀部放低，與肩、腳成一直線', parts: ['glute'], view: 8, change: (p) => moveHip(p, 14) });

const PUSH_HANDS = sym(-1, BONE.wrist, 15.5);
const PUSH_TOP = line(35.4, -82, 62, PUSH_HANDS);
const PUSH_LOW = line(13, -82, 62, PUSH_HANDS);

/** 側撐：下方前臂撐地、上方的手指向天空 */
function sidePlank(raise = 0): Pose3 {
  const p = line(30.7, -84, 73, sym(0, 0, 0));
  // 腳併攏側放，腳踝比踮腳時低，整條線重新對齊
  const ankle: V3 = [-84, 6, 0];
  const a = Math.asin((30.7 - ankle[1]) / (LEG - 0.6 + TORSO));
  const hip = add(ankle, [Math.cos(a), Math.sin(a), 0], LEG - 0.6);
  const neck = add(hip, [Math.cos(a), Math.sin(a), 0], TORSO);
  const deg = 90 - (a * 180) / Math.PI;
  return {
    ...p,
    hip: [hip[0], hip[1] + raise, 0],
    torso: deg,
    head: deg,
    roll: 90,
    feet: [[-86, 10.4, 0], [-82.6, 3.2, 0]],
    toe: [deg, deg],
    hands: [[neck[0] - 3, neck[1] + 44, 2], [neck[0] + 3, BONE.wrist, 15]],
    elbows: [[-1, 0, 0], [0, -1, 0]],
    palms: [[1, 0, 0], [0, 0, 1]],
  };
}
const SIDE = sidePlank();
const SIDE_NECK = add(SIDE.hip, up(SIDE.torso), TORSO);
/** 側撐靜態停留：上方的手叉腰 */
const sideHold = (raise = 0): Pose3 => {
  const p = sidePlank(raise);
  return { ...p, hands: [[p.hip[0] + 9, p.hip[1] + 9.5, 2.5], p.hands[1]], elbows: [[0, 1, -0.35], p.elbows![1]] };
};

export const MOVES3: Record<string, Move3> = {
  squat: (() => {
    const top: Pose3 = { ...STAND, feet: sym(0, BONE.sole, 11) };
    const low: Pose3 = { hip: [-18, 26.5, 0], torso: 40, curl: -4, head: 14, feet: top.feet, toe: [0, 0], hands: sym(33, 3, -1), hold: true };
    return {
      duration: 3.4,
      muscles: ['thigh', 'glute'],
      view: 38,
      knee: [1, 0, 0.35],
      elbow: [-0.4, -1, 0.3],
      keys: [key(0, top), key(0.42, low), key(0.56, low), key(0.92, top), key(1, top)],
      cues: [
        { t: 0, text: '臀部往後坐，膝蓋對準腳尖' },
        { t: 0.38, text: '大腿約與地面平行，背打直' },
        { t: 0.57, text: '腳跟出力，站回直立' },
      ],
      still: 0.5,
      faults: [{ label: '膝蓋內夾', fix: '膝蓋往外推，對準腳尖', parts: ['thigh'], view: 72, change: (p, t) => (t > 0.3 && t < 0.7 ? { ...p, knees: [[1, 0, -0.16], [1, 0, 0.16]] } : p) },
        { label: '彎腰駝背', fix: '挺胸，背部打直', parts: ['back'], view: 8, change: (p, t) => (t > 0.3 && t < 0.7 ? { ...p, torso: p.torso + 5, curl: 30, head: 50, hands: sym(29, -10, -1) } : p) },],
    };
  })(),

  pushup: {
    duration: 3,
    muscles: ['chest', 'arm', 'shoulder'],
    view: 32,
    knee: [0, -1, 0],
    elbow: [-1, 0.4, 0.8],
    keys: [key(0, PUSH_TOP), key(0.46, PUSH_LOW), key(0.56, PUSH_LOW), key(0.92, PUSH_TOP), key(1, PUSH_TOP)],
    cues: [
      { t: 0, text: '身體成一直線，慢慢下降' },
      { t: 0.42, text: '胸口接近地面，手肘約 45 度' },
      { t: 0.57, text: '推起時收緊腹部，腰不塌' },
    ],
    still: 0.5,
    faults: [sagging(),
      { label: '手肘張太開', fix: '手肘夾向身體，約 45 度', parts: ['shoulder'], view: 88, change: (p) => ({ ...p, elbows: [[0.15, 0.2, 1], [0.15, 0.2, -1]], hands: sym(3, BONE.wrist, 19) }) },],
  },

  plank: (() => {
    const hands = sym(17, BONE.wrist, 9);
    const base = line(20.6, -84, 62, hands);
    return {
      duration: 4,
      muscles: ['abs', 'shoulder'],
      view: 32,
      knee: [0, -1, 0],
      elbow: [-0.4, -1, 0.1],
      keys: [key(0, base), key(0.5, line(21, -84, 62, hands, -0.5)), key(1, base)],
      cues: [
        { t: 0, text: '手肘在肩膀正下方，腹部收緊' },
        { t: 0.5, text: '頭到腳成一直線，持續呼吸' },
      ],
      still: 0,
      faults: [sagging(), piking()],
    };
  })(),

  jumping_jack: (() => {
    const closed: Pose3 = { ...STAND, feet: sym(0, BONE.sole, 5.5) };
    const air: Pose3 = { ...STAND, hip: [0, 59.5, 0], feet: sym(-1, 11, 14), toe: [38, 38], hands: sym(1, 0, 33) };
    const open: Pose3 = { ...STAND, hip: [0, 50.6, 0], feet: sym(0, BONE.sole, 22), hands: sym(1, 32, 5) };
    return {
      duration: 1.5,
      muscles: ['calf', 'thigh', 'shoulder'],
      view: 78,
      knee: [1, 0, 0.3],
      elbow: [-0.6, 0, 1],
      keys: [key(0, closed), key(0.08, closed), key(0.27, air), key(0.46, open), key(0.56, open), key(0.75, air), key(0.94, closed), key(1, closed)],
      cues: [
        { t: 0, text: '跳起，雙腳張開、雙手上舉' },
        { t: 0.5, text: '跳回併腳，前腳掌輕輕落地' },
      ],
      still: 0.5,
      faults: [{ label: '手只抬一半', fix: '雙手伸直，舉過頭頂', parts: ['shoulder'], view: 78, change: (p) => ({ ...p, hands: both((i) => (p.hands[i][1] > -5 ? [1, -8, side(i) * 31] : p.hands[i])) }) }],
    };
  })(),

  lunge: (() => {
    const waist = sym(1, -27, 1.5);
    const stand: Pose3 = { ...STAND, hip: [-4, 54.6, 0], feet: sym(-4, BONE.sole, 7), hands: waist };
    const step: Pose3 = { ...stand, hip: [10, 50, 0], feet: pair([28, 12, 7], [-2, 7, 7]), toe: [-6, 28] };
    const down: Pose3 = { ...stand, hip: [26, 30.5, 0], torso: 2, feet: pair([52, BONE.sole, 7], [1, 10.8, 7]), toe: [0, 60] };
    return {
      duration: 6,
      muscles: ['thigh', 'glute'],
      view: 32,
      knee: [1, -0.5, 0.05],
      elbow: [-0.5, 0, 1],
      keys: [
        key(0, stand),
        key(0.1, step),
        key(0.22, down),
        key(0.3, down),
        key(0.4, step),
        key(0.5, stand),
        key(0.6, flip(step)),
        key(0.72, flip(down)),
        key(0.8, flip(down)),
        key(0.9, flip(step)),
        key(1, stand),
      ],
      cues: [
        { t: 0, text: '一腳往前跨，上身保持直立' },
        { t: 0.2, text: '兩膝約 90 度，後膝不碰地' },
        { t: 0.31, text: '前腳推回站姿，換邊再做' },
      ],
      still: 0.26,
      faults: [{ label: '膝蓋超過腳尖', fix: '重心放在兩腳中間，前小腿垂直', parts: ['thigh'], view: 8, change: (p) => (p.hip[1] < 40 ? { ...p, hip: [p.hip[0] + 13, p.hip[1] - 1, 0] } : p) },
        { label: '上身前傾', fix: '挺胸，上身保持直立', parts: ['back'], view: 8, change: (p) => (p.hip[1] < 52 ? { ...p, torso: 34, curl: 14, head: 40 } : p) },],
    };
  })(),

  glute_bridge: (() => {
    const S: V3 = [-40, 8, 0];
    const at = (deg: number, extra: number): Pose3 => ({
      hip: add(S, up(deg), -TORSO),
      torso: deg,
      curl: 0,
      head: -88 + extra,
      feet: sym(17, BONE.sole, 8),
      toe: [0, 0],
      hands: sym(-9, BONE.wrist, 18),
      hold: false,
    });
    const rest = at(-90, 0);
    const top = at(-111, 0);
    return {
      duration: 3.4,
      muscles: ['glute', 'thigh'],
      view: 28,
      knee: [0.2, 1, 0.05],
      elbow: [0, -0.2, 1],
      keys: [key(0, rest), key(0.38, top), key(0.58, top), key(0.94, rest), key(1, rest)],
      cues: [
        { t: 0, text: '腳跟出力，把臀部推高' },
        { t: 0.36, text: '肩到膝成一直線，夾緊臀部' },
        { t: 0.59, text: '慢慢放下，不要過度挺腰' },
      ],
      still: 0.48,
      faults: [{ label: '抬得不夠高', fix: '推到肩、髖、膝成一直線', parts: ['glute'], view: 8, change: (p) => (p.torso < -100 ? at(-97, 0) : p) },
        { label: '過度挺腰', fix: '收緊腹部，用臀部出力', parts: ['back'], view: 8, change: (p) => (p.torso < -100 ? { ...at(-126, 0), curl: 22 } : p) },],
    };
  })(),

  mountain_climber: (() => {
    const base: Pose3 = { ...PUSH_TOP, hands: sym(-1, BONE.wrist, 12.5) };
    const tuck: Pose3 = { ...base, feet: pair([-34, 13, 6], [-82, 10.8, 6]), toe: [52, 62] };
    const mid: Pose3 = { ...base, hip: [base.hip[0], base.hip[1] + 1.5, 0], feet: pair([-58, 17, 7], [-58, 15, 7]), toe: [60, 60] };
    return {
      duration: 1.4,
      muscles: ['abs', 'thigh', 'shoulder'],
      view: 32,
      knee: [1, 0, 0.25],
      elbow: [-1, 0.2, 0.5],
      keys: [key(0, tuck), key(0.08, tuck), key(0.29, mid), key(0.5, flip(tuck)), key(0.58, flip(tuck)), key(0.79, mid), key(1, tuck)],
      cues: [
        { t: 0, text: '肩膀在手腕正上方，臀部別翹高' },
        { t: 0.5, text: '膝蓋輪流往胸口提' },
      ],
      still: 0,
      faults: [piking()],
    };
  })(),

  high_knees: (() => {
    const lift: Pose3 = {
      ...STAND,
      hip: [0, 55.6, 0],
      torso: 3,
      feet: pair([19, 31, 6], [-1, 6.5, 6]),
      toe: [22, 14],
      hands: pair([-9, -21, 3], [16, -11, -1]),
    };
    const mid: Pose3 = { ...STAND, hip: [0, 57.5, 0], torso: 4, feet: sym(1, 13, 6), toe: [30, 30], hands: sym(6, -21, 2) };
    return {
      duration: 1.1,
      muscles: ['thigh', 'abs', 'calf'],
      view: 36,
      knee: [1, 0.1, 0.05],
      elbow: [-1, -0.4, 0.3],
      keys: [key(0, lift), key(0.06, lift), key(0.28, mid), key(0.5, flip(lift)), key(0.56, flip(lift)), key(0.78, mid), key(1, lift)],
      cues: [
        { t: 0, text: '膝蓋抬到約腰部高度' },
        { t: 0.5, text: '手腳對側擺動，前腳掌落地' },
      ],
      still: 0,
      faults: [{ label: '膝蓋抬太低', fix: '膝蓋抬到腰部高度', parts: ['thigh'], view: 12, change: (p) => ({ ...p, feet: both((i) => (p.feet[i][1] > 20 ? [2, 17, p.feet[i][2]] : p.feet[i])) }) },
        { label: '身體後仰', fix: '上身直立，微微前傾', parts: ['back'], view: 8, change: (p) => ({ ...p, torso: -15, head: -12 }) },],
    };
  })(),

  burpee: (() => {
    const hands = sym(23, BONE.wrist, 13);
    const crouch: Pose3 = { hip: [-9, 25, 0], torso: 76, curl: 6, head: 62, feet: sym(0, 5.6, 8), toe: [22, 22], hands, hold: false };
    const hop: Pose3 = { ...crouch, hip: [-13, 35, 0], torso: 90, curl: 0, head: 80, feet: sym(-29, 17, 8), toe: [58, 58] };
    const plank = line(35.6, -58, 62, hands);
    const load: Pose3 = { ...STAND, hip: [-8, 40, 0], torso: 26, head: 8, hands: sym(-9, -29, 4) };
    const jump: Pose3 = { ...STAND, hip: [0, 67, 0], feet: sym(-1, 17, 8), toe: [58, 58], hands: sym(3, 33, 2) };
    const land: Pose3 = { ...STAND, hip: [-4, 47, 0], torso: 14, head: 4, hands: sym(20, -14, 3) };
    return {
      duration: 5,
      muscles: ['thigh', 'chest', 'abs'],
      view: 34,
      knee: [1, 0.05, 0.25],
      elbow: [-1, 0, 0.5],
      keys: [
        key(0, STAND),
        key(0.14, crouch),
        key(0.2, crouch),
        key(0.27, hop),
        key(0.34, plank),
        key(0.44, plank),
        key(0.51, hop),
        key(0.58, crouch),
        key(0.68, load),
        key(0.77, jump),
        key(0.86, land),
        key(0.95, STAND),
        key(1, STAND),
      ],
      cues: [
        { t: 0, text: '蹲下，雙手撐地' },
        { t: 0.2, text: '雙腳後跳，身體成一直線' },
        { t: 0.45, text: '收腳回到蹲姿' },
        { t: 0.62, text: '向上跳起，膝蓋微彎落地' },
      ],
      still: 0.4,
      faults: [sagging('撐地時塌腰')],
    };
  })(),

  superman: (() => {
    const down: Pose3 = { hip: [0, 8, 0], torso: 90, curl: 0, head: 90, feet: sym(-50, 5, 6.5), toe: [172, 172], hands: sym(33, -5, 1), hold: true };
    const top: Pose3 = { ...down, torso: 88, curl: -24, head: 72, feet: sym(-50, 17.4, 6.5), hands: sym(31, 12, 2) };
    return {
      duration: 3.8,
      muscles: ['back', 'glute'],
      view: 28,
      knee: [0, -1, 0],
      elbow: [0, -0.4, 1],
      keys: [key(0, down), key(0.34, top), key(0.6, top), key(0.94, down), key(1, down)],
      cues: [
        { t: 0, text: '同時抬起雙手與雙腳' },
        { t: 0.32, text: '停 1 秒，頸部自然不仰頭' },
        { t: 0.61, text: '慢慢放下' },
      ],
      still: 0.45,
      faults: [{ label: '仰頭過度', fix: '看著地面，頸部放鬆', parts: ['neck'], view: 8, change: (p) => (p.curl < -10 ? { ...p, head: 22 } : p) }],
    };
  })(),

  // 以下參考核心間歇訓練常見的動作
  side_plank: {
    duration: 4,
    muscles: ['abs', 'shoulder', 'glute'],
    view: 34,
    knee: [0, 0, 1],
    elbow: [0, -1, 0],
    keys: [key(0, sideHold()), key(0.5, sideHold(0.7)), key(1, sideHold())],
    cues: [
      { t: 0, text: '手肘在肩膀正下方，另一手叉腰' },
      { t: 0.5, text: '臀部抬高，頭到腳成一直線' },
    ],
    still: 0,
    faults: [{ label: '臀部下沉', fix: '側腹出力，把臀部推高', parts: ['abs', 'glute'], view: 14, change: (p) => ({ ...moveHip(p, -10), hands: [add(p.hands[0], [0, -7.5, 0]), p.hands[1]] }) }],
  },

  side_plank_twist: (() => {
    const under: Pose3 = { ...SIDE, hip: [SIDE.hip[0], SIDE.hip[1] + 1, 3], roll: 66, twist: -34, hands: [[SIDE_NECK[0] - 6, 13, -10], SIDE.hands[1]], elbows: [[-0.3, 0.2, 1], [0, -1, -0.2]] };
    // 手臂先往身前畫弧，再穿到身體下方
    const open: Pose3 = { ...SIDE, roll: 80, twist: -14, hands: [[SIDE_NECK[0], SIDE_NECK[1] + 12, 32], SIDE.hands[1]], elbows: [[-0.8, 0.4, 0.4], [0, -1, -0.1]] };
    return {
      duration: 4,
      muscles: ['abs', 'shoulder'],
      view: 34,
      knee: [0, 0, 1],
      elbow: [0, -1, 0],
      keys: [key(0, SIDE), key(0.06, SIDE), key(0.24, open), key(0.44, under), key(0.55, under), key(0.75, open), key(0.93, SIDE), key(1, SIDE)],
      cues: [
        { t: 0, text: '上方的手往身體下方穿過去' },
        { t: 0.42, text: '用側腹轉身，臀部不要掉' },
        { t: 0.58, text: '轉回來，手指向天空' },
      ],
      still: 0,
      faults: [{ label: '臀部下沉', fix: '轉身時臀部保持在同一高度', parts: ['abs', 'glute'], view: 14, change: (p) => moveHip(p, -10) }],
    };
  })(),

  plank_pike: (() => {
    const hands = sym(17, BONE.wrist, 9);
    const flat = line(20.6, -84, 62, hands);
    const high: Pose3 = { ...flat, hip: [-39.4, 34.6, 0], torso: 115, head: 122 };
    return {
      duration: 2.8,
      muscles: ['abs', 'shoulder'],
      view: 26,
      knee: [0, -1, 0],
      elbow: [-0.1, -1, 0.1],
      keys: [key(0, flat), key(0.08, flat), key(0.42, high), key(0.52, high), key(0.92, flat), key(1, flat)],
      cues: [
        { t: 0, text: '腹部出力，把臀部往上推' },
        { t: 0.4, text: '到頂時腿伸直，腳跟往後推' },
        { t: 0.54, text: '慢慢降回一直線，腰不塌' },
      ],
      still: 0.47,
      faults: [{ ...sagging('放下時塌腰'), change: (p) => (p.hip[1] < 30 ? moveHip(p, -7.5, -8) : p) }],
    };
  })(),

  plank_updown: (() => {
    const [lo, hi]: [V3, V3] = [[17, BONE.wrist, 9], [1, BONE.wrist, 13]];
    const lift: V3 = [11, 9, 12];
    const at = (y: number, a: V3, b: V3) => line(y, -83, 62, pair(a, b));
    const low = at(20.6, lo, lo);
    const top = at(35.4, hi, hi);
    // 一次上下；第二次換另一手先撐
    const rep: [number, Pose3][] = [
      [0.03, low],
      [0.07, at(24, lift, lo)],
      [0.11, at(27.5, hi, lo)],
      [0.155, at(31, hi, lift)],
      [0.205, top],
      [0.265, top],
      [0.31, at(31, lift, hi)],
      [0.35, at(27.5, lo, hi)],
      [0.395, at(24, lo, lift)],
      [0.45, low],
    ];
    return {
      duration: 6.4,
      muscles: ['arm', 'abs', 'shoulder'],
      view: 32,
      knee: [0, -1, 0],
      elbow: [-0.6, -0.7, 0.35],
      keys: [key(0, low), ...rep.map(([t, p]) => key(t, p)), ...rep.map(([t, p]) => key(t + 0.5, flip(p))), key(1, low)],
      cues: [
        { t: 0, text: '一手一手撐起來，臀部不晃' },
        { t: 0.2, text: '手臂伸直，再一手一手放回前臂' },
        { t: 0.5, text: '換另一手先撐' },
      ],
      still: 0.235,
      faults: [sagging()],
    };
  })(),

  plank_foot_touch: (() => {
    const hands = sym(-1, BONE.wrist, 13);
    const start = line(35.4, -82, 62, hands);
    // 一手離地、對側腳從身體下方穿到前面，胸口向側上方打開，手碰腳
    const pass: Pose3 = {
      ...start,
      hip: [-41, 36, 0],
      torso: 84,
      head: 88,
      roll: 26,
      twist: 14,
      feet: [[-82, 10.8, 7], [-46, 9, 4]],
      toe: [62, 40],
      hands: [[2, 24, 26], hands[1]],
      elbows: [[-0.4, 0, 1], [-0.4, 0, -1]],
      knees: [[0, -1, 0], [1, 0, -0.4]],
    };
    const touch: Pose3 = {
      ...pass,
      hip: [-40, 37, 0],
      torso: 78,
      head: 84,
      roll: 48,
      twist: 24,
      feet: [[-82, 10.8, 7], [-21, 29, 25]],
      toe: [62, 10],
      hands: [[-18, 33, 24], hands[1]],
      knees: [[0, -1, 0], [1, 0.6, -0.4]],
    };
    const half: [number, Pose3][] = [[0.04, start], [0.13, pass], [0.21, touch], [0.28, touch], [0.36, pass], [0.46, start]];
    return {
      duration: 6,
      muscles: ['abs', 'shoulder'],
      view: 32,
      knee: [0.2, -1, 0],
      elbow: [-1, 0.2, 0.6],
      keys: [key(0, start), ...half.map(([t, p]) => key(t, p)), ...half.map(([t, p]) => key(t + 0.5, flip(p))), key(1, start)],
      cues: [
        { t: 0, text: '伏地姿勢，一腳從身下穿到前面' },
        { t: 0.13, text: '胸口打開，用對側手碰腳' },
        { t: 0.3, text: '回到伏地姿勢，換邊再做' },
      ],
      still: 0.24,
      faults: [{ ...sagging('回位時塌腰'), change: (p) => (p.roll ? p : moveHip(p, -8.5, -8)) }],
    };
  })(),

  plank_knee_elbow: (() => {
    const hands = sym(-1, BONE.wrist, 13);
    const back: V3 = [1, -0.4, -0.1];
    const start: Pose3 = { ...line(35.4, -82, 62, hands), knees: [[1, -0.4, 0.1], back] };
    // 腳先離地，膝蓋從身下收到胸口，再靠近對側手肘
    const lift: Pose3 = { ...start, roll: -6, feet: [[-62, 24, 0], start.feet[1]], toe: [70, 62], knees: [[1, -0.2, -0.15], back] };
    const drive: Pose3 = { ...start, roll: -12, feet: [[-42, 18, -9], start.feet[1]], toe: [66, 62], knees: [[1, 0, -0.4], back] };
    const half: [number, Pose3][] = [[0.12, lift], [0.22, drive], [0.28, drive], [0.38, lift]];
    return {
      duration: 2.8,
      muscles: ['abs', 'thigh', 'shoulder'],
      view: 32,
      knee: [0.3, -1, 0.2],
      elbow: [-1, 0.2, 0.5],
      keys: [key(0, start), ...half.map(([t, p]) => key(t, p)), key(0.5, start), ...half.map(([t, p]) => key(t + 0.5, flip(p))), key(1, start)],
      cues: [
        { t: 0, text: '膝蓋從身下收向胸口，靠近對側手肘' },
        { t: 0.28, text: '腳放回去，馬上換邊' },
      ],
      still: 0.25,
      faults: [piking()],
    };
  })(),
};
