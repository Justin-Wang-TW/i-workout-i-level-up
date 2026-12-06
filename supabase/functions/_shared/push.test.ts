import { describe, expect, it } from 'vitest';
import { dueReminders, localParts, sanitizePrefs, sanitizeState } from './push.ts';
import { parseSyncPayload } from './sync.ts';

const prefs = sanitizePrefs({ waterTimes: ['10:00', '14:00'] });
// 台北 2026-12-06（週日）
const at = (hhmm: string) => new Date(`2026-12-06T${hhmm}:00+08:00`);

describe('推播排程', () => {
  it('時區換算', () => {
    expect(localParts(at('10:05'), 'Asia/Taipei')).toEqual({ day: '2026-12-06', minutes: 605, weekday: 6 });
  });
  it('到點送喝水提醒；喝水達標就不送', () => {
    const r = dueReminders(at('10:05'), 'Asia/Taipei', prefs, {}, null);
    expect(r.map((x) => x.key)).toEqual(['water-10:00@2026-12-06']);
    expect(dueReminders(at('10:05'), 'Asia/Taipei', prefs, { day: '2026-12-06', waterDone: true }, null)).toEqual([]);
    // 昨天的狀態不算
    expect(dueReminders(at('10:05'), 'Asia/Taipei', prefs, { day: '2026-12-05', waterDone: true }, null)).toHaveLength(1);
    expect(dueReminders(at('10:30'), 'Asia/Taipei', prefs, {}, null)).toEqual([]);
  });
  it('三餐：已打卡的不送', () => {
    expect(dueReminders(at('11:31'), 'Asia/Taipei', prefs, {}, null).map((x) => x.key)).toEqual(['meal-lunch@2026-12-06']);
    expect(dueReminders(at('11:31'), 'Asia/Taipei', prefs, { day: '2026-12-06', meals: ['lunch'] }, null)).toEqual([]);
  });
  it('同步提醒只在已連結且今天沒資料時', () => {
    expect(dueReminders(at('19:02'), 'Asia/Taipei', prefs, {}, false).map((x) => x.key)).toEqual(['sync@2026-12-06']);
    expect(dueReminders(at('19:02'), 'Asia/Taipei', prefs, {}, true)).toEqual([]);
    expect(dueReminders(at('19:02'), 'Asia/Taipei', prefs, {}, null)).toEqual([]);
  });
  it('歷練歸來與週日首領', () => {
    const r = dueReminders(at('19:31'), 'Asia/Taipei', prefs, { expeditionEnd: '2026-12-06T11:00:00Z', bossAlive: true }, null);
    expect(r.map((x) => x.key)).toEqual(['exp-2026-12-06T11:00:00Z', 'boss@2026-12-06']);
  });
  it('可個別關閉', () => {
    const off = sanitizePrefs({ water: false, meals: false, sync: false, expedition: false, boss: false, waterTimes: ['10:00'] });
    expect(dueReminders(at('10:05'), 'Asia/Taipei', off, sanitizeState({ bossAlive: true }), false)).toEqual([]);
  });
});

describe('同步：睡眠', () => {
  const now = new Date('2026-12-06T04:00:00Z');
  it('小時、分鐘、秒都會換算成小時', () => {
    const p = (v: unknown) => parseSyncPayload({ steps: 100, sleepHours: v }, now);
    expect(p(7.5)).toMatchObject({ ok: true, data: { sleepHours: 7.5 } });
    expect(p(450)).toMatchObject({ ok: true, data: { sleepHours: 7.5 } });
    expect(p(27000)).toMatchObject({ ok: true, data: { sleepHours: 7.5 } });
    expect(p('')).toMatchObject({ ok: true, data: { sleepHours: null } });
    expect(parseSyncPayload({ steps: 100 }, now)).toMatchObject({ ok: true, data: { sleepHours: null } });
  });
});
