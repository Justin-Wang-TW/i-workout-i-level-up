import { describe, expect, it } from 'vitest';
import {
  adjustStepGoal,
  estimatedBriskMinutes,
  eventOn,
  lunarOf,
  nextEvent,
  solarTermDate,
  bossForWeek,
} from '../../packages/game-core/index.ts';
import { addCup, applyCloudHealth, completeBodyweight, createPlayer, dailyStatus, setManualSleep, setManualSteps } from './game.ts';
import { bossStatus, claimBoss, claimEvent, collectedSeals, eventStatus, settleStepGoal } from './season.ts';
import { buildReport, periodRange } from './report.ts';
import { EMPTY_SAVE, type SaveData } from './types.ts';

function fresh(): SaveData {
  return createPlayer(
    { ...EMPTY_SAVE, days: {}, ledger: [] },
    {
      name: '測試',
      avatar: 'sword',
      createdAt: '2026-11-23T00:00:00Z',
      weightKg: null,
      waterGoalMl: 2000,
      cupMl: 250,
      difficulty: 'beginner',
      timeZone: 'Asia/Taipei',
      safetyAcknowledged: true,
    },
  );
}

function drinkGoal(s: SaveData, day: string): SaveData {
  for (let i = 0; i < 8; i++) s = addCup(s, day, 250);
  return s;
}

const shortcutDay = (date: string, steps: number, sleep?: number) => ({
  date,
  steps,
  walk_run_km: steps / 1400,
  exercise_min: 0,
  received_at: `${date}T12:00:00Z`,
  ...(sleep !== undefined ? { sleep_hours: sleep } : {}),
});

describe('步數推算運動分鐘', () => {
  it('8,000 步約等於 30 分鐘快走', () => {
    expect(estimatedBriskMinutes(4000)).toBe(0);
    expect(estimatedBriskMinutes(8000)).toBe(30);
    expect(estimatedBriskMinutes(100000)).toBe(120);
  });
  it('沒有 Apple Watch 時，捷徑步數夠多就完成兩刻苦修（全額）', () => {
    const s = applyCloudHealth(fresh(), [shortcutDay('2026-12-01', 8200)], []);
    const q = dailyStatus(s, '2026-12-01').find((x) => x.def.code === 'exercise_30')!;
    expect(q.completed).toBe(true);
    expect(q.estimated).toBe(true);
    expect(q.baseXp).toBe(50);
  });
  it('手動輸入步數推算的運動修為減半', () => {
    const s = setManualSteps(fresh(), '2026-12-01', 9000);
    const q = dailyStatus(s, '2026-12-01').find((x) => x.def.code === 'exercise_30')!;
    expect(q.completed).toBe(true);
    expect(q.baseXp).toBe(25);
  });
});

describe('子午入定', () => {
  it('捷徑送來睡眠 7.5 小時就完成', () => {
    const s = applyCloudHealth(fresh(), [shortcutDay('2026-12-01', 3000, 7.5)], []);
    const q = dailyStatus(s, '2026-12-01').find((x) => x.def.code === 'sleep_7')!;
    expect(q.completed).toBe(true);
    expect(q.manualOnly).toBe(false);
  });
  it('只收到睡眠的日子，不動手動輸入的步數，也不算收到步數', () => {
    const s = applyCloudHealth(setManualSteps(fresh(), '2026-12-01', 4000), [shortcutDay('2026-12-01', 0, 7.5)], []);
    expect(s.days['2026-12-01'].steps).toBe(4000);
    expect(s.days['2026-12-01'].stepsSource).toBe('manual');
    expect(s.cloud?.syncedDays).toEqual([]);
  });

  it('手動記錄減半，且不覆蓋捷徑資料', () => {
    let s = setManualSleep(fresh(), '2026-12-01', 8);
    expect(dailyStatus(s, '2026-12-01').find((x) => x.def.code === 'sleep_7')!.baseXp).toBe(10);
    s = applyCloudHealth(s, [shortcutDay('2026-12-01', 3000, 6)], []);
    s = setManualSleep(s, '2026-12-01', 9);
    expect(s.days['2026-12-01'].sleepHours).toBe(6);
  });
  it('雲端沒有睡眠欄位時不影響', () => {
    const s = applyCloudHealth(fresh(), [shortcutDay('2026-12-01', 3000)], []);
    expect(s.days['2026-12-01'].sleepHours).toBeUndefined();
    expect(s.cloud?.syncedDays).toEqual(['2026-12-01']);
  });
});

