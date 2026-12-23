// 徒手運動菜單（需求書 3.4）
import { type DayKey } from './dates.ts';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  beginner: '初階',
  intermediate: '中階',
  advanced: '高階',
};

export interface ExerciseDef {
  id: string;
  name: string;
  /** 'reps' = 次數；'seconds' = 秒數 */
  kind: 'reps' | 'seconds';
  amount: Record<Difficulty, number>;
  /** 每邊各做一次（例如弓箭步） */
  perSide?: boolean;
  how: string;
  caution: string;
}

export const EXERCISES: ExerciseDef[] = [
  {
    id: 'squat',
    name: '深蹲',
    kind: 'reps',
    amount: { beginner: 10, intermediate: 20, advanced: 30 },
    how: '雙腳與肩同寬，臀部往後坐到大腿約與地面平行，再站起。',
    caution: '膝蓋與腳尖同方向，背部打直。',
  },
  {
    id: 'pushup',
    name: '伏地挺身',
    kind: 'reps',
    amount: { beginner: 8, intermediate: 10, advanced: 20 },
    how: '雙手略寬於肩，身體成一直線下降到胸口接近地面再推起。初階可用跪姿。',
    caution: '腰不要塌陷，手肘約 45 度向後。',
  },
  {
    id: 'plank',
    name: '棒式',
    kind: 'seconds',
    amount: { beginner: 20, intermediate: 40, advanced: 60 },
    how: '前臂撐地，身體從頭到腳成一直線，收緊腹部。',
    caution: '臀部不要翹高或下沉，記得正常呼吸。',
  },
  {
    id: 'jumping_jack',
    name: '開合跳',
    kind: 'reps',
    amount: { beginner: 20, intermediate: 30, advanced: 40 },
    how: '跳起時雙腳張開、雙手上舉，再跳回併腳。',
    caution: '用前腳掌輕落地；膝蓋不適可改成不跳的側步。',
  },
  {
    id: 'lunge',
    name: '弓箭步',
    kind: 'reps',
    perSide: true,
    amount: { beginner: 6, intermediate: 10, advanced: 15 },
    how: '一腳向前跨出，兩膝約彎成 90 度後回到站姿，左右交替。',
    caution: '前膝不要超過腳尖太多，上身保持直立。',
  },
  {
    id: 'glute_bridge',
    name: '臀橋',
    kind: 'reps',
    amount: { beginner: 12, intermediate: 20, advanced: 30 },
    how: '仰躺屈膝，腳跟出力把臀部抬高到肩膀至膝蓋成直線。',
    caution: '用臀部出力，不要過度挺腰。',
  },
  {
    id: 'mountain_climber',
    name: '登山者',
    kind: 'seconds',
    amount: { beginner: 20, intermediate: 30, advanced: 45 },
    how: '伏地挺身預備姿勢，左右膝蓋輪流往胸口快速提起。',
    caution: '肩膀在手腕正上方，臀部不要翹高。',
  },
  {
    id: 'high_knees',
    name: '原地高抬腿',
    kind: 'seconds',
    amount: { beginner: 20, intermediate: 30, advanced: 45 },
    how: '原地跑步，膝蓋抬到約腰部高度。',
    caution: '樓下有鄰居可改成原地快走抬腿。',
  },
  {
    id: 'burpee',
    name: '波比跳',
    kind: 'reps',
    amount: { beginner: 4, intermediate: 8, advanced: 10 },
    how: '蹲下雙手撐地 → 雙腳後跳成伏地挺身姿勢 → 收腳 → 向上跳起。',
    caution: '強度高，喘不過氣就放慢或改成不跳。',
  },
  {
    id: 'superman',
    name: '超人式',
    kind: 'reps',
    amount: { beginner: 10, intermediate: 15, advanced: 20 },
    how: '趴在地上，同時抬起雙手與雙腳，停 1 秒再放下。',
    caution: '動作放慢，頸部保持自然不要仰頭。',
  },
  {
    id: 'side_plank',
    name: '側撐體',
    kind: 'seconds',
    perSide: true,
    amount: { beginner: 20, intermediate: 30, advanced: 45 },
    how: '側躺，一手前臂撐地、另一手叉腰，把臀部抬高，身體從頭到腳成一直線。',
    caution: '手肘在肩膀正下方；撐不住可以改成膝蓋著地。',
  },
  {
    id: 'side_plank_twist',
    name: '側撐體轉身',
    kind: 'seconds',
    perSide: true,
    amount: { beginner: 20, intermediate: 30, advanced: 45 },
    how: '側撐體姿勢，上方的手往身體下方穿過去，再轉回來指向天空。',
    caution: '用側腹帶動轉身，臀部不要往下掉。',
  },
  {
    id: 'plank_pike',
    name: '撐體升降',
    kind: 'seconds',
    amount: { beginner: 20, intermediate: 30, advanced: 45 },
    how: '前臂撐地的棒式，腹部出力把臀部往上推、腳跟往後推，再降回一直線。',
    caution: '放下時腰不要塌，速度放慢。',
  },
  {
    id: 'plank_updown',
    name: '撐體伏地上下',
    kind: 'seconds',
    amount: { beginner: 20, intermediate: 30, advanced: 45 },
    how: '從前臂棒式一手一手撐成伏地挺身姿勢，再一手一手放回前臂，每次換另一手先撐。',
    caution: '臀部盡量不要左右晃；手腕不適就改做棒式。',
  },
  {
    id: 'plank_foot_touch',
    name: '伏地轉身手碰腳',
    kind: 'seconds',
    amount: { beginner: 20, intermediate: 30, advanced: 45 },
    how: '伏地挺身姿勢，一腳從身體下方穿到前面，胸口往側上方打開，用對側的手碰腳，左右輪流。',
    caution: '碰不到腳就碰膝蓋或小腿，動作穩定比較重要。',
  },
  {
    id: 'plank_knee_elbow',
    name: '伏地膝碰胸碰肘',
    kind: 'seconds',
    amount: { beginner: 20, intermediate: 30, advanced: 45 },
    how: '伏地挺身姿勢，膝蓋從身下收向胸口、靠近對側手肘，左右快速輪流。',
    caution: '臀部不要翹高，肩膀保持在手腕上方。',
  },
];

