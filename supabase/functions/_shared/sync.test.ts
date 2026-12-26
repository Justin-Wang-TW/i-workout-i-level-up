import { describe, expect, it } from 'vitest';
import { parseSleep, parseWhen } from './healthText.ts';
import { handleUrlSync } from './urlSync.ts';
import {
  classifyWorkout,
  handleCreateToken,
  handleSync,
  parseSyncPayload,
  sha256Hex,
  toNumber,
  type DailyHealthRow,
  type SyncDb,
  type WorkoutRow,
} from './sync.ts';

// 台北 2026-11-24 23:30
const NOW = new Date('2026-11-24T15:30:00Z');

function memoryDb() {
  const tokens: { user_id: string; token_hash: string; revoked_at: string | null; last_used_at?: string; open_at?: string | null; sleep_at?: string | null; woke_at?: string | null }[] = [];
  const health = new Map<string, DailyHealthRow>();
  let workouts: WorkoutRow[] = [];
  const db: SyncDb = {
    async findActiveToken(h) {
      const t = tokens.find((x) => x.token_hash === h && !x.revoked_at);
      return t ? { user_id: t.user_id, open_at: t.open_at, sleep_at: t.sleep_at, woke_at: t.woke_at } : null;
    },
    async touchToken(h, at, patch = {}) {
      const t = tokens.find((x) => x.token_hash === h);
      if (t) Object.assign(t, { last_used_at: at }, patch);
    },
    async upsertDailyHealth(row) {
      const key = `${row.user_id}|${row.date}`;
      health.set(key, { ...health.get(key), ...row });
    },
    async getSleepHours(userId, day) {
      return health.get(`${userId}|${day}`)?.sleep_hours ?? null;
    },
    async addWorkout(row) {
      workouts = workouts.filter((w) => !(w.user_id === row.user_id && w.start_at === row.start_at && w.type === row.type)).concat(row);
    },
    async replaceShortcutWorkouts(userId, day, rows) {
      workouts = workouts.filter((w) => !(w.user_id === userId && w.day === day && w.source === 'shortcut')).concat(rows);
    },
    async revokeTokens(userId, at) {
      for (const t of tokens) if (t.user_id === userId && !t.revoked_at) t.revoked_at = at;
    },
    async insertToken(userId, h) {
      tokens.push({ user_id: userId, token_hash: h, revoked_at: null });
    },
  };
  return { db, tokens, health, get workouts() { return workouts; } };
}

function post(body: unknown, token?: string): Request {
  return new Request('https://x.supabase.co/functions/v1/sync-health', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { 'x-sync-token': token } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

async function makeToken(m: ReturnType<typeof memoryDb>, user = 'u1'): Promise<string> {
  const res = await handleCreateToken(user, m.db, NOW);
  const j = (await res.json()) as { token: string };
  return j.token;
}

describe('解析捷徑資料', () => {
  it('數字字串、千分位、單位都能解析', () => {
    expect(toNumber('8,423')).toBe(8423);
    expect(toNumber('5.2 公里')).toBe(5.2);
    expect(toNumber(12)).toBe(12);
    expect(Number.isNaN(toNumber('abc'))).toBe(true);
  });

  it('運動類型分類', () => {
    expect(classifyWorkout('Outdoor Run')).toBe('running');
    expect(classifyWorkout('戶外步行')).toBe('walking');
    expect(classifyWorkout('瑜伽')).toBe('other');
  });

  it('日期格式與範圍', () => {
    expect(parseSyncPayload({ date: '2026/11/24', steps: 1 }, NOW).ok).toBe(true);
    expect(parseSyncPayload({ date: '2026-11-26', steps: 1 }, NOW).ok).toBe(false);
    expect(parseSyncPayload({ date: '2026-11-10', steps: 1 }, NOW).ok).toBe(false);
    const noDate = parseSyncPayload({ steps: 1 }, NOW);
    expect(noDate.ok && noDate.data.date).toBe('2026-11-24');
  });

  it('不合理數值拒收', () => {
    expect(parseSyncPayload({ steps: 200000 }, NOW).ok).toBe(false);
    expect(parseSyncPayload({ steps: -5 }, NOW).ok).toBe(false);
  });

  it('健康沒有資料時送來的空值當作 0（例如沒戴 Apple Watch）', () => {
    const r = parseSyncPayload({ steps: '6,512', walkRunKm: '4.3', exerciseMin: '' }, NOW);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.steps).toBe(6512);
      expect(r.data.exerciseMin).toBe(0);
    }
    expect(parseSyncPayload({ steps: null, walkRunKm: ' ', exerciseMin: null }, NOW).ok).toBe(true);
  });

  it('錯誤訊息附上收到的值，方便檢查欄位是否對錯', () => {
    const r = parseSyncPayload({ steps: 1, exerciseMin: 8321 }, NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.includes('8321')).toBe(true);
  });

  it('距離若是公尺會換算成公里', () => {
    const r = parseSyncPayload({ steps: 1, walkRunKm: 5200 }, NOW);
    expect(r.ok && r.data.walkRunKm).toBe(5.2);
  });

  it('簡易版只送運動分鐘時，產生一筆當日運動', () => {
    const r = parseSyncPayload({ steps: 9000, walkRunKm: 6.1, exerciseMin: 42 }, NOW);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.workouts.length).toBe(1);
      expect(r.data.workouts[0].durationMin).toBe(42);
      expect(r.data.workouts[0].type).toBe('walking');
    }
  });
});

