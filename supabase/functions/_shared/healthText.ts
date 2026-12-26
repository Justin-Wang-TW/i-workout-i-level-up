// 一個捷徑送全部（v1.12 起）：睡眠與體能訓練是多行文字，每行「開始日期|結束日期|種類」。
// 捷徑只負責把健康樣本列出來，合併、去重、換算都在這裡做。不依賴 Deno，可在 Node 單元測試。
import { classifyWorkout, dayKeyIn, type WorkoutType } from './sync.ts';

const MINUTE = 60_000;
const DAY = 86_400_000;
/** 兩段睡眠相隔不到這麼久，算同一晚 */
const NIGHT_GAP = 120 * MINUTE;
const MAX_LINES = 400;

/** 日期盡量寬鬆：ISO 8601，或「2026/12/26 下午11:02」這類中文格式；沒寫時區就當台灣時間 */
export function parseWhen(raw: string): number | null {
  const s = raw.trim();
  if (/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:?\d\d)$/.test(s)) {
    const t = Date.parse(s.replace(/([+-]\d\d)(\d\d)$/, '$1:$2'));
    return Number.isNaN(t) ? null : t;
  }
  const m = s.match(/(\d{4})\s*[-/年.]\s*(\d{1,2})\s*[-/月.]\s*(\d{1,2})([^\d]*)(\d{1,2}):(\d\d)(?::(\d\d))?\s*(AM|PM)?/i);
  if (!m) return null;
  const half = `${m[4]}${m[8] ?? ''}`.toUpperCase();
  let hour = Number(m[5]);
  if (/下午|晚上|PM/.test(half) && hour < 12) hour += 12;
  if (/上午|凌晨|清晨|早上|AM/.test(half) && hour === 12) hour = 0;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), hour - 8, Number(m[6]), Number(m[7] ?? 0));
}

interface Span {
  from: number;
  to: number;
  label: string;
}

function parseSpans(raw: unknown, now: Date): { spans: Span[]; bad: string[] } {
  const joined = Array.isArray(raw) ? raw.filter((x) => typeof x === 'string').join('\n') : typeof raw === 'string' ? raw : '';
  const spans: Span[] = [];
  const bad: string[] = [];
  const lines = joined.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines.slice(-MAX_LINES)) {
    const fields = line.split('|').map((f) => f.trim());
    const times = fields.map(parseWhen);
    const [from, to] = times.filter((t): t is number => t !== null);
    if (from === undefined || to === undefined || to <= from || to - from > DAY || to > now.getTime() + 10 * MINUTE) {
      bad.push(line.slice(0, 60));
      continue;
    }
    spans.push({ from, to, label: fields.filter((f, i) => f && times[i] === null).join(' ') });
  }
  return { spans: spans.sort((a, b) => a.from - b.from), bad };
}

const AWAKE = /清醒|醒著|awake/i;
const IN_BED = /臥床|在床|床上|in ?bed/i;

/**
 * 每天的睡眠時數，歸在起床那天。重疊的來源只算一次；
 * 沒有 Apple Watch 時只有「臥床」，就用臥床時間。
 */
export function parseSleep(raw: unknown, now: Date, timeZone: string): { hours: Record<string, number>; bad: string[] } {
  const { spans, bad } = parseSpans(raw, now);
  const asleep = spans.filter((s) => !AWAKE.test(s.label) && !IN_BED.test(s.label));
  const used = asleep.length > 0 ? asleep : spans.filter((s) => IN_BED.test(s.label));
  const nights: { to: number; ms: number }[] = [];
  for (const s of used) {
    const last = nights.at(-1);
    if (last && s.from - last.to < NIGHT_GAP) {
      last.ms += Math.max(0, s.to - Math.max(s.from, last.to));
      last.to = Math.max(last.to, s.to);
    } else {
      nights.push({ to: s.to, ms: s.to - s.from });
    }
  }
  const hours: Record<string, number> = {};
  for (const n of nights) {
    const min = n.ms / MINUTE;
    if (min < 60 || min > 14 * 60) continue;
    const day = dayKeyIn(new Date(n.to), timeZone);
    hours[day] = Math.max(hours[day] ?? 0, Math.round(min / 6) / 10);
  }
  return { hours, bad };
}

export interface ParsedWorkout {
  day: string;
  start: string;
  type: WorkoutType;
  label: string;
  minutes: number;
}

export function parseWorkouts(raw: unknown, now: Date, timeZone: string): { workouts: ParsedWorkout[]; bad: string[] } {
  const { spans, bad } = parseSpans(raw, now);
  const workouts: ParsedWorkout[] = [];
  for (const s of spans) {
    const minutes = Math.round((s.to - s.from) / MINUTE);
    if (minutes < 1 || minutes > 600) continue;
    const start = new Date(s.from).toISOString();
    const type = classifyWorkout(s.label);
    // 同一次運動可能被兩個 App 各記一筆
    if (workouts.some((w) => w.type === type && Math.abs(Date.parse(w.start) - s.from) < MINUTE)) continue;
    workouts.push({ day: dayKeyIn(new Date(s.from), timeZone), start, type, label: s.label || '運動', minutes });
  }
  return { workouts, bad };
}