/** 簡單、可重現的雜湊：同一天、同難度一定拿到同一份菜單 */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface MenuItem {
  exercise: ExerciseDef;
  amount: number;
}

/** 產生當日菜單：4 個不重複動作，至少包含 1 個下肢、1 個上肢或核心動作 */
export function dailyMenu(day: DayKey, difficulty: Difficulty, size = 4): MenuItem[] {
  const rand = mulberry32(hash(`${day}:${difficulty}`));
  const pool = [...EXERCISES];
  // Fisher–Yates 洗牌
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const lower = ['squat', 'lunge', 'glute_bridge'];
  const upperCore = ['pushup', 'plank', 'superman', 'mountain_climber', 'side_plank', 'plank_pike', 'plank_updown', 'plank_foot_touch', 'plank_knee_elbow'];
  const picked: ExerciseDef[] = [];
  const take = (ids: string[]) => {
    const e = pool.find((x) => ids.includes(x.id) && !picked.includes(x));
    if (e) picked.push(e);
  };
  take(lower);
  take(upperCore);
  for (const e of pool) {
    if (picked.length >= size) break;
    if (!picked.includes(e)) picked.push(e);
  }
  // 依原始清單順序排列，讓暖身型動作不會總在最後
  picked.sort((a, b) => EXERCISES.indexOf(a) - EXERCISES.indexOf(b));
  return picked.map((exercise) => ({ exercise, amount: exercise.amount[difficulty] }));
}

// ───── 循序累進 ─────
// 從目標次數的四成開始，每練 3 次升一層；次數到頂之後才增加組數，新的一組再從六、七成慢慢加。

export type Course = 'daily' | 'core';
export const COURSE_LABEL: Record<Course, string> = { daily: '每日淬體', core: '核心淬煉' };

export const SESSIONS_PER_LEVEL = 3;
const LADDER: { rounds: number; ratio: number }[] = [
  ...[0.4, 0.5, 0.6, 0.75, 0.9, 1].map((ratio) => ({ rounds: 1, ratio })),
  ...[0.6, 0.7, 0.8, 0.9, 1].map((ratio) => ({ rounds: 2, ratio })),
  ...[0.7, 0.8, 0.9, 1].map((ratio) => ({ rounds: 3, ratio })),
];
export const MAX_LEVEL = LADDER.length;
export const MAX_TRAINING_POINTS = (MAX_LEVEL - 1) * SESSIONS_PER_LEVEL;

const clampPoints = (p: number) => Math.min(MAX_TRAINING_POINTS, Math.max(0, Math.round(p)));