describe('sync-health', () => {
  it('沒有金鑰或金鑰錯誤 → 401', async () => {
    const m = memoryDb();
    expect((await handleSync(post({ steps: 1 }), m.db, NOW)).status).toBe(401);
    expect((await handleSync(post({ steps: 1 }, 'iwlu_wrong'), m.db, NOW)).status).toBe(401);
  });

  it('正確金鑰寫入資料，並回傳給捷徑顯示的訊息', async () => {
    const m = memoryDb();
    const token = await makeToken(m);
    const res = await handleSync(post({ date: '2026-11-24', steps: '8,423', walkRunKm: 5.2, exerciseMin: 34 }, token), m.db, NOW);
    expect(res.status).toBe(200);
    const j = (await res.json()) as { message: string };
    expect(j.message.includes('8,423 步')).toBe(true);
    expect(j.message.includes('已達揮汗門檻')).toBe(true);
    expect(m.health.get('u1|2026-11-24')?.steps).toBe(8423);
    expect(m.workouts.length).toBe(1);
  });

  it('同一天重送會覆寫，不會重複', async () => {
    const m = memoryDb();
    const token = await makeToken(m);
    await handleSync(post({ steps: 5000, exerciseMin: 20 }, token), m.db, NOW);
    await handleSync(post({ steps: 9000, exerciseMin: 35 }, token), m.db, NOW);
    expect(m.health.get('u1|2026-11-24')?.steps).toBe(9000);
    expect(m.workouts.length).toBe(1);
    expect(m.workouts[0].duration_min).toBe(35);
  });

  it('重新產生金鑰後，舊金鑰失效', async () => {
    const m = memoryDb();
    const oldToken = await makeToken(m);
    const newToken = await makeToken(m);
    expect((await handleSync(post({ steps: 1 }, oldToken), m.db, NOW)).status).toBe(401);
    expect((await handleSync(post({ steps: 1 }, newToken), m.db, NOW)).status).toBe(200);
  });

  it('金鑰只存雜湊值', async () => {
    const m = memoryDb();
    const token = await makeToken(m);
    expect(m.tokens[0].token_hash).toBe(await sha256Hex(token));
    expect(token.startsWith('iwlu_')).toBe(true);
  });

  it('內容不是 JSON → 400', async () => {
    const m = memoryDb();
    const token = await makeToken(m);
    expect((await handleSync(post('not json', token), m.db, NOW)).status).toBe(400);
  });
});

