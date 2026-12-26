// 與 Supabase 溝通的精簡用戶端（不需額外套件）。
// 網址與公開金鑰在建置時由環境變數帶入：VITE_SUPABASE_URL、VITE_SUPABASE_ANON_KEY。

// 未設定時使用正式專案（anon 為公開金鑰，受 RLS 保護，可放在前端）。
const DEFAULT_URL = 'https://mkpiijqcwfjazdxxqbti.supabase.co';
const DEFAULT_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1rcGlpanFjd2ZqYXpkeHhxYnRpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU1NjQ0MjMsImV4cCI6MjExMTE0MDQyM30.3GZRSQ656G2of03KhRLRrV4Vf91oq0Ow6RQQaepHzaM';
const URL_ = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) || DEFAULT_URL).replace(/\/$/, '');
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || DEFAULT_KEY;
const SESSION_KEY = 'iwlu-cloud-session';
const SYNC_KEY = 'iwlu-sync-key';

export const SHORTCUT_NAME = '我運動我升級同步';

export function isCloudConfigured(): boolean {
  return (URL_.startsWith('https://') || URL_.startsWith('http://localhost')) && KEY.length > 20;
}

export type SyncEvent = 'bed' | 'wake' | 'start' | 'walk' | 'run' | 'other';

/** 貼進捷徑的專用網址。步數用的以「steps=」結尾，捷徑把數字接在後面就好 */
export function syncUrl(token: string, use: 'steps' | SyncEvent): string {
  return `${URL_}/functions/v1/sync-health?k=${encodeURIComponent(token)}&${use === 'steps' ? 'steps=' : `e=${use}`}`;
}

interface Session {
  access_token: string;
  refresh_token: string;
  expires_at: number; // 秒
  user_id: string;
}

function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function saveSession(s: Session | null): void {
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* 忽略 */
  }
}

interface AuthResponse {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  expires_at?: number;
  user?: { id: string };
  msg?: string;
  error_description?: string;
  message?: string;
}

function toSession(r: AuthResponse): Session {
  if (!r.access_token || !r.refresh_token || !r.user?.id) {
    throw new Error(r.msg || r.error_description || r.message || '登入失敗');
  }
  return {
    access_token: r.access_token,
    refresh_token: r.refresh_token,
    expires_at: r.expires_at ?? Math.floor(Date.now() / 1000) + (r.expires_in ?? 3600),
    user_id: r.user.id,
  };
}

