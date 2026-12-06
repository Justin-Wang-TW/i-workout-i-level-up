// 降妖（放置打怪，v1.2）：修士自動與妖物交戰，關掉 App 也會繼續，最多累積 12 小時。
// 攻擊力來自等級、屬性、法寶，以及「今天現實中完成了幾項功課」（戰意）。
import type { HerbId } from './cultivation.ts';

export type MonsterShape = 'slime' | 'bat' | 'imp' | 'skull' | 'treant' | 'wisp' | 'golem' | 'serpent';

export interface MonsterDef {
  id: string;
  name: string;
  shape: MonsterShape;
  color: string;
  accent: string;
}

/** 原創妖物，依關卡輪替 */
export const MONSTERS: MonsterDef[] = [
  { id: 'mud_slime', name: '泥靈', shape: 'slime', color: '#7fc77a', accent: '#3f8a45' },
  { id: 'cave_bat', name: '洞穴蝠', shape: 'bat', color: '#8a6cc9', accent: '#4b3480' },
  { id: 'mountain_imp', name: '山魈', shape: 'imp', color: '#d9824a', accent: '#8a4520' },
  { id: 'bone_soldier', name: '骨兵', shape: 'skull', color: '#e8e1cf', accent: '#7d7462' },
  { id: 'old_treant', name: '老樹精', shape: 'treant', color: '#8f6a3e', accent: '#4f8a3a' },
  { id: 'ghost_fire', name: '鬼火', shape: 'wisp', color: '#6fd0ff', accent: '#2f6fb3' },
  { id: 'rock_golem', name: '石魔', shape: 'golem', color: '#9aa0ad', accent: '#555b68' },
  { id: 'green_serpent', name: '青蛇妖', shape: 'serpent', color: '#4fc79a', accent: '#1f7a5a' },
];

export const IDLE = {
  /** 每關要打倒幾隻小妖，最後一隻是頭目 */
  killsPerStage: 10,
  /** 第 1 關小妖血量 */
  baseHp: 30,
  /** 每關血量成長 */
  hpGrowth: 1.14,
  /** 頭目血量倍率 */
  bossHpMult: 6,
  /** 頭目要在幾秒內打倒，打不過就留在本關繼續練 */
  bossTimeLimitSec: 30,
  /** 離線收益上限（小時） */
  maxHours: 12,
  /** 每隻小妖最少要打幾秒（畫面上看得到過程） */
  minKillSec: 2.4,
  /** 每完成一項今日功課，攻擊 +10%（最多 +80%） */
  questBuffPct: 10,
  questBuffMax: 80,
};

export function monsterFor(stage: number, killIndex: number): MonsterDef {
  return MONSTERS[(stage - 1 + killIndex * 3) % MONSTERS.length];
}

export function monsterHp(stage: number, boss = false): number {
  const hp = IDLE.baseHp * Math.pow(IDLE.hpGrowth, stage - 1);
  return Math.round(boss ? hp * IDLE.bossHpMult : hp);
}

export interface PowerInput {
  level: number;
  /** 四項屬性加總（領過的功課次數） */
  attrTotal: number;
  /** 已擁有的法寶數 */
  gearCount: number;
  /** 今日已完成的每日功課數 */
  questsDoneToday: number;
}

export interface Power {
  /** 每秒傷害 */
  dps: number;
  base: number;
  /** 戰意加成（%） */
  buffPct: number;
}

export function idlePower(p: PowerInput): Power {
  const base = 8 + p.level * 4 + Math.sqrt(Math.max(0, p.attrTotal)) * 3 + p.gearCount * 3;
  const buffPct = Math.min(IDLE.questBuffMax, p.questsDoneToday * IDLE.questBuffPct);
  return { dps: Math.round(base * (1 + buffPct / 100) * 10) / 10, base: Math.round(base), buffPct };
}

/**
 * 靈石收益：小妖依戰鬥時間計（每小時 1.5 + 0.25×關卡），頭目另給 2 + 關卡。
 * 刻意壓低，讓靈石主要還是來自現實修煉；放置打怪是額外的小獎勵。
 */
export function stonesPerHour(stage: number): number {
  return 1.5 + 0.25 * stage;
}

export function bossStones(stage: number): number {
  return 2 + stage;
}

/** 頭目掉落的靈草：每 3 關一株（依關卡決定種類） */
export function bossHerb(stage: number): HerbId | null {
  if (stage % 3 !== 0) return null;
  return stage % 9 === 0 ? 'ice_lotus' : stage % 2 === 0 ? 'sun_flower' : 'calm_grass';
}

