// 節氣與節日活動（v1.0 起）
// 二十四節氣用「壽星通用公式」推算 21 世紀的日期（台北時間，誤差通常在 1 天內）；
// 農曆節日用瀏覽器內建的農曆（Intl chinese calendar）換算，不需額外資料表。
import { addDays, type DayKey } from './dates.ts';

export type EventChallenge = 'water' | 'steps' | 'bodyweight' | 'meals' | 'journal' | 'sleep';

export interface SeasonEvent {
  /** 例如 term_winter_solstice、fest_mid_autumn */
  id: string;
  name: string;
  kind: 'term' | 'festival';
  /** 節氣或節日的典故（一句話） */
  lore: string;
  /** 當日限定功課 */
  challenge: EventChallenge;
  target: number;
  questName: string;
  questDesc: string;
}

/** 21 世紀節氣常數 C（依 1 月小寒起排列） */
const TERM_DEFS: { id: string; name: string; month: number; c: number; lore: string; challenge: EventChallenge; target: number; quest: string; desc: string }[] = [
  { id: 'minor_cold', name: '小寒', month: 1, c: 5.4055, lore: '天寒漸深，宜固本培元。', challenge: 'bodyweight', target: 1, quest: '寒中淬體', desc: '完成今日淬體功法' },
  { id: 'major_cold', name: '大寒', month: 1, c: 20.12, lore: '一年最冷，熬過便是春。', challenge: 'water', target: 1, quest: '溫泉養氣', desc: '今日喝水達標' },
  { id: 'spring_begins', name: '立春', month: 2, c: 3.87, lore: '萬物復甦，正好立新志。', challenge: 'steps', target: 6000, quest: '踏春行', desc: '今日走滿 6,000 步' },
  { id: 'rain_water', name: '雨水', month: 2, c: 18.73, lore: '春雨潤物，靈泉滿溢。', challenge: 'water', target: 1, quest: '承露', desc: '今日喝水達標' },
  { id: 'insects_awaken', name: '驚蟄', month: 3, c: 5.63, lore: '春雷乍動，蟄蟲甦醒。', challenge: 'bodyweight', target: 1, quest: '雷動筋骨', desc: '完成今日淬體功法' },
  { id: 'spring_equinox', name: '春分', month: 3, c: 20.646, lore: '晝夜均分，陰陽調和。', challenge: 'meals', target: 3, quest: '陰陽調和', desc: '三餐都按時用膳' },
  { id: 'clear_bright', name: '清明', month: 4, c: 4.81, lore: '天清地明，宜踏青遠行。', challenge: 'steps', target: 8000, quest: '踏青', desc: '今日走滿 8,000 步' },
  { id: 'grain_rain', name: '穀雨', month: 4, c: 20.1, lore: '雨生百穀，靈田豐收。', challenge: 'meals', target: 2, quest: '五穀養生', desc: '至少兩餐按時用膳' },
  { id: 'summer_begins', name: '立夏', month: 5, c: 5.52, lore: '夏氣始至，陽氣漸盛。', challenge: 'water', target: 1, quest: '立夏補水', desc: '今日喝水達標' },
  { id: 'grain_buds', name: '小滿', month: 5, c: 21.04, lore: '小滿不滿，修行留餘地。', challenge: 'journal', target: 1, quest: '小滿自省', desc: '寫下今日修行日誌' },
  { id: 'grain_in_ear', name: '芒種', month: 6, c: 5.678, lore: '忙著播種，也忙著流汗。', challenge: 'steps', target: 8000, quest: '芒種勤行', desc: '今日走滿 8,000 步' },
  { id: 'summer_solstice', name: '夏至', month: 6, c: 21.37, lore: '白晝最長，陽氣至極。', challenge: 'bodyweight', target: 1, quest: '至陽淬體', desc: '完成今日淬體功法' },
  { id: 'minor_heat', name: '小暑', month: 7, c: 7.108, lore: '暑氣初臨，靈泉不可斷。', challenge: 'water', target: 1, quest: '消暑靈泉', desc: '今日喝水達標' },
  { id: 'major_heat', name: '大暑', month: 7, c: 22.83, lore: '一年最熱，靜心最要緊。', challenge: 'sleep', target: 7, quest: '靜心入定', desc: '前一晚睡滿 7 小時' },
  { id: 'autumn_begins', name: '立秋', month: 8, c: 7.5, lore: '涼風至，暑氣將收。', challenge: 'steps', target: 6000, quest: '迎秋行', desc: '今日走滿 6,000 步' },
  { id: 'end_of_heat', name: '處暑', month: 8, c: 23.13, lore: '暑氣至此而止。', challenge: 'water', target: 1, quest: '潤燥', desc: '今日喝水達標' },
  { id: 'white_dew', name: '白露', month: 9, c: 7.646, lore: '露凝而白，晨行最宜。', challenge: 'steps', target: 8000, quest: '白露晨行', desc: '今日走滿 8,000 步' },
  { id: 'autumn_equinox', name: '秋分', month: 9, c: 23.042, lore: '晝夜再度均分。', challenge: 'meals', target: 3, quest: '秋分調息', desc: '三餐都按時用膳' },
  { id: 'cold_dew', name: '寒露', month: 10, c: 8.318, lore: '露氣寒冷，將凝為霜。', challenge: 'bodyweight', target: 1, quest: '寒露煉體', desc: '完成今日淬體功法' },
  { id: 'frost_descent', name: '霜降', month: 10, c: 23.438, lore: '霜降始霜，宜養根骨。', challenge: 'sleep', target: 7, quest: '養藏', desc: '前一晚睡滿 7 小時' },
  { id: 'winter_begins', name: '立冬', month: 11, c: 7.438, lore: '冬藏之始，宜養精蓄銳。', challenge: 'water', target: 1, quest: '立冬溫養', desc: '今日喝水達標' },
  { id: 'minor_snow', name: '小雪', month: 11, c: 22.36, lore: '天始降雪，修行不輟。', challenge: 'bodyweight', target: 1, quest: '雪中淬體', desc: '完成今日淬體功法' },
  { id: 'major_snow', name: '大雪', month: 12, c: 7.18, lore: '雪盛之時，閉門修心。', challenge: 'journal', target: 1, quest: '圍爐自省', desc: '寫下今日修行日誌' },
  { id: 'winter_solstice', name: '冬至', month: 12, c: 21.94, lore: '一陽來復，萬象更新。', challenge: 'steps', target: 6000, quest: '一陽來復', desc: '今日走滿 6,000 步' },
];