async function authPost(path: string, body: unknown): Promise<AuthResponse> {
  let res: Response;
  try {
    res = await fetch(`${URL_}/auth/v1/${path}`, {
      method: 'POST',
      headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('連不上雲端，請確認網路後再試');
  }
  const data = (await res.json().catch(() => ({}))) as AuthResponse;
  if (!res.ok) {
    const text = data.msg || data.error_description || data.message || `HTTP ${res.status}`;
    if (/anonymous/i.test(text)) throw new Error('雲端尚未開啟「匿名登入」（Supabase › Authentication › Sign In / Providers › Allow anonymous sign-ins）');
    throw new Error(text);
  }
  return data;
}

/** 取得有效的登入狀態：沒有就匿名註冊，快過期就換發 */
export async function ensureSession(): Promise<Session> {
  const now = Math.floor(Date.now() / 1000);
  const s = loadSession();
  if (s && s.expires_at - 60 > now) return s;
  if (s) {
    try {
      const refreshed = toSession(await authPost('token?grant_type=refresh_token', { refresh_token: s.refresh_token }));
      saveSession(refreshed);
      return refreshed;
    } catch {
      // 換發失敗（例如很久沒用）→ 重新匿名登入；需重新產生同步金鑰
      saveSession(null);
      throw new Error('登入已失效，請到設定重新產生網址並更新捷徑');
    }
  }
  const created = toSession(await authPost('signup', { data: {} }));
  saveSession(created);
  return created;
}

export function hasSession(): boolean {
  return loadSession() !== null;
}

export function resetSession(): void {
  saveSession(null);
}

async function authed(path: string, init: RequestInit = {}, accessToken?: string): Promise<Response> {
  const token = accessToken ?? (await ensureSession()).access_token;
  try {
    return await fetch(`${URL_}${path}`, {
      ...init,
      headers: { apikey: KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) },
    });
  } catch {
    throw new Error('連不上雲端，請確認網路後再試');
  }
}

/** 這支裝置存的同步金鑰。只存在本機，不進存檔與雲端備份；換了帳號就不再使用 */
export function loadSyncKey(): string | null {
  try {
    const k = JSON.parse(localStorage.getItem(SYNC_KEY) ?? 'null') as { token: string; user_id: string } | null;
    return k && k.user_id === loadSession()?.user_id ? k.token : null;
  } catch {
    return null;
  }
}

/** 產生新的同步金鑰（舊的會失效），並存在這支裝置，之後可以再複製網址 */
export async function createSyncToken(): Promise<string> {
  const res = await authed('/functions/v1/create-sync-token', { method: 'POST', body: '{}' });
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; token?: string; error?: string };
  if (!res.ok || !data.token) throw new Error(data.error || `產生金鑰失敗（HTTP ${res.status}）`);
  try {
    localStorage.setItem(SYNC_KEY, JSON.stringify({ token: data.token, user_id: loadSession()?.user_id }));
  } catch {
    /* 存不下來時，這次畫面上仍可複製 */
  }
  return data.token;
}

export interface CloudDailyRow {
  date: string;
  steps: number;
  walk_run_km: number;
  exercise_min: number;
  received_at: string;
  /** v1.0 起；資料表還沒更新時沒有這欄 */
  sleep_hours?: number | null;
}

export interface CloudWorkoutRow {
  day: string;
  start_at: string;
  type: 'walking' | 'running' | 'other';
  duration_min: number;
  distance_km: number;
  manual: boolean;
}

/** 讀取某日之後的同步資料（Row Level Security 保證只拿到自己的） */
export async function fetchHealth(fromDay: string): Promise<{ daily: CloudDailyRow[]; workouts: CloudWorkoutRow[] }> {
  const cols = 'date,steps,walk_run_km,exercise_min,received_at';
  let [d, w] = await Promise.all([
    authed(`/rest/v1/daily_health?select=${cols},sleep_hours&date=gte.${fromDay}&order=date.asc`),
    authed(`/rest/v1/workouts?select=day,start_at,type,duration_min,distance_km,manual&day=gte.${fromDay}&order=start_at.asc`),
  ]);
  // 雲端資料表還沒有睡眠欄位（尚未執行 v1.0 更新）時，改用舊欄位
  if (d.status === 400) d = await authed(`/rest/v1/daily_health?select=${cols}&date=gte.${fromDay}&order=date.asc`);
  if (!d.ok || !w.ok) throw new Error(`讀取同步資料失敗（HTTP ${d.ok ? w.status : d.status}）`);
  return { daily: (await d.json()) as CloudDailyRow[], workouts: (await w.json()) as CloudWorkoutRow[] };
}

export type MealPhotoMode = 'photo' | 'label';

export interface MealAnalysis {
  ok: boolean;
  /** AI 估算結果（ok 時才有） */
  estimate?: unknown;
  /** 營養標示：每包裝份數 */
  servingsPerPackage?: number;
  /** no_ai = 雲端尚未設定 AI 金鑰；limit = 今日次數已用完 */
  code?: 'no_ai' | 'limit' | 'bad_image' | 'error';
  error?: string;
  remaining?: number;
}