export interface IdleState {
  stage: number;
  /** 本關已打倒的小妖數（0 – killsPerStage-1） */
  kills: number;
  /** 從這個時間點開始累積、尚未收取 */
  since: string;
  /** 已結算但還沒收下的戰利品（stones 可能有小數，收取時取整數，零頭留著） */
  pending: { stones: number; kills: number; herbs: Partial<Record<HerbId, number>>; /** 已累積的戰鬥秒數（上限 12 小時） */ sec?: number };
  /** 上次結算時的攻擊力；攻擊力改變時先用舊值結算 */
  dps?: number;
  /** 頭目打不過，留在本關練功 */
  stuck: boolean;
  best: number;
  totalKills: number;
}

export function newIdleState(now: Date): IdleState {
  return { stage: 1, kills: 0, since: now.toISOString(), pending: { stones: 0, kills: 0, herbs: {} }, stuck: false, best: 1, totalKills: 0 };
}

/** 現在畫面上的戰況 */
export interface IdleView {
  state: IdleState;
  monster: MonsterDef;
  boss: boolean;
  hp: number;
  /** 目前這隻妖物剩餘血量比例 0–1 */
  hpLeft: number;
  /** 打倒一隻要幾秒 */
  killSec: number;
  /** 戰利品袋滿了（離線超過 12 小時） */
  full: boolean;
}

function killSecFor(hp: number, dps: number): number {
  return Math.max(IDLE.minKillSec, hp / Math.max(1, dps));
}

/**
 * 從 state.since 推算到 now 為止的戰況（純函式）：
 * 依序打小妖，打滿 9 隻後挑戰頭目；頭目要在時限內打倒才能過關，否則留在本關反覆打小妖。
 */
export function simulateIdle(state: IdleState, dps: number, now: Date): IdleView {
  const s: IdleState = { ...state, pending: { ...state.pending, herbs: { ...state.pending.herbs } } };
  const start = Date.parse(state.since);
  const elapsedRaw = Math.max(0, (now.getTime() - start) / 1000);
  const capSec = Math.max(0, IDLE.maxHours * 3600 - (state.pending.sec ?? 0));
  const full = elapsedRaw >= capSec;
  const usable = Math.min(elapsedRaw, capSec);
  let t = usable;
  // 為了效能：同一關、同樣情況的小妖一次算完
  for (let guard = 0; guard < 5000; guard++) {
    const isBossNext = s.kills === IDLE.killsPerStage - 1 && !s.stuck;
    if (isBossNext) {
      const hp = monsterHp(s.stage, true);
      const sec = killSecFor(hp, dps);
      if (hp / dps > IDLE.bossTimeLimitSec) {
        // 打不過頭目：改成在本關反覆打小妖
        s.stuck = true;
        s.kills = 0;
        continue;
      }
      if (t < sec) break;
      t -= sec;
      s.pending.stones += bossStones(s.stage) + (sec * stonesPerHour(s.stage)) / 3600;
      s.pending.kills += 1;
      const herb = bossHerb(s.stage);
      if (herb) s.pending.herbs[herb] = (s.pending.herbs[herb] ?? 0) + 1;
      s.totalKills += 1;
      s.stage += 1;
      s.kills = 0;
      s.best = Math.max(s.best, s.stage);
      continue;
    }
    const hp = monsterHp(s.stage);
    const sec = killSecFor(hp, dps);
    const room = s.stuck ? Infinity : IDLE.killsPerStage - 1 - s.kills;
    const n = Math.min(room, Math.floor(t / sec));
    if (n <= 0) break;
    t -= n * sec;
    s.pending.stones += (n * sec * stonesPerHour(s.stage)) / 3600;
    s.pending.kills += n;
    s.totalKills += n;
    s.kills = s.stuck ? (s.kills + n) % IDLE.killsPerStage : s.kills + n;
  }
  const boss = s.kills === IDLE.killsPerStage - 1 && !s.stuck;
  const hp = monsterHp(s.stage, boss);
  const sec = killSecFor(hp, dps);
  const hpLeft = full ? 1 : Math.max(0, 1 - t / sec);
  if (full) {
    // 戰利品袋滿了：多出來的時間不算，等收取後再從現在開始
    s.pending.sec = IDLE.maxHours * 3600;
    s.since = now.toISOString();
  } else {
    // 推算後的 since：扣掉目前這隻打到一半的時間
    s.pending.sec = (state.pending.sec ?? 0) + (usable - t);
    s.since = new Date(start + (usable - t) * 1000).toISOString();
  }
  return { state: s, monster: monsterFor(s.stage, s.kills), boss, hp, hpLeft, killSec: sec, full };
}

/** 頭目最少要多少攻擊力才打得過 */
export function bossDpsNeeded(stage: number): number {
  return Math.ceil(monsterHp(stage, true) / IDLE.bossTimeLimitSec);
}

/** 攻擊力變強時，可以再次挑戰之前打不過的頭目 */
export function retryBoss(state: IdleState): IdleState {
  return { ...state, stuck: false, kills: IDLE.killsPerStage - 1 };
}
