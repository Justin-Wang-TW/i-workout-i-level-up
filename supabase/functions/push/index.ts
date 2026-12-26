// 推播提醒（v1.0 起）
// - GET               ：回傳 VAPID 公開金鑰（第一次呼叫時自動產生一組，存在 app_kv）
// - POST subscribe    ：網頁訂閱或更新提醒設定與目前狀態（需要登入）
// - POST unsubscribe  ：取消訂閱
// - POST test         ：立刻送一則測試通知
// - POST tick         ：資料庫排程每 5 分鐘呼叫，送出到點的提醒（需要 x-cron-secret）
import webpush from 'npm:web-push@3.6.7';
import { getUserId } from '../_shared/rest.ts';
import { dueReminders, localParts, sanitizePrefs, sanitizeState, type Reminder } from '../_shared/push.ts';

const URL_ = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/$/, '');
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? KEY;
const SITE = 'https://justin-wang-tw.github.io/i-workout-i-level-up/';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
}

function h(extra: Record<string, string> = {}): Record<string, string> {
  const r: Record<string, string> = { apikey: KEY, 'Content-Type': 'application/json', ...extra };
  if (!KEY.startsWith('sb_')) r.Authorization = `Bearer ${KEY}`;
  return r;
}

async function rest(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...h(), ...(init.headers as Record<string, string> | undefined) } });
  if (!res.ok) throw new Error(`${path.split('?')[0]} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res;
}

async function kvGet(key: string): Promise<string | null> {
  const rows = (await (await rest(`app_kv?select=value&key=eq.${key}`)).json()) as { value: string }[];
  return rows[0]?.value ?? null;
}

async function kvSet(key: string, value: string): Promise<void> {
  await rest('app_kv?on_conflict=key', {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify({ key, value }),
  });
}

let vapid: { publicKey: string; privateKey: string } | null = null;

async function getVapid(): Promise<{ publicKey: string; privateKey: string }> {
  if (vapid) return vapid;
  let pub = await kvGet('vapid_public');
  let priv = await kvGet('vapid_private');
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    await kvSet('vapid_public', k.publicKey);
    await kvSet('vapid_private', k.privateKey);
    // 兩個請求同時產生時，以先寫入的為準
    pub = await kvGet('vapid_public');
    priv = await kvGet('vapid_private');
  }
  vapid = { publicKey: pub!, privateKey: priv! };
  webpush.setVapidDetails(SITE, vapid.publicKey, vapid.privateKey);
  return vapid;
}

interface SubRow {
  endpoint: string;
  user_id: string;
  p256dh: string;
  auth: string;
  time_zone: string;
  prefs: unknown;
  state: unknown;
}

async function send(sub: SubRow, r: Reminder): Promise<'ok' | 'gone' | 'error'> {
  await getVapid();
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify({ title: r.title, body: r.body, tab: r.tab ?? 'status', tag: r.key }),
      { TTL: 3600, urgency: 'normal' },
    );
    return 'ok';
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    if (code === 404 || code === 410) return 'gone';
    console.error('push failed', code, (e as Error).message);
    return 'error';
  }
}

async function removeSub(endpoint: string): Promise<void> {
  await rest(`push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
}