/** 把照片送到雲端由 AI 估算熱量與營養素（照片不會被儲存） */
export async function analyzeMeal(imageBase64: string, mediaType: string, mode: MealPhotoMode, hint: string): Promise<MealAnalysis> {
  if (!isCloudConfigured()) return { ok: false, code: 'no_ai', error: '雲端尚未設定' };
  const res = await authed('/functions/v1/analyze-meal', {
    method: 'POST',
    body: JSON.stringify({ image: imageBase64, mediaType, mode, hint: hint.slice(0, 200) }),
  });
  const data = (await res.json().catch(() => ({}))) as MealAnalysis;
  if (res.status === 404) return { ok: false, code: 'no_ai', error: 'AI 辨識功能尚未啟用' };
  if (!res.ok || !data.ok) return { ok: false, code: data.code ?? 'error', error: data.error || `辨識失敗（HTTP ${res.status}）` };
  return data;
}

// ───────── 雲端存檔與帳號（v1.0 起） ─────────

/** 雲端資料表還沒建立（v1.0 的雲端更新尚未執行） */
export class CloudNotReadyError extends Error {
  constructor() {
    super('雲端存檔尚未啟用（需要先執行一次雲端更新）');
  }
}

async function failText(res: Response): Promise<string> {
  const data = (await res.json().catch(() => ({}))) as { message?: string; msg?: string; error_description?: string; code?: string };
  return data.msg || data.message || data.error_description || `HTTP ${res.status}`;
}

function notReady(res: Response, text: string): boolean {
  return res.status === 404 || /PGRST20|42P01|does not exist|schema cache/i.test(text);
}

export interface CloudSaveMeta {
  updated_at: string;
  device_id: string | null;
}

/** 只讀雲端存檔的時間與裝置（不下載整份） */
export async function fetchSaveMeta(): Promise<CloudSaveMeta | null> {
  const res = await authed('/rest/v1/saves?select=updated_at,device_id');
  if (!res.ok) {
    const t = await failText(res);
    if (notReady(res, t)) throw new CloudNotReadyError();
    throw new Error(`讀取雲端存檔失敗：${t}`);
  }
  const rows = (await res.json()) as CloudSaveMeta[];
  return rows[0] ?? null;
}

/** 預設讀目前身分的存檔；傳入 login 時改讀剛登入、尚未採用的帳號 */
export async function fetchCloudSave<T>(login?: PendingLogin): Promise<{ data: T; updated_at: string; device_id: string | null } | null> {
  const res = await authed('/rest/v1/saves?select=data,updated_at,device_id', {}, login?.accessToken);
  if (!res.ok) {
    const t = await failText(res);
    if (notReady(res, t)) throw new CloudNotReadyError();
    throw new Error(`讀取雲端存檔失敗：${t}`);
  }
  const rows = (await res.json()) as { data: T; updated_at: string; device_id: string | null }[];
  return rows[0] ?? null;
}

/** 上傳整份存檔，回傳雲端記錄的更新時間 */
export async function pushCloudSave(data: unknown, deviceId: string): Promise<string> {
  const s = await ensureSession();
  const updated_at = new Date().toISOString();
  const res = await authed('/rest/v1/saves?on_conflict=user_id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ user_id: s.user_id, data, device_id: deviceId, updated_at }),
  });
  if (!res.ok) {
    const t = await failText(res);
    if (notReady(res, t)) throw new CloudNotReadyError();
    throw new Error(`雲端備份失敗：${t}`);
  }
  return updated_at;
}

export interface CloudUser {
  id: string;
  email: string | null;
  /** 正在驗證中的新 Email */
  newEmail: string | null;
  confirmed: boolean;
  anonymous: boolean;
}

export async function fetchUser(): Promise<CloudUser> {
  const res = await authed('/auth/v1/user');
  if (!res.ok) throw new Error(await failText(res));
  const u = (await res.json()) as { id: string; email?: string; new_email?: string; email_confirmed_at?: string | null; is_anonymous?: boolean };
  return {
    id: u.id,
    email: u.email || null,
    newEmail: u.new_email || null,
    confirmed: !!u.email_confirmed_at,
    anonymous: !!u.is_anonymous,
  };
}