describe('專用網址同步', () => {
  const open = (m: ReturnType<typeof memoryDb>, k: string, rest: string, now = NOW) =>
    handleUrlSync(new Request(`https://x.supabase.co/functions/v1/sync-health?k=${k}${rest}`), m.db, now);
  const at = (iso: string) => new Date(iso);

  it('網址後面接上步數就能同步，保留同一天的其他資料', async () => {
    const m = memoryDb();
    const k = await makeToken(m);
    await handleSync(post({ steps: 5000, walkRunKm: 3.2, exerciseMin: 20 }, k), m.db, NOW);
    const res = await open(m, k, '&steps=8,423');
    expect(res.status).toBe(200);
    const said = await res.text();
    expect(said).toContain('已同步・8,423 步');
    expect(m.health.get('u1|2026-11-24')).toMatchObject({ steps: 8423, walk_run_km: 3.2 });
    expect(m.workouts.length).toBe(1);
  });

  it('讀不到步數時不會蓋掉已有的數字', async () => {
    const m = memoryDb();
    const k = await makeToken(m);
    await open(m, k, '&steps=6000.4');
    for (const s of ['&steps=', '&steps=0', '']) expect(await (await open(m, k, s)).text()).toContain('沒有讀到步數');
    expect(m.health.get('u1|2026-11-24')?.steps).toBe(6000);
    expect((await open(m, k, '&steps=200000')).status).toBe(422);
  });

  it('網址錯誤或重新產生後失效', async () => {
    const m = memoryDb();
    const k = await makeToken(m);
    expect((await open(m, 'iwlu_wrong', '&steps=1')).status).toBe(401);
    expect((await open(m, '', '&steps=1')).status).toBe(401);
    await makeToken(m);
    expect((await open(m, k, '&steps=1')).status).toBe(401);
  });

  it('體能訓練：開始到結束算出分鐘數，同一次不會重複記', async () => {
    const m = memoryDb();
    const k = await makeToken(m);
    expect((await open(m, k, '&e=run')).status).toBe(422);
    await open(m, k, '&e=start', at('2026-11-24T10:00:00Z'));
    expect(await (await open(m, k, '&e=run', at('2026-11-24T10:34:00Z'))).text()).toContain('跑步 34 分鐘');
    expect(m.workouts).toMatchObject([{ type: 'running', duration_min: 34, day: '2026-11-24' }]);
    expect((await open(m, k, '&e=run', at('2026-11-24T10:35:00Z'))).status).toBe(422);
    expect((await open(m, k, '&e=toString')).status).toBe(422);
    expect(m.workouts.length).toBe(1);
  });

  it('睡眠：半夜醒來接著算，記在起床那天，午睡不會蓋掉', async () => {
    const m = memoryDb();
    const k = await makeToken(m);
    await open(m, k, '&e=bed', at('2026-11-24T15:00:00Z')); // 台北 23:00
    await open(m, k, '&e=wake', at('2026-11-24T19:00:00Z')); // 03:00
    await open(m, k, '&e=bed', at('2026-11-24T19:10:00Z'));
    expect(await (await open(m, k, '&e=wake', at('2026-11-24T22:30:00Z'))).text()).toContain('7.5 小時');
    expect(m.health.get('u1|2026-11-25')?.sleep_hours).toBe(7.5);
    await open(m, k, '&e=bed', at('2026-11-25T05:00:00Z'));
    await open(m, k, '&e=wake', at('2026-11-25T06:30:00Z'));
    expect(m.health.get('u1|2026-11-25')?.sleep_hours).toBe(7.5);
    expect(m.health.get('u1|2026-11-25')?.steps).toBeUndefined();
  });

  it('睡眠：白天測試過播放鍵，不影響當晚的時數', async () => {
    const m = memoryDb();
    const k = await makeToken(m);
    await open(m, k, '&e=bed', at('2026-11-24T06:00:00Z')); // 台北 14:00 測試
    expect(await (await open(m, k, '&e=wake', at('2026-11-24T06:01:00Z'))).text()).toContain('連線成功');
    await open(m, k, '&e=bed', at('2026-11-24T08:00:00Z')); // 16:00 只測試開啟
    await open(m, k, '&e=bed', at('2026-11-24T15:00:00Z')); // 23:00 真的睡
    await open(m, k, '&e=wake', at('2026-11-24T22:00:00Z')); // 06:00
    expect(m.health.get('u1|2026-11-25')?.sleep_hours).toBe(7);
    expect(await (await open(m, k, '&e=wake', at('2026-11-25T02:00:00Z'))).text()).toContain('已經記錄過');
    expect(m.health.get('u1|2026-11-25')?.sleep_hours).toBe(7);
  });
});