async function tick(now: Date): Promise<Response> {
  const subs = (await (await rest('push_subscriptions?select=*&limit=1000')).json()) as SubRow[];
  if (subs.length === 0) return json({ ok: true, sent: 0 });

  // 今天（各自時區）有沒有收到步數；只送睡眠的日子步數是 0，不算
  const userIds = [...new Set(subs.map((s) => s.user_id))];
  const since = new Date(now.getTime() - 2 * 86400_000).toISOString().slice(0, 10);
  const health = (await (
    await rest(`daily_health?select=user_id,date&steps=gt.0&date=gte.${since}&user_id=in.(${userIds.join(',')})`)
  ).json()) as { user_id: string; date: string }[];
  const tokens = (await (await rest(`sync_tokens?select=user_id&revoked_at=is.null&user_id=in.(${userIds.join(',')})`)).json()) as {
    user_id: string;
  }[];
  const linkedUsers = new Set(tokens.map((t) => t.user_id));

  const sentRows = (await (await rest(`push_log?select=endpoint,key&sent_at=gte.${since}`)).json()) as { endpoint: string; key: string }[];
  const sent = new Set(sentRows.map((r) => `${r.endpoint}|${r.key}`));

  let count = 0;
  const log: { endpoint: string; key: string }[] = [];
  for (const sub of subs) {
    const tz = sub.time_zone || 'Asia/Taipei';
    const today = localParts(now, tz).day;
    const synced = linkedUsers.has(sub.user_id) ? health.some((x) => x.user_id === sub.user_id && x.date === today) : null;
    const due = dueReminders(now, tz, sanitizePrefs(sub.prefs), sanitizeState(sub.state), synced).filter((r) => !sent.has(`${sub.endpoint}|${r.key}`));
    // 同一次最多送 2 則，避免一次跳一堆
    for (const r of due.slice(0, 2)) {
      const res = await send(sub, r);
      if (res === 'gone') {
        await removeSub(sub.endpoint);
        break;
      }
      if (res === 'ok') count += 1;
      log.push({ endpoint: sub.endpoint, key: r.key });
    }
  }
  if (log.length) {
    await rest('push_log?on_conflict=endpoint,key', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify(log),
    });
  }
  // 清掉 3 天前的紀錄
  const old = new Date(now.getTime() - 3 * 86400_000).toISOString();
  await rest(`push_log?sent_at=lt.${old}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  return json({ ok: true, sent: count });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    if (req.method === 'GET') {
      const k = await getVapid();
      return json({ ok: true, publicKey: k.publicKey });
    }
    if (req.method !== 'POST') return json({ ok: false, error: '請用 POST' }, 405);
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = String(body.action ?? '');

    if (action === 'tick') {
      const secret = await kvGet('cron_secret');
      if (!secret || req.headers.get('x-cron-secret') !== secret) return json({ ok: false, error: 'forbidden' }, 403);
      return await tick(new Date());
    }

    const userId = await getUserId(URL_, ANON, req.headers.get('Authorization'));
    if (!userId) return json({ ok: false, error: '請先登入' }, 401);

    if (action === 'subscribe') {
      const sub = body.subscription as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | undefined;
      if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth || !/^https:\/\//.test(sub.endpoint)) {
        return json({ ok: false, error: '訂閱資料不完整' }, 400);
      }
      let tz = typeof body.timeZone === 'string' ? body.timeZone : 'Asia/Taipei';
      try {
        new Intl.DateTimeFormat('en', { timeZone: tz });
      } catch {
        tz = 'Asia/Taipei';
      }
      await rest('push_subscriptions?on_conflict=endpoint', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          endpoint: sub.endpoint,
          user_id: userId,
          p256dh: sub.keys.p256dh,
          auth: sub.keys.auth,
          time_zone: tz,
          prefs: sanitizePrefs(body.prefs),
          state: sanitizeState(body.state),
          updated_at: new Date().toISOString(),
        }),
      });
      return json({ ok: true });
    }

    const endpoint = typeof body.endpoint === 'string' ? body.endpoint : '';
    const rows = endpoint
      ? ((await (await rest(`push_subscriptions?select=*&endpoint=eq.${encodeURIComponent(endpoint)}&user_id=eq.${userId}`)).json()) as SubRow[])
      : [];

    if (action === 'unsubscribe') {
      if (rows[0]) await removeSub(rows[0].endpoint);
      return json({ ok: true });
    }
    if (action === 'test') {
      if (!rows[0]) return json({ ok: false, error: '找不到這支手機的訂閱，請重新開啟提醒' }, 404);
      const r = await send(rows[0], { key: `test-${Date.now()}`, title: '傳音符已生效', body: '之後喝水、用膳、歷練歸來都會在這裡提醒你。', tab: 'settings' });
      if (r === 'gone') await removeSub(rows[0].endpoint);
      return json({ ok: r === 'ok', error: r === 'ok' ? undefined : '推播服務拒絕了這則通知，請關閉再開啟提醒' });
    }
    return json({ ok: false, error: '未知的動作' }, 400);
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: '伺服器錯誤' }, 500);
  }
});