function siteUrl(): string {
  return `${location.origin}${location.pathname}`;
}

/** 綁定 Email：雲端會寄一封驗證信，點信裡的連結就完成 */
export async function requestEmailBind(email: string): Promise<void> {
  await ensureSession();
  const res = await authed(`/auth/v1/user?redirect_to=${encodeURIComponent(siteUrl())}`, {
    method: 'PUT',
    body: JSON.stringify({ email: email.trim() }),
  });
  if (!res.ok) {
    const t = await failText(res);
    if (/already been registered|already registered|exists/i.test(t)) throw new Error('這個 Email 已經綁定別的帳號。如果是你自己的，請改用「用 Email 登入」');
    if (/rate limit/i.test(t)) throw new Error('寄信太頻繁，請一小時後再試');
    throw new Error(t);
  }
}

/** Email 驗證完成後設定密碼（之後在其他手機用 Email＋密碼登入） */
export async function setPassword(password: string): Promise<void> {
  const res = await authed('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password }) });
  if (!res.ok) {
    const t = await failText(res);
    if (/weak|least|short/i.test(t)) throw new Error('密碼太短，至少要 8 個字元');
    throw new Error(t);
  }
}

/** 用重設密碼信的憑證設定新密碼。只改密碼，不更換這個瀏覽器的雲端身分，免得本機存檔備份到別的帳號 */
export async function resetPasswordWithToken(accessToken: string, password: string): Promise<void> {
  const res = await authed('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password }) }, accessToken);
  if (res.ok) return;
  if (res.status === 401 || res.status === 403) throw new Error('連結已經過期，請重新寄一封重設密碼信');
  const t = await failText(res);
  if (/different from the old/i.test(t)) throw new Error('新密碼和原本的一樣，可以直接用它登入');
  if (/weak|least|short/i.test(t)) throw new Error('密碼強度不足，請換一組更長的密碼');
  throw new Error(t);
}

/** 已通過密碼驗證、但還沒取代這支手機雲端身分的登入 */
export interface PendingLogin {
  accessToken: string;
  /** 採用這個帳號，取代這支手機目前的雲端身分 */
  commit: () => void;
}

/** 在新手機用 Email＋密碼登入。呼叫 commit 前不會更換身分，否則自動備份可能用本機存檔蓋掉該帳號的雲端存檔 */
export async function signInWithPassword(email: string, password: string): Promise<PendingLogin> {
  const s = toSession(await authPost('token?grant_type=password', { email: email.trim(), password }));
  return { accessToken: s.access_token, commit: () => saveSession(s) };
}

/** 寄送重設密碼信 */
export async function sendPasswordReset(email: string): Promise<void> {
  try {
    await authPost(`recover?redirect_to=${encodeURIComponent(siteUrl())}`, { email: email.trim() });
  } catch (e) {
    if (e instanceof Error && /rate limit|security purposes/i.test(e.message)) throw new Error('寄信太頻繁，請一小時後再試');
    throw e;
  }
}

// ───────── 推播提醒（v1.0 起） ─────────

export function pushEndpointUrl(): string {
  return `${URL_}/functions/v1/push`;
}

export async function fetchVapidKey(): Promise<string> {
  const res = await fetch(pushEndpointUrl(), { headers: { apikey: KEY } });
  const data = (await res.json().catch(() => ({}))) as { publicKey?: string; error?: string };
  if (res.status === 404) throw new CloudNotReadyError();
  if (!res.ok || !data.publicKey) throw new Error(data.error || `取得推播金鑰失敗（HTTP ${res.status}）`);
  return data.publicKey;
}

export async function pushCall(body: Record<string, unknown>): Promise<void> {
  const res = await authed('/functions/v1/push', { method: 'POST', body: JSON.stringify(body) });
  if (res.status === 404 && !body.endpoint) throw new CloudNotReadyError();
  const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !data.ok) throw new Error(data.error || `推播設定失敗（HTTP ${res.status}）`);
}
