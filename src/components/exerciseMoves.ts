// 淬體功法動作示範：以關鍵姿勢（關鍵影格）描述每個動作，四肢用兩節反向運動學（IK）解出肘、膝位置，
// 所以補間時手腳長度固定、腳掌能穩穩踩在地上。全部原創、離線可用，不依賴外部影片。
//
// 座標：viewBox 0 -10 200 150，地面 y = 130；側面動作一律面向右（+x）。
// 角度：0 = 朝下、90 = 朝前（+x）、180 = 朝上、-90 = 朝後。

export type Vec = [number, number];

export const GROUND_Y = 130;
export const LEN = {
  torso: 36, // 髖 → 肩
  neck: 11, // 肩 → 頭中心
  head: 8, // 頭半徑
  thigh: 26,
  shin: 26,
  upperArm: 20,
  forearm: 19,
};

export interface Pose {
  hip: Vec;
  /** 軀幹方向（髖 → 肩） */
  torso: number;
  /** 頭的方向（肩 → 頭），預設跟軀幹相同 */
  head?: number;
  /** 腳掌位置 [近側, 遠側] */
  feet: [Vec, Vec];
  /** 手掌位置 [近側, 遠側] */
  hands: [Vec, Vec];
}

export interface Keyframe {
  /** 0–1，在一次循環中的時間點 */
  t: number;
  pose: Pose;
}

export interface Move {
  /** 一次循環的秒數 */
  duration: number;
  /** 正面視角（開合跳）：左右肢同亮度 */
  front?: boolean;
  /** 膝、肘往哪個方向彎（IK 兩個解中，取較靠近這個方向的那個）：[近, 遠] */
  kneeBend?: [Vec, Vec];
  elbowBend?: [Vec, Vec];
  /** 靜止時（減少動態效果）顯示哪一格 */
  still: number;
  keys: Keyframe[];
}

export interface Skeleton {
  head: Vec;
  neck: Vec;
  hip: Vec;
  knees: [Vec, Vec];
  feet: [Vec, Vec];
  elbows: [Vec, Vec];
  hands: [Vec, Vec];
}

const rad = (deg: number) => (deg * Math.PI) / 180;
export const dir = (deg: number): Vec => [Math.sin(rad(deg)), Math.cos(rad(deg))];
const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpV = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** 兩節 IK：從 root 到 target，回傳 [中間關節, 末端]；搆不到時手腳伸直指向目標 */
export function solveLimb(root: Vec, target: Vec, l1: number, l2: number, bend: Vec): [Vec, Vec] {
  const dx = target[0] - root[0];
  const dy = target[1] - root[1];
  const raw = Math.hypot(dx, dy) || 0.0001;
  const d = Math.min(Math.max(raw, Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.001);
  const u: Vec = [dx / raw, dy / raw];
  const p: Vec = [-u[1], u[0]];
  const cosA = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const a = Math.acos(cosA);
  const side = p[0] * bend[0] + p[1] * bend[1] >= 0 ? 1 : -1;
  const mid: Vec = [
    root[0] + u[0] * l1 * Math.cos(a) + p[0] * l1 * Math.sin(a) * side,
    root[1] + u[1] * l1 * Math.cos(a) + p[1] * l1 * Math.sin(a) * side,
  ];
  return [mid, add(root, u, d)];
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  return {
    hip: lerpV(a.hip, b.hip, t),
    torso: lerp(a.torso, b.torso, t),
    head: lerp(a.head ?? a.torso, b.head ?? b.torso, t),
    feet: [lerpV(a.feet[0], b.feet[0], t), lerpV(a.feet[1], b.feet[1], t)],
    hands: [lerpV(a.hands[0], b.hands[0], t), lerpV(a.hands[1], b.hands[1], t)],
  };
}

/** 取得循環中某一刻（0–1）的姿勢，關鍵影格之間用緩入緩出補間 */
export function poseAt(move: Move, phase: number): Pose {
  const keys = move.keys;
  const t = ((phase % 1) + 1) % 1;
  for (let i = 0; i < keys.length - 1; i += 1) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= a.t && t <= b.t) {
      const span = b.t - a.t;
      return lerpPose(a.pose, b.pose, span <= 0 ? 0 : ease((t - a.t) / span));
    }
  }
  return keys[keys.length - 1].pose;
}

const KNEE_FWD: Vec = [1, 0];
const ELBOW_BACK: Vec = [-1, 0.3];