/** 公式已知的例外（年份-節氣 → 修正天數） */
const TERM_FIX: Record<string, number> = {
  '2019-minor_cold': -1,
  '2021-winter_solstice': -1,
  '2026-rain_water': -1,
  '2082-major_cold': 1,
  '2084-spring_equinox': 1,
  '2089-frost_descent': 1,
  '2089-winter_begins': 1,
  '2008-grain_buds': 1,
};

/** 某年某節氣的日期（YYYY-MM-DD） */
export function solarTermDate(year: number, termIndex: number): DayKey {
  const t = TERM_DEFS[termIndex];
  const y = year % 100;
  // 小寒、大寒、立春、雨水的閏年修正用前一年
  const leapBase = termIndex < 4 ? y - 1 : y;
  const day = Math.floor(y * 0.2422 + t.c) - Math.floor(leapBase / 4) + (TERM_FIX[`${year}-${t.id}`] ?? 0);
  return `${year}-${String(t.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export const SOLAR_TERMS = TERM_DEFS.map((t) => ({ id: `term_${t.id}`, name: t.name }));

const FESTIVALS: { id: string; name: string; month: number; day: number; lore: string; challenge: EventChallenge; target: number; quest: string; desc: string }[] = [
  { id: 'spring', name: '春節', month: 1, day: 1, lore: '新歲伊始，宗門同慶。', challenge: 'steps', target: 6000, quest: '新春走春', desc: '今日走滿 6,000 步' },
  { id: 'lantern', name: '元宵', month: 1, day: 15, lore: '燈火如晝，月圓人圓。', challenge: 'meals', target: 2, quest: '元宵團圓', desc: '至少兩餐按時用膳' },
  { id: 'dragon_boat', name: '端午', month: 5, day: 5, lore: '午時陽氣最盛，宜強身避疫。', challenge: 'bodyweight', target: 1, quest: '午時強身', desc: '完成今日淬體功法' },
  { id: 'qixi', name: '七夕', month: 7, day: 7, lore: '鵲橋相會，修心亦修情。', challenge: 'journal', target: 1, quest: '鵲橋寄語', desc: '寫下今日修行日誌' },
  { id: 'mid_autumn', name: '中秋', month: 8, day: 15, lore: '月華最盛，正好吐納。', challenge: 'steps', target: 8000, quest: '踏月', desc: '今日走滿 8,000 步' },
  { id: 'double_ninth', name: '重陽', month: 9, day: 9, lore: '登高望遠，延年益壽。', challenge: 'steps', target: 10000, quest: '重陽登高', desc: '今日走滿 10,000 步' },
];

export const FESTIVAL_LIST = FESTIVALS.map((f) => ({ id: `fest_${f.id}`, name: f.name }));

let lunarFmt: Intl.DateTimeFormat | null | undefined;

/** 國曆日期 → 農曆月、日（閏月回傳 leap = true）；不支援時回傳 null */
export function lunarOf(day: DayKey): { month: number; day: number; leap: boolean } | null {
  if (lunarFmt === undefined) {
    try {
      lunarFmt = new Intl.DateTimeFormat('en-US-u-ca-chinese', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
    } catch {
      lunarFmt = null;
    }
  }
  if (!lunarFmt) return null;
  const parts = lunarFmt.formatToParts(new Date(`${day}T12:00:00Z`));
  const m = parts.find((p) => p.type === 'month')?.value ?? '';
  const d = parts.find((p) => p.type === 'day')?.value ?? '';
  const month = parseInt(m, 10);
  const dd = parseInt(d, 10);
  if (!Number.isFinite(month) || !Number.isFinite(dd)) return null;
  return { month, day: dd, leap: /bis|閏/.test(m) };
}

/** 這一天的節氣或節日（同一天兩者都有時以節日優先） */
export function eventOn(day: DayKey): SeasonEvent | null {
  const lunar = lunarOf(day);
  if (lunar && !lunar.leap) {
    const f = FESTIVALS.find((x) => x.month === lunar.month && x.day === lunar.day);
    if (f) {
      return { id: `fest_${f.id}`, name: f.name, kind: 'festival', lore: f.lore, challenge: f.challenge, target: f.target, questName: f.quest, questDesc: f.desc };
    }
    // 除夕：隔天是農曆正月初一
    const next = lunarOf(addDays(day, 1));
    if (next && next.month === 1 && next.day === 1 && !next.leap) {
      return { id: 'fest_new_year_eve', name: '除夕', kind: 'festival', lore: '辭舊迎新，守歲靜心。', challenge: 'journal', target: 1, questName: '守歲回顧', questDesc: '寫下今年的修行日誌' };
    }
  }
  const year = Number(day.slice(0, 4));
  const idx = TERM_DEFS.findIndex((_, i) => solarTermDate(year, i) === day);
  if (idx >= 0) {
    const t = TERM_DEFS[idx];
    return { id: `term_${t.id}`, name: t.name, kind: 'term', lore: t.lore, challenge: t.challenge, target: t.target, questName: t.quest, questDesc: t.desc };
  }
  return null;
}

/** 從某天起（含）往後找下一個節氣或節日，最多找 40 天 */
export function nextEvent(from: DayKey): { day: DayKey; event: SeasonEvent } | null {
  for (let i = 0; i <= 40; i++) {
    const d = addDays(from, i);
    const e = eventOn(d);
    if (e) return { day: d, event: e };
  }
  return null;
}

export const EVENT_REWARD = { xp: 30, stones: 20 };

/** 全部可收集的印記（24 節氣 + 7 節日） */
export const ALL_SEALS = [
  ...SOLAR_TERMS,
  ...FESTIVAL_LIST,
  { id: 'fest_new_year_eve', name: '除夕' },
];

/** 某天所在的節氣（最近一個已經到來的節氣），用來切換洞府天象 */
export function termOf(day: DayKey): { id: string; name: string; start: DayKey; lore: string } {
  const year = Number(day.slice(0, 4));
  for (let y = year; y >= year - 1; y--) {
    for (let i = TERM_DEFS.length - 1; i >= 0; i--) {
      const d = solarTermDate(y, i);
      if (d <= day) return { id: TERM_DEFS[i].id, name: TERM_DEFS[i].name, start: d, lore: TERM_DEFS[i].lore };
    }
  }
  const t = TERM_DEFS[TERM_DEFS.length - 1];
  return { id: t.id, name: t.name, start: solarTermDate(year - 1, TERM_DEFS.length - 1), lore: t.lore };
}
