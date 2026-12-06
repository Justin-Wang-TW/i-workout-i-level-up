// 網頁推播（v1.0 起）：iPhone 需 iOS 16.4 以上，而且要從「加入主畫面」的圖示開啟。
import { fetchVapidKey, isCloudConfigured, pushCall } from './cloud.ts';
import type { ReminderPrefs } from '../state/types.ts';

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && isCloudConfigured();
}

export function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

export function isIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function b64ToBytes(b64: string): Uint8Array {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const s = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const reg = await navigator.serviceWorker.getRegistration();
  if (reg) return reg;
  return navigator.serviceWorker.ready;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  try {
    return await (await registration()).pushManager.getSubscription();
  } catch {
    return null;
  }
}

export interface PushSnapshot {
  day: string;
  waterDone: boolean;
  meals: string[];
  expeditionEnd: string | null;
  bossAlive: boolean;
  linked: boolean;
}

function payloadPrefs(p: ReminderPrefs) {
  return { water: p.water, waterTimes: p.waterTimes, meals: p.meals, sync: p.sync, expedition: p.expedition, boss: p.boss };
}

/** 請求通知權限並訂閱；成功回傳 true */
export async function enablePush(prefs: ReminderPrefs, state: PushSnapshot, timeZone: string): Promise<void> {
  if (!pushSupported()) throw new Error('這個瀏覽器不支援推播');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('通知權限被拒絕。到 iPhone「設定 › 通知 › 我運動我升級」打開允許通知');
  const key = await fetchVapidKey();
  const reg = await registration();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) as BufferSource });
  }
  await pushCall({ action: 'subscribe', subscription: sub.toJSON(), prefs: payloadPrefs(prefs), state, timeZone });
}

/** 更新提醒設定或目前狀態（已訂閱時） */
export async function updatePush(prefs: ReminderPrefs, state: PushSnapshot, timeZone: string): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await pushCall({ action: 'subscribe', subscription: sub.toJSON(), prefs: payloadPrefs(prefs), state, timeZone });
}

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  try {
    await pushCall({ action: 'unsubscribe', endpoint: sub.endpoint });
  } finally {
    await sub.unsubscribe().catch(() => undefined);
  }
}

export async function testPush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) throw new Error('這支手機還沒開啟提醒');
  await pushCall({ action: 'test', endpoint: sub.endpoint });
}
