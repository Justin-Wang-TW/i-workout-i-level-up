// v1.0 修行報告：週報、月報、年度修行錄
import { GAME_CONFIG, addDays, dayCountsForStreak, diffDays, estimatedBriskMinutes, longestWorkoutMin, weekStartOf, type DayKey } from '../../packages/game-core/index.ts';
import { toActivity } from './game.ts';
import type { SaveData } from './types.ts';

export type ReportPeriod = 'week' | 'month' | 'year';

export interface ReportBucket {
  label: string;
  steps: number;
  waterMl: number;
  xp: number;
  /** 這個區間的天數（年報時為該月天數） */
  days: number;
}

export interface Report {
  period: ReportPeriod;
  from: DayKey;
  to: DayKey;
  title: string;
  buckets: ReportBucket[];
  totals: {
    steps: number;
    waterMl: number;
    xp: number;
    workoutMin: number;
    bodyweightDays: number;
    activeDays: number;
    mealsOnTime: number;
    sleepAvg: number | null;
    /** 已經過的天數（不含未來） */
    elapsed: number;
  };
  best: { day: DayKey; steps: number } | null;
}

export function periodRange(period: ReportPeriod, today: DayKey, offset = 0): { from: DayKey; to: DayKey; title: string } {
  if (period === 'week') {
    const from = addDays(weekStartOf(today), offset * 7);
    const to = addDays(from, 6);
    return { from, to, title: `${Number(from.slice(5, 7))}/${Number(from.slice(8))} – ${Number(to.slice(5, 7))}/${Number(to.slice(8))}` };
  }
  if (period === 'month') {
    let y = Number(today.slice(0, 4));
    let m = Number(today.slice(5, 7)) + offset;
    while (m < 1) {
      m += 12;
      y -= 1;
    }
    while (m > 12) {
      m -= 12;
      y += 1;
    }
    const from = `${y}-${String(m).padStart(2, '0')}-01`;
    const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
    return { from, to: addDays(next, -1), title: `${y} 年 ${m} 月` };
  }
  const y = Number(today.slice(0, 4)) + offset;
  return { from: `${y}-01-01`, to: `${y}-12-31`, title: `${y} 年度修行錄` };
}

export function buildReport(save: SaveData, period: ReportPeriod, today: DayKey, offset = 0): Report {
  const { from, to, title } = periodRange(period, today, offset);
  const goal = save.player?.waterGoalMl ?? GAME_CONFIG.water.defaultGoalMl;
  const xpByDay = new Map<string, number>();
  for (const e of save.ledger) xpByDay.set(e.day, (xpByDay.get(e.day) ?? 0) + e.amount);

  const last = to < today ? to : today;
  const n = Math.max(0, diffDays(from, last) + 1);
  const totals = { steps: 0, waterMl: 0, xp: 0, workoutMin: 0, bodyweightDays: 0, activeDays: 0, mealsOnTime: 0, sleepAvg: null as number | null, elapsed: n };
  let sleepSum = 0;
  let sleepN = 0;
  let best: Report['best'] = null;
  const perDay: { day: DayKey; steps: number; waterMl: number; xp: number }[] = [];

  for (let i = 0; i < n; i++) {
    const d = addDays(from, i);
    const xp = xpByDay.get(d) ?? 0;
    if (!save.days[d]) {
      perDay.push({ day: d, steps: 0, waterMl: 0, xp });
      totals.xp += xp;
      continue;
    }
    const a = toActivity(save, d);
    totals.steps += a.steps;
    totals.waterMl += a.waterMl;
    totals.xp += xp;
    totals.workoutMin += Math.max(longestWorkoutMin(a.workouts), a.stepsSource === 'shortcut' ? estimatedBriskMinutes(a.steps) : 0);
    if (a.bodyweightDone) totals.bodyweightDays += 1;
    if (dayCountsForStreak(a, goal)) totals.activeDays += 1;
    totals.mealsOnTime += Object.keys(a.meals).length;
    if (a.sleepHours) {
      sleepSum += a.sleepHours;
      sleepN += 1;
    }
    if (!best || a.steps > best.steps) best = a.steps > 0 ? { day: d, steps: a.steps } : best;
    perDay.push({ day: d, steps: a.steps, waterMl: a.waterMl, xp });
  }
  totals.sleepAvg = sleepN ? Math.round((sleepSum / sleepN) * 10) / 10 : null;

  let buckets: ReportBucket[];
  if (period === 'year') {
    buckets = Array.from({ length: 12 }, (_, i) => {
      const prefix = `${from.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`;
      const days = perDay.filter((p) => p.day.startsWith(prefix));
      return {
        label: `${i + 1}月`,
        steps: days.reduce((s, p) => s + p.steps, 0),
        waterMl: days.reduce((s, p) => s + p.waterMl, 0),
        xp: days.reduce((s, p) => s + p.xp, 0),
        days: days.length,
      };
    });
  } else {
    const len = diffDays(from, to) + 1;
    buckets = Array.from({ length: len }, (_, i) => {
      const d = addDays(from, i);
      const p = perDay.find((x) => x.day === d);
      const label = period === 'week' ? '一二三四五六日'[i] : String(Number(d.slice(8)));
      return { label, steps: p?.steps ?? 0, waterMl: p?.waterMl ?? 0, xp: p?.xp ?? 0, days: p ? 1 : 0 };
    });
  }

  return { period, from, to, title, buckets, totals, best };
}

/** 與上一期比較的百分比變化；上一期是 0 時回傳 null */
export function change(cur: number, prev: number): number | null {
  if (prev <= 0) return null;
  return Math.round(((cur - prev) / prev) * 100);
}
