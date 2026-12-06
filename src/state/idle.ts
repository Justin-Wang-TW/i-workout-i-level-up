// 降妖（放置打怪）的存檔操作
import {
  IDLE,
  bossDpsNeeded,
  idlePower,
  levelInfo,
  newIdleState,
  retryBoss,
  simulateIdle,
  type DayKey,
  type HerbId,
  type IdleState,
  type IdleView,
  type Power,
} from '../../packages/game-core/index.ts';
import { attributes, dailyStatus, totalXp } from './game.ts';
import { addCount, addLog, getInv, withInv } from './inventory.ts';
import type { SaveData } from './types.ts';

/** 目前的攻擊力（等級、屬性、法寶、今日功課） */
export function idlePowerOf(save: SaveData, today: DayKey): Power {
  const attr = attributes(save);
  return idlePower({
    level: levelInfo(totalXp(save)).level,
    attrTotal: attr.str + attr.agi + attr.vit + attr.sen,
    gearCount: getInv(save).gear.length,
    questsDoneToday: dailyStatus(save, today).filter((q) => q.completed).length,
  });
}

export function idleStateOf(save: SaveData, now: Date): IdleState {
  return save.idle ?? newIdleState(now);
}

/** 畫面用：推算到現在的戰況（不寫入存檔） */
export function idleView(save: SaveData, today: DayKey, now: Date): IdleView & { power: Power } {
  const power = idlePowerOf(save, today);
  const st = idleStateOf(save, now);
  return { ...simulateIdle(st, st.dps ?? power.dps, now), power };
}

/**
 * 結算到現在並記下目前攻擊力。攻擊力變了就要先呼叫，
 * 這樣變強之前的時間用舊攻擊力算、之後用新的算。
 * 原本打不過的頭目，變強後打得過就自動再挑戰。
 */
export function settleIdle(save: SaveData, today: DayKey, now: Date): SaveData {
  const power = idlePowerOf(save, today);
  const st = idleStateOf(save, now);
  let next = simulateIdle(st, st.dps ?? power.dps, now).state;
  if (next.stuck && power.dps >= bossDpsNeeded(next.stage)) next = retryBoss(next);
  return { ...save, idle: { ...next, dps: power.dps } };
}

export function idlePending(save: SaveData, today: DayKey, now: Date): IdleState['pending'] {
  return idleView(save, today, now).state.pending;
}

/** 收下戰利品：靈石與靈草放進背包 */
export function collectIdle(save: SaveData, today: DayKey, now: Date): { save: SaveData; stones: number; kills: number; herbs: Partial<Record<HerbId, number>> } {
  const settled = settleIdle(save, today, now);
  const st = settled.idle!;
  const { kills, herbs } = st.pending;
  const stones = Math.floor(st.pending.stones);
  if (!kills) return { save: settled, stones: 0, kills: 0, herbs: {} };
  const idle: IdleState = { ...st, pending: { stones: st.pending.stones - stones, kills: 0, herbs: {}, sec: 0 } };
  const out = withInv({ ...settled, idle }, (inv) => {
    let h = inv.herbs;
    for (const [id, n] of Object.entries(herbs) as [HerbId, number][]) h = addCount(h, id, n);
    return addLog({ ...inv, stones: inv.stones + stones, herbs: h }, `降妖 ${kills} 隻，得靈石 ${stones}`, now);
  });
  return { save: out, stones, kills, herbs };
}

/** 手動再戰頭目（攻擊力夠了才有效） */
export function retryIdleBoss(save: SaveData, today: DayKey, now: Date): SaveData {
  const settled = settleIdle(save, today, now);
  return { ...settled, idle: retryBoss(settled.idle!) };
}

export const IDLE_FULL_HOURS = IDLE.maxHours;
