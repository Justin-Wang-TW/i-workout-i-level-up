// v1.0：秘境首領、節氣節日活動、自動調整步數目標
import {
  ALL_SEALS,
  BOSS_HP,
  BOSS_REWARD,
  EVENT_REWARD,
  GAME_CONFIG,
  adjustStepGoal,
  addDays,
  bossDamage,
  bossForWeek,
  daysOfWeek,
  eventOn,
  gearById,
  totalDamage,
  weekStartOf,
  type BossDef,
  type BossHit,
  type DayKey,
  type SeasonEvent,
} from '../../packages/game-core/index.ts';
import { getDayLog, isClaimed, newId, stepGoalOf, toActivity } from './game.ts';
import { addLog, withInv } from './inventory.ts';
import type { LedgerEntry, SaveData } from './types.ts';

// ───────── 秘境首領 ─────────

export interface BossStatus {
  boss: BossDef;
  weekStart: DayKey;
  hp: number;
  dealt: number;
  days: { day: DayKey; hits: BossHit[]; total: number }[];
  defeated: boolean;
  claimed: boolean;
  /** 第一次擊敗這隻首領（會掉落法寶） */
  firstKill: boolean;
}

export const bossRef = (weekStart: DayKey) => `boss@${weekStart}`;

export function bossStatus(save: SaveData, today: DayKey): BossStatus {
  const weekStart = weekStartOf(today);
  const boss = bossForWeek(weekStart);
  const goal = save.player?.waterGoalMl ?? GAME_CONFIG.water.defaultGoalMl;
  const hp = BOSS_HP[save.player?.difficulty ?? 'beginner'];
  const days = daysOfWeek(weekStart)
    .filter((d) => d <= today)
    .map((d) => {
      const hits = bossDamage(toActivity(save, d), goal);
      return { day: d, hits, total: totalDamage(hits) };
    });
  const dealt = Math.min(hp, days.reduce((s, d) => s + d.total, 0));
  const owned = save.inv?.gear ?? [];
  return {
    boss,
    weekStart,
    hp,
    dealt,
    days,
    defeated: dealt >= hp,
    claimed: isClaimed(save, bossRef(weekStart)),
    firstKill: !owned.includes(boss.drop),
  };
}

export function claimBoss(save: SaveData, today: DayKey, now = new Date()): { save: SaveData; drop?: string; stones: number; xp: number } {
  const st = bossStatus(save, today);
  if (!st.defeated || st.claimed) return { save, stones: 0, xp: 0 };
  const entry: LedgerEntry = {
    id: newId(),
    day: today,
    kind: 'bonus',
    ref: bossRef(st.weekStart),
    reason: `斬殺秘境首領・${st.boss.name}`,
    amount: BOSS_REWARD.xp,
    multiplier: 1,
    attribute: 'str',
    at: now.toISOString(),
  };
  const stones = st.firstKill ? BOSS_REWARD.stones : BOSS_REWARD.repeatStones;
  const drop = st.firstKill ? st.boss.drop : undefined;
  let next: SaveData = { ...save, ledger: [...save.ledger, entry] };
  next = withInv(next, (inv) =>
    addLog(
      {
        ...inv,
        stones: inv.stones + stones,
        gear: drop && !inv.gear.includes(drop) ? [...inv.gear, drop] : inv.gear,
      },
      `斬殺${st.boss.name}，得靈石 ${stones}${drop ? `、法寶「${gearById(drop)?.name ?? drop}」` : ''}`,
      now,
    ),
  );
  return { save: next, drop, stones, xp: BOSS_REWARD.xp };
}

// ───────── 節氣與節日 ─────────

export interface EventStatus {
  event: SeasonEvent;
  current: number;
  target: number;
  completed: boolean;
  claimed: boolean;
  ref: string;
}

export const eventRef = (eventId: string, day: DayKey) => `event:${eventId}@${day.slice(0, 4)}`;