describe('自動調整步數目標', () => {
  it('規則：6 天達標加 500、2 天以下減 500、資料太少不動', () => {
    expect(adjustStepGoal(4000, 6, 7)).toEqual({ goal: 4500, change: 'up' });
    expect(adjustStepGoal(4000, 2, 7)).toEqual({ goal: 3500, change: 'down' });
    expect(adjustStepGoal(4000, 0, 2)).toEqual({ goal: 4000, change: 'same' });
    expect(adjustStepGoal(3000, 0, 7).goal).toBe(3000);
    expect(adjustStepGoal(12000, 7, 7).goal).toBe(12000);
  });
  it('第一次只記下週別；下週依上週紀錄調整', () => {
    let s = settleStepGoal(fresh(), '2026-11-30').save; // 週一
    expect(s.player!.stepGoal).toBe(4000);
    for (const d of ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']) {
      s = setManualSteps(s, d, 6000);
    }
    const r = settleStepGoal(s, '2026-12-07');
    expect(r.save.player!.stepGoal).toBe(4500);
    expect(r.notice).toContain('4,500');
    // 同一週不重複調整
    expect(settleStepGoal(r.save, '2026-12-09').save).toBe(r.save);
    // 踏雲初行用新的目標
    const q = dailyStatus(r.save, '2026-12-07').find((x) => x.def.code === 'steps_4000')!;
    expect(q.target).toBe(4500);
  });
});

describe('秘境首領', () => {
  it('每週輪替不同首領', () => {
    expect(bossForWeek('2026-11-30').id).not.toBe(bossForWeek('2026-12-07').id);
  });
  it('一週的修行累積傷害，打倒後可領一次戰利品並掉落法寶', () => {
    let s = fresh();
    // 每天 10,000 步 100 + 喝水 60 + 淬體 80 = 240，5 天 1,200
    const days = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'];
    for (const d of days) {
      s = drinkGoal(s, d);
      s = completeBodyweight(s, d);
      s = setManualSteps(s, d, 10000);
    }
    const st = bossStatus(s, '2026-12-04');
    expect(st.dealt).toBe(st.hp);
    expect(st.defeated).toBe(true);
    const r = claimBoss(s, '2026-12-04');
    expect(r.xp).toBe(120);
    expect(r.drop).toBe(st.boss.drop);
    expect(r.save.inv!.gear).toContain(st.boss.drop);
    expect(claimBoss(r.save, '2026-12-04').xp).toBe(0);
  });
  it('還沒打倒時不能領', () => {
    const s = setManualSteps(fresh(), '2026-12-01', 3000);
    expect(bossStatus(s, '2026-12-01').defeated).toBe(false);
    expect(claimBoss(s, '2026-12-01').xp).toBe(0);
  });
});

describe('節氣與節日', () => {
  it('2026 年節氣日期正確', () => {
    expect(solarTermDate(2026, 2)).toBe('2026-02-04'); // 立春
    expect(solarTermDate(2026, 3)).toBe('2026-02-18'); // 雨水（公式例外）
    expect(solarTermDate(2026, 23)).toBe('2026-12-22'); // 冬至
    expect(solarTermDate(2025, 23)).toBe('2025-12-21');
  });
  it('農曆節日', () => {
    expect(lunarOf('2026-02-17')).toEqual({ month: 1, day: 1, leap: false });
    expect(eventOn('2026-02-17')?.name).toBe('春節');
    expect(eventOn('2026-02-16')?.name).toBe('除夕');
    expect(eventOn('2026-09-25')?.name).toBe('中秋');
    expect(eventOn('2026-12-08')).toBeNull();
    expect(nextEvent('2026-12-08')?.event.name).toBe('冬至');
  });
  it('完成限定功課可領印記，一年一次', () => {
    let s = fresh();
    expect(eventStatus(s, '2026-12-22')?.completed).toBe(false);
    s = setManualSteps(s, '2026-12-22', 6500);
    expect(eventStatus(s, '2026-12-22')?.completed).toBe(true);
    s = claimEvent(s, '2026-12-22');
    expect(collectedSeals(s).has('term_winter_solstice')).toBe(true);
    expect(eventStatus(s, '2026-12-22')?.claimed).toBe(true);
    expect(claimEvent(s, '2026-12-22')).toBe(s);
  });
});

describe('修行報告', () => {
  it('期間範圍', () => {
    expect(periodRange('week', '2026-12-06')).toMatchObject({ from: '2026-11-30', to: '2026-12-06' });
    expect(periodRange('month', '2026-12-06', -1)).toMatchObject({ from: '2026-11-01', to: '2026-11-30' });
    expect(periodRange('month', '2026-01-10', -1)).toMatchObject({ from: '2025-12-01', to: '2025-12-31' });
    expect(periodRange('year', '2026-12-06').title).toContain('2026');
  });
  it('週報加總與最佳一天', () => {
    let s = setManualSteps(fresh(), '2026-12-01', 9000);
    s = setManualSteps(s, '2026-12-02', 4000);
    s = drinkGoal(s, '2026-12-02');
    const r = buildReport(s, 'week', '2026-12-03');
    expect(r.buckets).toHaveLength(7);
    expect(r.totals.steps).toBe(13000);
    expect(r.totals.waterMl).toBe(2000);
    expect(r.totals.elapsed).toBe(4);
    expect(r.best).toEqual({ day: '2026-12-01', steps: 9000 });
    expect(buildReport(s, 'year', '2026-12-03').buckets).toHaveLength(12);
  });
});