export function skeleton(move: Move, pose: Pose): Skeleton {
  const kneeBend = move.kneeBend ?? [KNEE_FWD, KNEE_FWD];
  const elbowBend = move.elbowBend ?? [ELBOW_BACK, ELBOW_BACK];
  const neck = add(pose.hip, dir(pose.torso), LEN.torso);
  const head = add(neck, dir(pose.head ?? pose.torso), LEN.neck);
  const leg = (i: 0 | 1) => solveLimb(pose.hip, pose.feet[i], LEN.thigh, LEN.shin, kneeBend[i]);
  const arm = (i: 0 | 1) => solveLimb(neck, pose.hands[i], LEN.upperArm, LEN.forearm, elbowBend[i]);
  const [k0, f0] = leg(0);
  const [k1, f1] = leg(1);
  const [e0, h0] = arm(0);
  const [e1, h1] = arm(1);
  return { head, neck, hip: pose.hip, knees: [k0, k1], feet: [f0, f1], elbows: [e0, e1], hands: [h0, h1] };
}

// ───── 常用姿勢 ─────
const STAND: Pose = {
  hip: [96, 79],
  torso: 180,
  feet: [
    [100, 130],
    [96, 130],
  ],
  hands: [
    [99, 82],
    [95, 82],
  ],
};

/** 身體從肩到腳成一直線（棒式、伏地挺身）：由肩與腳尖位置推出髖與軀幹角度；腳的目標略超出腿長，讓腿保持打直 */
function bodyLine(shoulder: Vec, foot: Vec): Pick<Pose, 'hip' | 'torso' | 'feet'> {
  const len = Math.hypot(shoulder[0] - foot[0], shoulder[1] - foot[1]);
  const u: Vec = [(shoulder[0] - foot[0]) / len, (shoulder[1] - foot[1]) / len];
  const hip = add(shoulder, u, -LEN.torso);
  return {
    hip,
    torso: (Math.atan2(u[0], u[1]) * 180) / Math.PI,
    feet: [add(foot, u, -2), add(foot, u, -3)],
  };
}

/** 手撐地的高棒式（伏地挺身頂端） */
function highPlank(handX: number): Pose {
  return {
    ...bodyLine([handX, 92], [handX - 80, 128]),
    hands: [
      [handX + 1, GROUND_Y],
      [handX - 1, GROUND_Y],
    ],
  };
}

const PLANK_TOP = highPlank(140);
const PUSHUP_LOW: Pose = {
  ...bodyLine([146, 116], [60, 128]),
  hands: PLANK_TOP.hands,
};

const SQUAT_LOW: Pose = {
  hip: [80, 104],
  torso: 145,
  feet: STAND.feet,
  hands: [
    [134, 74],
    [131, 76],
  ],
};

const kf = (t: number, pose: Pose): Keyframe => ({ t, pose });
const with_ = (p: Pose, patch: Partial<Pose>): Pose => ({ ...p, ...patch });

