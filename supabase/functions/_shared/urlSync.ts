// 專用網址同步（v1.10 起）：捷徑只要打開一個網址，不用設定標頭或 JSON。
//   ?k=<同步金鑰>&steps=8423        今日步數
//   ?k=<同步金鑰>&e=start           體能訓練開始；結束時 e=walk｜run｜other
//   ?k=<同步金鑰>&e=bed、e=wake     睡眠模式開啟、關閉
// 回應是純文字，捷徑直接顯示就看得懂。不依賴 Deno，可在 Node 單元測試。
import { dayKeyIn, sha256Hex, syncMessage, toNumber, type SyncDb, type WorkoutType } from './sync.ts';

const KIND: Record<string, { type: WorkoutType; name: string }> = {
  walk: { type: 'walking', name: '步行' },
  run: { type: 'running', name: '跑步' },
  other: { type: 'other', name: '運動' },
};

/** 睡眠模式關閉後這麼久以內又開啟，算半夜短暫醒來，接著原本的入睡時間算 */
const WAKE_GAP_MIN = 60;
const MIN_SLEEP_MIN = 60;
const MAX_SLEEP_MIN = 14 * 60;
const MAX_WORKOUT_MIN = 360;

const text = (body: string, status = 200) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });

const minutesSince = (iso: string, now: Date) => Math.round((now.getTime() - Date.parse(iso)) / 60_000);

export async function handleUrlSync(req: Request, db: SyncDb, now = new Date(), timeZone = 'Asia/Taipei'): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'POST') return text('請用 GET。', 405);
  const q = new URL(req.url).searchParams;
  const hash = await sha256Hex((q.get('k') ?? '').trim());
  const owner = await db.findActiveToken(hash);
  if (!owner) return text('同步失敗：這個網址已經失效，請到遊戲設定重新複製。', 401);

  const at = now.toISOString();
  const day = dayKeyIn(now, timeZone);
  const base = { user_id: owner.user_id, date: day, source: 'shortcut' as const, received_at: at };
  const event = q.get('e');

  if (event === null) {
    const steps = Math.round(toNumber(q.get('steps') ?? ''));
    // 0 或空白多半是手機鎖住、沒允許讀取，不能拿來蓋掉已有的步數
    if (Number.isNaN(steps) || steps === 0) {
      return text('沒有讀到步數。請確認已允許捷徑讀取「健康」，而且手機沒有鎖住。');
    }
    if (steps < 0 || steps > 100_000) return text('同步失敗：步數不合理，沒有記錄。', 422);
    await db.upsertDailyHealth({ ...base, steps });
    await db.touchToken(hash, at);
    return text(syncMessage({ date: day, steps, walkRunKm: 0, exerciseMin: 0, sleepHours: null, workouts: [] }));
  }

  if (event === 'start') {
    await db.touchToken(hash, at, { open_at: at });
    return text('運動開始，修行順利。');
  }

  if (event === 'bed') {
    // 沒有先關閉過就再次開啟（例如白天按播放鍵測試過），一律從現在重新算
    const resumed =
      owner.sleep_at && owner.woke_at && minutesSince(owner.woke_at, now) <= WAKE_GAP_MIN && minutesSince(owner.sleep_at, now) < MAX_SLEEP_MIN;
    await db.touchToken(hash, at, { sleep_at: resumed ? owner.sleep_at : at, woke_at: null });
    return text('入定開始，好好休息。');
  }

  if (event === 'wake') {
    if (!owner.sleep_at) return text('沒有收到睡眠模式開啟的時間，請確認「開啟」的自動化有打開。', 422);
    if (owner.woke_at) return text('這段睡眠已經記錄過了。');
    const min = minutesSince(owner.sleep_at, now);
    if (min > MAX_SLEEP_MIN) {
      await db.touchToken(hash, at, { sleep_at: null });
      return text('這段時間不像一晚的睡眠，沒有記錄。', 422);
    }
    await db.touchToken(hash, at, { woke_at: at });
    if (min < MIN_SLEEP_MIN) return text('連線成功。這次不到 1 小時，沒有記錄睡眠。');
    const hours = Math.round(min / 6) / 10;
    const before = await db.getSleepHours(owner.user_id, day);
    if (hours > (before ?? 0)) await db.upsertDailyHealth({ ...base, sleep_hours: hours });
    return text(`早安，睡了 ${hours} 小時，已同步。`);
  }

  if (!Object.hasOwn(KIND, event)) return text('看不懂這個運動種類，請到遊戲重新複製網址。', 422);
  const kind = KIND[event];
  if (!owner.open_at) return text('沒有收到這次運動的開始時間，請確認「開始」的自動化有打開。', 422);
  const min = minutesSince(owner.open_at, now);
  await db.touchToken(hash, at, { open_at: null });
  if (min < 1) return text('運動不到 1 分鐘，沒有記錄。', 422);
  if (min > MAX_WORKOUT_MIN) return text('開始時間太久以前，沒有記錄。', 422);
  await db.addWorkout({
    user_id: owner.user_id,
    day,
    start_at: new Date(owner.open_at).toISOString(),
    type: kind.type,
    duration_min: min,
    distance_km: 0,
    manual: false,
    source: 'shortcut',
  });
  return text(`${kind.name} ${min} 分鐘，已同步。打開遊戲領取修為！`);
}
