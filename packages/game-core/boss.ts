// 秘境首領（v1.0 起）：每週一隻妖獸，用這週的日常修行打倒它。
import type { Difficulty } from './bodyweight.ts';
import { GAME_CONFIG } from './config.ts';
import { diffDays, type DayKey } from './dates.ts';
import { longestWorkoutMin, type DayActivity } from './quests.ts';

export interface BossDef {
  id: string;
  name: string;
  /** 一句話介紹 */
  lore: string;
  color: string;
  /** 第一次擊敗掉落的法寶 */
  drop: string;
}

export const BOSSES: BossDef[] = [
  { id: 'red_python', name: '赤鱗蟒', lore: '盤踞火山口的巨蟒，鱗片燙如烙鐵。', color: '#e0563b', drop: 'python_scale' },
  { id: 'bat_king', name: '噬靈蝠王', lore: '專吸修士靈氣的蝠妖，怕光也怕勤奮的人。', color: '#7a5cc7', drop: 'night_charm' },
  { id: 'frost_wolf', name: '玄冰狼', lore: '雪原上的狼王，一聲長嚎能凍住溪流。', color: '#7fc8f0', drop: 'wolf_crown' },
  { id: 'thunder_ox', name: '雷角兕', lore: '角上帶雷的巨獸，奔跑時大地震動。', color: '#f2c94c', drop: 'thunder_horn' },
  { id: 'fox_demon', name: '千面狐妖', lore: '能化千種面貌，專挑意志不堅的修士下手。', color: '#f28fb1', drop: 'fox_robe' },
  { id: 'ink_dragon', name: '墨淵蛟', lore: '潛伏墨色深淵，翻身便是滔天巨浪。', color: '#3d6e8c', drop: 'dragon_pearl' },
];

/** 這週的首領（每週一換，依週數輪替） */
export function bossForWeek(weekStart: DayKey): BossDef {
  const weeks = Math.floor(diffDays('2026-01-05', weekStart) / 7);
  const i = ((weeks % BOSSES.length) + BOSSES.length) % BOSSES.length;
  return BOSSES[i];
}

export const BOSS_HP: Record<Difficulty, number> = {
  beginner: 1200,
  intermediate: 1600,
  advanced: 2100,
};

export const BOSS_REWARD = { xp: 120, stones: 80, repeatStones: 150 };

export interface BossHit {
  label: string;
  damage: number;
}

/** 某一天對首領造成的傷害，依來源拆開，方便畫面上說明 */
export function bossDamage(day: DayActivity, waterGoalMl: number): BossHit[] {
  const hits: BossHit[] = [];
  const stepDmg = Math.floor(Math.min(day.steps, 20_000) / 100);
  if (stepDmg > 0) hits.push({ label: '步數', damage: stepDmg });
  if (day.waterMl >= waterGoalMl) hits.push({ label: '靈泉達標', damage: 60 });
  if (day.bodyweightDone) hits.push({ label: '淬體功法', damage: 80 });
  const wmin = Math.min(longestWorkoutMin(day.workouts), 90);
  if (wmin > 0) hits.push({ label: '運動', damage: wmin * 2 });
  const meals = Object.keys(day.meals ?? {}).length;
  if (meals > 0) hits.push({ label: '按時用膳', damage: meals * 10 });
  if ((day.sleepHours ?? 0) >= GAME_CONFIG.sleep.goalHours) hits.push({ label: '入定', damage: 30 });
  return hits;
}

export function totalDamage(hits: BossHit[]): number {
  return hits.reduce((s, h) => s + h.damage, 0);
}