describe('一個捷徑送全部', () => {
  const NOON = new Date('2026-12-26T14:00:00Z'); // 台北 22:00
  const line = (a: string, b: string, k: string) => `2026-12-${a}:00+08:00|2026-12-${b}:00+08:00|${k}`;
  const send = (m: ReturnType<typeof memoryDb>, k: string, body: unknown) =>
    handleUrlSync(
      new Request(`https://x.supabase.co/functions/v1/sync-health?k=${k}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }),
      m.db,
      NOON,
    );

  it('日期格式', () => {
    expect(parseWhen('2026-12-26T06:30:00+08:00')).toBe(Date.UTC(2026, 11, 25, 22, 30));
    expect(parseWhen('2026-12-26T06:30:00+0800')).toBe(Date.UTC(2026, 11, 25, 22, 30));
    expect(parseWhen('2026年12月25日 晚上11:02')).toBe(Date.UTC(2026, 11, 25, 15, 2));
    expect(parseWhen('2026/12/26 上午12:05')).toBe(Date.UTC(2026, 11, 25, 16, 5));
    expect(parseWhen('2026-12-26')).toBeNull();
  });

  it('睡眠：扣掉清醒、重疊只算一次；只有臥床時用臥床', () => {
    const night = [
      line('25T22:50', '26T07:00', '臥床'),
      line('25T23:00', '26T02:00', '核心'),
      line('26T02:00', '26T02:20', '清醒'),
      line('26T02:20', '26T06:50', '快速動眼期'),
      line('26T02:20', '26T06:50', '睡眠中'),
      line('26T13:00', '26T13:40', '核心'),
    ];
    expect(parseSleep(night.join('\n'), NOON, 'Asia/Taipei').hours).toEqual({ '2026-12-26': 7.5 });
    expect(parseSleep([line('25T23:00', '26T06:00', '在床上')], NOON, 'Asia/Taipei').hours).toEqual({ '2026-12-26': 7 });
  });

  it('三種資料一起寫入，重送不重複', async () => {
    const m = memoryDb();
    const k = await makeToken(m);
    const body = {
      steps: '9,000',
      sleep: line('25T23:00', '26T06:30', '睡眠中'),
      workouts: [line('26T07:10', '26T07:40', '戶外跑步'), line('26T07:10', '26T07:40', '跑步'), line('25T19:00', '25T19:35', '游泳'), '亂寫'].join('\n'),
    };
    const said = await (await send(m, k, body)).text();
    expect(said).toContain('12/26 已同步・9,000 步・睡眠 7.5 小時・戶外跑步 30 分鐘');
    expect(said).toContain('1 行看不懂，例如：亂寫');
    await send(m, k, body);
    expect(m.health.get('u1|2026-12-26')).toMatchObject({ steps: 9000, sleep_hours: 7.5 });
    expect(m.workouts.map((w) => [w.day, w.type, w.duration_min])).toEqual([
      ['2026-12-25', 'other', 35],
      ['2026-12-26', 'running', 30],
    ]);
  });

  it('讀不到資料時不蓋掉已有的數字，也不寫入', async () => {
    const m = memoryDb();
    const k = await makeToken(m);
    await send(m, k, { steps: 5000, sleep: line('25T23:00', '26T06:30', '核心') });
    expect(await (await send(m, k, { steps: '', sleep: '', workouts: '' })).text()).toContain('沒有讀到健康資料');
    expect(await (await send(m, k, { steps: 5100, sleep: line('26T02:00', '26T06:30', '核心') })).text()).toContain('已同步・5,100 步');
    expect(m.health.get('u1|2026-12-26')).toMatchObject({ steps: 5100, sleep_hours: 7.5 });
    expect((await send(m, k, 'steps=1')).status).toBe(400);
    expect((await send(m, k, { steps: 200000 })).status).toBe(422);
    expect((await send(m, 'iwlu_wrong', { steps: 1 })).status).toBe(401);
  });
});