/** 做完一次後的感覺會調整進度：太輕鬆直接升一層、太吃力退一步 */
export type Effort = 'easy' | 'right' | 'hard';
const EFFORT_POINTS: Record<Effort, number> = { easy: SESSIONS_PER_LEVEL - 1, right: 0, hard: -SESSIONS_PER_LEVEL };
export const addTrainingPoints = (points: number, delta: number) => clampPoints(points + delta);
export const rateEffort = (points: number, effort: Effort) => clampPoints(points + EFFORT_POINTS[effort]);

/** 停練太久先退回較輕的份量：10 天退一層，之後每多 10 天再退一層 */
export function restedPoints(points: number, daysSinceLast: number | null): number {
  if (daysSinceLast === null || daysSinceLast < 10) return clampPoints(points);
  return clampPoints(points - Math.floor(daysSinceLast / 10) * SESSIONS_PER_LEVEL);
}

export interface TrainingStep extends MenuItem {
  round: number;
  /** 需要分邊計時的動作：哪一手撐地 */
  side?: 'left' | 'right';
}

export interface TrainingPlan {
  course: Course;
  /** 第幾層（從 1 起） */
  level: number;
  /** 再練幾次升層；已到最高層為 0 */
  toNext: number;
  rounds: number;
  /** 每個動作之間休息的秒數 */
  rest: number;
  /** 換下一組之前休息的秒數 */
  roundRest: number;
  /** 單一組的內容 */
  menu: TrainingStep[];
  /** 整個流程：menu 重複 rounds 次 */
  steps: TrainingStep[];
}

/** 核心淬煉的順序：十段撐體，左右各做 */
const CORE_ORDER: [string, ('left' | 'right')?][] = [
  ['plank'],
  ['side_plank_twist', 'left'],
  ['side_plank_twist', 'right'],
  ['side_plank', 'left'],
  ['side_plank', 'right'],
  ['plank_pike'],
  ['plank_updown'],
  ['plank_foot_touch'],
  ['plank_knee_elbow'],
  ['plank'],
];
const CORE_SECONDS: Record<Difficulty, number> = { beginner: 20, intermediate: 30, advanced: 40 };

function scaled(kind: ExerciseDef['kind'], target: number, ratio: number): number {
  if (kind === 'seconds') return Math.min(target, Math.max(10, Math.round((target * ratio) / 5) * 5));
  return Math.min(target, Math.max(2, Math.round(target * ratio)));
}

export function trainingPlan(day: DayKey, difficulty: Difficulty, points: number, course: Course = 'daily'): TrainingPlan {
  const p = clampPoints(points);
  const index = Math.floor(p / SESSIONS_PER_LEVEL);
  const { rounds, ratio } = LADDER[index];
  let menu: TrainingStep[];
  if (course === 'core') {
    const amount = scaled('seconds', CORE_SECONDS[difficulty], ratio);
    menu = CORE_ORDER.map(([id, side]) => ({ exercise: EXERCISES.find((e) => e.id === id)!, amount, round: 1, ...(side ? { side } : {}) }));
  } else {
    menu = dailyMenu(day, difficulty).flatMap((m): TrainingStep[] => {
      const step = { exercise: m.exercise, amount: scaled(m.exercise.kind, m.amount, ratio), round: 1 };
      return m.exercise.kind === 'seconds' && m.exercise.perSide ? [{ ...step, side: 'left' }, { ...step, side: 'right' }] : [step];
    });
  }
  return {
    course,
    level: index + 1,
    toNext: index + 1 >= MAX_LEVEL ? 0 : SESSIONS_PER_LEVEL - (p % SESSIONS_PER_LEVEL),
    rounds,
    rest: course === 'core' ? (index < 3 ? 20 : index < 6 ? 15 : 10) : 30,
    roundRest: course === 'core' ? 60 : 30,
    menu,
    steps: Array.from({ length: rounds }, (_, r) => menu.map((m) => ({ ...m, round: r + 1 }))).flat(),
  };
}

/** 開始第 index 個動作之前要休息幾秒 */
export function restBefore(plan: TrainingPlan, index: number): number {
  if (index <= 0 || index >= plan.steps.length) return 0;
  return plan.steps[index].round !== plan.steps[index - 1].round ? plan.roundRest : plan.rest;
}

export function planMinutes(plan: TrainingPlan): number {
  const seconds = plan.steps.reduce((sum, m, i) => sum + (m.exercise.kind === 'seconds' ? m.amount : m.amount * 3 * (m.exercise.perSide ? 2 : 1)) + restBefore(plan, i), 0);
  return Math.max(1, Math.round(seconds / 60));
}
