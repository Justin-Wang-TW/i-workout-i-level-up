// 推播提醒的排程邏輯（v1.0 起）：純函式，可在 Node 單元測試。
// 每 5 分鐘由資料庫排程（pg_cron）呼叫一次 push 函式，函式用這裡的規則決定要送哪些提醒。

export interface PushPrefs {
  water: boolean;
  waterTimes: string[];
  meals: boolean;
  sync: boolean;
  expedition: boolean;
  boss: boolean;
}

/** 網頁回報的目前狀態，用來跳過已經做完的事 */
export interface PushState {
  /** 回報時的日期（使用者時區） */
  day?: string;
  waterDone?: boolean;
  meals?: string[];
  expeditionEnd?: string | null;
  bossAlive?: boolean;
  /** 已連結捷徑 */
  linked?: boolean;
}

export interface Reminder {
  /** 去重用；同一個 key 只送一次 */
  key: string;
  title: string;
  body: string;
  /** 點通知後打開的分頁 */
  tab?: string;
}

export const MEAL_REMINDERS = [
  { id: 'breakfast', time: '08:00', title: '辰時早膳', body: '早膳時辰到了，吃完記得到遊戲打卡（08:00–09:00）。' },
  { id: 'lunch', time: '11:30', title: '午時午膳', body: '午膳時辰到了，吃完記得到遊戲打卡（11:30–12:30）。' },
  { id: 'dinner', time: '18:00', title: '酉時晚膳', body: '晚膳時辰到了，吃完記得到遊戲打卡（18:00–19:00）。' },
];

/** 捷徑在 18:00 同步過，19:00 還沒收到今天的資料就提醒 */
export const SYNC_CHECK_TIME = '19:00';
/** 週日晚上提醒首領還沒打倒 */
export const BOSS_CHECK = { weekday: 6, time: '19:30' };
/** 排程每 5 分鐘一次；在指定時間後這麼多分鐘內都算「到點」 */
export const WINDOW_MIN = 20;

export function localParts(now: Date, timeZone: string): { day: string; minutes: number; weekday: number } {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  });
  const p = Object.fromEntries(f.formatToParts(now).map((x) => [x.type, x.value]));
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(String(p.weekday));
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute), weekday };
}

export function toMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (h > 23 || mm > 59) return null;
  return h * 60 + mm;
}

function inWindow(nowMin: number, hhmm: string): boolean {
  const t = toMinutes(hhmm);
  return t !== null && nowMin >= t && nowMin < t + WINDOW_MIN;
}

/**
 * 算出現在該送的提醒（還沒去重）。
 * @param syncedToday 今天雲端是否已有捷徑資料；null = 不知道（未連結捷徑）
 */
export function dueReminders(
  now: Date,
  timeZone: string,
  prefs: PushPrefs,
  state: PushState,
  syncedToday: boolean | null,
): Reminder[] {
  const { day, minutes, weekday } = localParts(now, timeZone);
  const fresh = state.day === day;
  const out: Reminder[] = [];

  if (prefs.water && !(fresh && state.waterDone)) {
    for (const t of prefs.waterTimes.slice(0, 8)) {
      if (inWindow(minutes, t)) {
        out.push({ key: `water-${t}@${day}`, title: '飲一杯靈泉', body: '修士也要記得喝水，喝完到洞府按「飲一杯」。', tab: 'status' });
      }
    }
  }

  if (prefs.meals) {
    const done = fresh ? state.meals ?? [] : [];
    for (const m of MEAL_REMINDERS) {
      if (!done.includes(m.id) && inWindow(minutes, m.time)) {
        out.push({ key: `meal-${m.id}@${day}`, title: m.title, body: m.body, tab: 'status' });
      }
    }
  }

  if (prefs.sync && syncedToday === false && inWindow(minutes, SYNC_CHECK_TIME)) {
    out.push({
      key: `sync@${day}`,
      title: '靈脈今日未通',
      body: '捷徑今天還沒把步數送上來。打開「捷徑」App 執行一次，或到遊戲設定看同步健檢。',
      tab: 'settings',
    });
  }

  if (prefs.expedition && state.expeditionEnd) {
    const end = Date.parse(state.expeditionEnd);
    if (Number.isFinite(end) && end <= now.getTime() && now.getTime() - end < 6 * 3600_000) {
      out.push({ key: `exp-${state.expeditionEnd}`, title: '歷練歸來', body: '你的修士帶著靈石和靈草回來了，到「修行 › 歷練」收下吧。', tab: 'path' });
    }
  }

  if (prefs.boss && state.bossAlive && weekday === BOSS_CHECK.weekday && inWindow(minutes, BOSS_CHECK.time)) {
    out.push({ key: `boss@${day}`, title: '秘境首領未除', body: '本週首領今晚子時就會離開，再走一段路或做一次淬體就能打倒它！', tab: 'path' });
  }

  return out;
}

export function sanitizePrefs(raw: unknown): PushPrefs {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const times = Array.isArray(r.waterTimes) ? r.waterTimes.filter((t): t is string => typeof t === 'string' && toMinutes(t) !== null) : [];
  return {
    water: r.water !== false,
    waterTimes: times.slice(0, 8),
    meals: r.meals !== false,
    sync: r.sync !== false,
    expedition: r.expedition !== false,
    boss: r.boss !== false,
  };
}

export function sanitizeState(raw: unknown): PushState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    day: typeof r.day === 'string' ? r.day.slice(0, 10) : undefined,
    waterDone: r.waterDone === true,
    meals: Array.isArray(r.meals) ? r.meals.filter((m): m is string => typeof m === 'string').slice(0, 3) : [],
    expeditionEnd: typeof r.expeditionEnd === 'string' ? r.expeditionEnd.slice(0, 40) : null,
    bossAlive: r.bossAlive === true,
    linked: r.linked === true,
  };
}
