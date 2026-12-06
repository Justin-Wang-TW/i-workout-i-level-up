import { describe, expect, it } from 'vitest';
import { IDLE, bossDpsNeeded, idlePower, monsterHp, newIdleState, simulateIdle } from '../../packages/game-core/index.ts';
import { addCup, createPlayer } from './game.ts';
import { collectIdle, idleView, settleIdle } from './idle.ts';
import { getInv } from './inventory.ts';
import { EMPTY_SAVE, type SaveData } from './types.ts';

const T0 = new Date('2026-12-06T00:00:00Z');
const at = (sec: number) => new Date(T0.getTime() + sec * 1000);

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

describe('降妖規則', () => {
  it('戰意：每項功課 +10%，最多 +80%', () => {
    const a = idlePower({ level: 1, attrTotal: 0, gearCount: 0, questsDoneToday: 0 });
    const b = idlePower({ level: 1, attrTotal: 0, gearCount: 0, questsDoneToday: 3 });
    const c = idlePower({ level: 1, attrTotal: 0, gearCount: 0, questsDoneToday: 20 });
    expect(a.dps).toBe(12);
    expect(b.buffPct).toBe(30);
    expect(b.dps).toBeCloseTo(15.6);
    expect(c.buffPct).toBe(IDLE.questBuffMax);
  });

  it('依時間打倒小妖，不足一隻的時間留到下次', () => {
    const st = newIdleState(T0);
    const v = simulateIdle(st, 100, at(10)); // 第 1 關小妖 30 血，每隻最少 2.4 秒
    expect(v.state.pending.kills).toBe(4);
    expect(v.state.pending.stones).toBeCloseTo((4 * 2.4 * 1.75) / 3600);
    expect(Date.parse(v.state.since)).toBe(at(9.6).getTime());
    expect(v.hpLeft).toBeCloseTo(1 - 0.4 / 2.4);
    // 從結算後的狀態繼續，結果和一次算完相同
    const again = simulateIdle(v.state, 100, at(30));
    const once = simulateIdle(st, 100, at(30));
    expect(again.state.pending.kills).toBe(once.state.pending.kills);
    expect(again.state.stage).toBe(once.state.stage);
  });

  it('打倒頭目進下一關並掉落靈草', () => {
    const v = simulateIdle(newIdleState(T0), 1000, at(60));
    expect(v.state.stage).toBeGreaterThan(1);
    expect(v.state.best).toBe(v.state.stage);
    expect(Object.values(v.state.pending.herbs).reduce((a, b) => a + (b ?? 0), 0)).toBe(Math.floor((v.state.stage - 1) / 3));
  });

  it('頭目打不過就留在本關修煉', () => {
    const v = simulateIdle(newIdleState(T0), 5, at(3600));
    expect(monsterHp(1, true) / 5).toBeGreaterThan(IDLE.bossTimeLimitSec);
    expect(v.state.stage).toBe(1);
    expect(v.state.stuck).toBe(true);
    expect(v.state.pending.kills).toBeGreaterThan(100);
    expect(bossDpsNeeded(1)).toBe(6);
  });

  it('靈石收益壓低：12 小時大約和一趟長途歷練相當', () => {
    const v = simulateIdle(newIdleState(T0), 12, at(12 * 3600));
    expect(v.state.pending.stones).toBeGreaterThan(20);
    expect(v.state.pending.stones).toBeLessThan(80);
  });

  it('離線最多累積 12 小時', () => {
    const v12 = simulateIdle(newIdleState(T0), 5, at(12 * 3600));
    const v48 = simulateIdle(newIdleState(T0), 5, at(48 * 3600));
    expect(v48.full).toBe(true);
    expect(v48.state.pending.kills).toBe(v12.state.pending.kills);
    // 袋子滿了以後再結算也不會增加
    const later = simulateIdle(v48.state, 5, at(60 * 3600));
    expect(later.state.pending.kills).toBe(v48.state.pending.kills);
  });
});

describe('降妖存檔', () => {
  it('收下戰利品放進背包，並清空待收', () => {
    let s = fresh();
    s = { ...s, idle: newIdleState(T0) };
    s = settleIdle(s, '2026-12-06', T0);
    const before = getInv(s).stones;
    const r = collectIdle(s, '2026-12-06', at(600));
    expect(r.kills).toBeGreaterThan(0);
    expect(getInv(r.save).stones).toBe(before + r.stones);
    expect(r.save.idle!.pending.kills).toBe(0);
    expect(r.save.idle!.pending.stones).toBeLessThan(1);
    expect(r.save.idle!.pending.sec).toBe(0);
    const herbsIn = Object.values(r.herbs).reduce((a, b) => a + (b ?? 0), 0);
    if (herbsIn > 0) expect(Object.keys(getInv(r.save).herbs).length).toBeGreaterThan(0);
  });

  it('完成功課後攻擊力上升，之前的時間用舊攻擊力算', () => {
    let s = fresh();
    s = settleIdle({ ...s, idle: newIdleState(T0) }, '2026-12-06', T0);
    const dps0 = s.idle!.dps!;
    for (let i = 0; i < 8; i++) s = addCup(s, '2026-12-06', 250, at(60));
    const v = idleView(s, '2026-12-06', at(60));
    expect(v.power.dps).toBeGreaterThan(dps0);
    s = settleIdle(s, '2026-12-06', at(60));
    expect(s.idle!.dps).toBe(v.power.dps);
    expect(s.idle!.pending.kills).toBe(simulateIdle(newIdleState(T0), dps0, at(60)).state.pending.kills);
  });
});