export function eventStatus(save: SaveData, day: DayKey): EventStatus | null {
  const event = eventOn(day);
  if (!event) return null;
  const a = toActivity(save, day);
  const log = getDayLog(save, day);
  const goal = save.player?.waterGoalMl ?? GAME_CONFIG.water.defaultGoalMl;
  let current = 0;
  let target = event.target;
  switch (event.challenge) {
    case 'water':
      current = a.waterMl;
      target = goal;
      break;
    case 'steps':
      current = a.steps;
      break;
    case 'bodyweight':
      current = a.bodyweightDone ? 1 : 0;
      break;
    case 'meals':
      current = Object.keys(a.meals).length;
      break;
    case 'journal':
      current = log.journal?.text?.trim() ? 1 : 0;
      break;
    case 'sleep':
      current = a.sleepHours ?? 0;
      break;
  }
  const ref = eventRef(event.id, day);
  return { event, current, target, completed: current >= target, claimed: isClaimed(save, ref), ref };
}

export function claimEvent(save: SaveData, day: DayKey, now = new Date()): SaveData {
  const st = eventStatus(save, day);
  if (!st || !st.completed || st.claimed) return save;
  const entry: LedgerEntry = {
    id: newId(),
    day,
    kind: 'bonus',
    ref: st.ref,
    reason: `${st.event.name}・${st.event.questName}`,
    amount: EVENT_REWARD.xp,
    multiplier: 1,
    attribute: 'sen',
    at: now.toISOString(),
  };
  const next = { ...save, ledger: [...save.ledger, entry] };
  return withInv(next, (inv) => addLog({ ...inv, stones: inv.stones + EVENT_REWARD.stones }, `得「${st.event.name}」印記，靈石 +${EVENT_REWARD.stones}`, now));
}

/** 已收集的節氣節日印記（同一個印記不同年份只算一次） */
export function collectedSeals(save: SaveData): Set<string> {
  const got = new Set<string>();
  for (const e of save.ledger) {
    const m = /^event:([a-z_]+)@\d{4}$/.exec(e.ref);
    if (m) got.add(m[1]);
  }
  return got;
}

export const SEAL_TOTAL = ALL_SEALS.length;

// ───────── 自動調整步數目標 ─────────

/**
 * 每週一自動調整「踏雲初行」的個人步數目標。
 * 第一次執行時只記下目前的週，不調整。回傳 notice 讓畫面顯示。
 */
export function settleStepGoal(save: SaveData, today: DayKey): { save: SaveData; notice?: string } {
  const p = save.player;
  if (!p) return { save };
  const week = weekStartOf(today);
  if (p.stepGoalWeek === week) return { save };
  const current = stepGoalOf(save);
  if (!p.stepGoalWeek) {
    return { save: { ...save, player: { ...p, stepGoal: current, stepGoalWeek: week } } };
  }
  // 以上一週（今天所屬週的前一週）的紀錄判斷
  const lastWeek = daysOfWeek(addDays(week, -7));
  const steps = lastWeek.map((d) => save.days[d]?.steps ?? 0);
  const active = steps.filter((n) => n > 0).length;
  const hits = steps.filter((n) => n >= current).length;
  const r = adjustStepGoal(current, hits, active);
  const next = { ...save, player: { ...p, stepGoal: r.goal, stepGoalWeek: week } };
  if (r.change === 'up') return { save: next, notice: `上週 ${hits} 天達標，個人步數目標調高為 ${r.goal.toLocaleString()} 步` };
  if (r.change === 'down') return { save: next, notice: `上週只有 ${hits} 天達標，個人步數目標調降為 ${r.goal.toLocaleString()} 步，先站穩再往上` };
  return { save: next };
}

/** 玩家手動設定個人步數目標 */
export function setStepGoal(save: SaveData, goal: number, today: DayKey): SaveData {
  if (!save.player) return save;
  const a = GAME_CONFIG.adaptiveSteps;
  const v = Math.max(a.min, Math.min(a.max, Math.round(goal / 500) * 500));
  return { ...save, player: { ...save.player, stepGoal: v, stepGoalWeek: weekStartOf(today) } };
}