export const MOVES: Record<string, Move> = {
  squat: {
    duration: 2.6,
    still: 1,
    keys: [
      kf(0, with_(STAND, { hands: [[118, 72], [115, 74]] })),
      kf(0.42, SQUAT_LOW),
      kf(0.58, SQUAT_LOW),
      kf(1, with_(STAND, { hands: [[118, 72], [115, 74]] })),
    ],
  },

  pushup: {
    duration: 2.4,
    still: 1,
    keys: [kf(0, PLANK_TOP), kf(0.45, PUSHUP_LOW), kf(0.55, PUSHUP_LOW), kf(1, PLANK_TOP)],
  },

  plank: (() => {
    const base: Pose = {
      ...bodyLine([138, 108], [52, 128]),
      hands: [
        [157, GROUND_Y - 1],
        [155, GROUND_Y - 1],
      ],
    };
    // 靜態撐住，只做細微的呼吸起伏
    const breathe: Pose = { ...bodyLine([138, 107], [52, 128]), hands: base.hands };
    return { duration: 3.2, still: 0, keys: [kf(0, base), kf(0.5, breathe), kf(1, base)] } satisfies Move;
  })(),

  jumping_jack: (() => {
    const closed: Pose = {
      hip: [100, 79],
      torso: 180,
      feet: [
        [95, 130],
        [105, 130],
      ],
      hands: [
        [89, 82],
        [111, 82],
      ],
    };
    const open: Pose = {
      hip: [100, 73],
      torso: 180,
      feet: [
        [80, 122],
        [120, 122],
      ],
      hands: [
        [80, 2],
        [120, 2],
      ],
    };
    return {
      duration: 1.1,
      front: true,
      kneeBend: [
        [-1, 0],
        [1, 0],
      ],
      elbowBend: [
        [-1, 0],
        [1, 0],
      ],
      still: 1,
      keys: [kf(0, closed), kf(0.5, open), kf(1, closed)],
    } satisfies Move;
  })(),

  lunge: (() => {
    const stand = with_(STAND, {
      hip: [100, 79],
      hands: [
        [104, 80],
        [100, 80],
      ],
    });
    const down = (front: 0 | 1): Pose => {
      const fwd: Vec = [126, GROUND_Y];
      const back: Vec = [70, 128];
      return {
        hip: [100, 102],
        torso: 180,
        feet: front === 0 ? [fwd, back] : [back, fwd],
        hands: [
          [104, 103],
          [100, 103],
        ],
      };
    };
    return {
      duration: 4,
      still: 1,
      keys: [kf(0, stand), kf(0.2, down(0)), kf(0.3, down(0)), kf(0.5, stand), kf(0.7, down(1)), kf(0.8, down(1)), kf(1, stand)],
    } satisfies Move;
  })(),

  glute_bridge: (() => {
    const shoulder: Vec = [62, 121];
    const rest: Pose = {
      hip: [98, 121],
      torso: -90,
      head: -90,
      feet: [
        [128, GROUND_Y],
        [126, GROUND_Y],
      ],
      hands: [
        [98, 128],
        [96, 128],
      ],
    };
    const hipUp: Vec = [shoulder[0] + Math.sqrt(LEN.torso ** 2 - 21 ** 2), 100];
    const torsoUp = (Math.atan2(shoulder[0] - hipUp[0], shoulder[1] - hipUp[1]) * 180) / Math.PI;
    const up: Pose = { ...rest, hip: hipUp, torso: torsoUp, head: -90 };
    return {
      duration: 2.6,
      kneeBend: [
        [0, -1],
        [0, -1],
      ],
      elbowBend: [
        [0, -1],
        [0, -1],
      ],
      still: 1,
      keys: [kf(0, rest), kf(0.4, up), kf(0.6, up), kf(1, rest)],
    } satisfies Move;
  })(),

  mountain_climber: (() => {
    const base = highPlank(140);
    const tuck: Vec = [112, 121];
    const a: Pose = { ...base, feet: [tuck, base.feet[1]] };
    const b: Pose = { ...base, hip: [base.hip[0], base.hip[1] - 1.5], feet: [base.feet[0], [tuck[0] - 2, tuck[1]]] };
    return {
      duration: 0.9,
      // 膝蓋往前上方收向胸口，換腳途中不會擦到地面
      kneeBend: [
        [0.3, -1],
        [0.3, -1],
      ],
      still: 0,
      keys: [kf(0, a), kf(0.5, b), kf(1, a)],
    } satisfies Move;
  })(),

  high_knees: (() => {
    const pose = (up: 0 | 1): Pose => {
      const knee: Vec = [122, 103];
      const ground: Vec = [99, GROUND_Y];
      const armFwd: Vec = [116, 60];
      const armBack: Vec = [84, 72];
      return {
        hip: [99, 77],
        torso: 182,
        feet: up === 0 ? [knee, ground] : [ground, knee],
        // 對側手在前
        hands: up === 0 ? [armBack, armFwd] : [armFwd, armBack],
      };
    };
    return { duration: 0.8, still: 0, keys: [kf(0, pose(0)), kf(0.5, pose(1)), kf(1, pose(0))] } satisfies Move;
  })(),

  burpee: (() => {
    const squat: Pose = {
      hip: [86, 108],
      torso: 120,
      feet: STAND.feet,
      hands: [
        [123, GROUND_Y],
        [121, GROUND_Y],
      ],
    };
    const plank = highPlank(122);
    const jump: Pose = {
      hip: [96, 70],
      torso: 180,
      feet: [
        [100, 118],
        [96, 118],
      ],
      hands: [
        [101, -6],
        [97, -6],
      ],
    };
    return {
      duration: 3.4,
      // 雙腳跳到後方時膝蓋朝上，不會擦過地面
      kneeBend: [
        [0.5, -1],
        [0.5, -1],
      ],
      still: 2,
      keys: [
        kf(0, STAND),
        kf(0.14, squat),
        kf(0.3, plank),
        kf(0.42, plank),
        kf(0.56, squat),
        kf(0.7, jump),
        // 落地時雙手經由身前放下，不會穿過頭部
        kf(0.84, with_(STAND, { hands: [[118, 72], [115, 74]] })),
        kf(1, STAND),
      ],
    } satisfies Move;
  })(),

  superman: (() => {
    const down: Pose = {
      hip: [95, 122],
      torso: 90,
      feet: [
        [41, 126],
        [40, 126],
      ],
      hands: [
        [170, 124],
        [168, 124],
      ],
    };
    const up: Pose = {
      hip: [95, 122],
      torso: 100,
      head: 104,
      feet: [
        [43, 110],
        [42, 110],
      ],
      hands: [
        [166, 104],
        [164, 104],
      ],
    };
    return { duration: 2.6, still: 1, keys: [kf(0, down), kf(0.35, up), kf(0.65, up), kf(1, down)] } satisfies Move;
  })(),
};
