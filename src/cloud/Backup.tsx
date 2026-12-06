// 雲端存檔（v1.0 起）：存檔有變動就在 15 秒後自動備份到 Supabase；
// 換手機時用 Email＋密碼登入，再把雲端存檔載回來。
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { GAME_CONFIG } from '../../packages/game-core/index.ts';
import { useGame } from '../state/GameContext.tsx';
import { parseImport, toActivity } from '../state/game.ts';
import { bossStatus } from '../state/season.ts';
import { DEFAULT_REMINDERS, type SaveData } from '../state/types.ts';
import {
  CloudNotReadyError,
  fetchCloudSave,
  fetchSaveMeta,
  isCloudConfigured,
  pushCloudSave,
  type CloudSaveMeta,
} from './cloud.ts';
import { updatePush, type PushSnapshot } from './push.ts';

export type BackupPhase = 'off' | 'idle' | 'saving' | 'ok' | 'error' | 'notready';

interface BackupContextValue {
  phase: BackupPhase;
  message: string;
  /** 雲端有別支手機寫入、而且比這支手機新的存檔 */
  conflict: CloudSaveMeta | null;
  backupNow: () => Promise<void>;
  /** 從雲端載入存檔（取代這支手機的資料） */
  restore: () => Promise<boolean>;
  /** 以這支手機為準，覆蓋雲端 */
  keepLocal: () => Promise<void>;
  recheck: () => Promise<void>;
}

const BackupContext = createContext<BackupContextValue | null>(null);

const DEBOUNCE_MS = 15_000;

/** 比對用：去掉每次都會變、但不需要備份的欄位 */
function fingerprint(s: SaveData): string {
  const { backup: _b, savedAt: _s, cloud, ...rest } = s;
  const c = cloud ? { ...cloud, lastFetchAt: undefined } : undefined;
  return JSON.stringify({ ...rest, cloud: c });
}

export function backupEnabled(save: SaveData): boolean {
  return isCloudConfigured() && !!save.player && save.backup?.enabled !== false;
}

export function BackupProvider({ children }: { children: ReactNode }) {
  const { save, update, replace } = useGame();
  const [phase, setPhase] = useState<BackupPhase>('idle');
  const [message, setMessage] = useState('');
  const [conflict, setConflict] = useState<CloudSaveMeta | null>(null);
  const [checked, setChecked] = useState(false);
  const lastKey = useRef<string>('');
  const saveRef = useRef(save);
  saveRef.current = save;
  const busy = useRef(false);
  const enabled = backupEnabled(save);

  const fail = (e: unknown) => {
    if (e instanceof CloudNotReadyError) {
      setPhase('notready');
      setMessage(e.message);
    } else {
      setPhase('error');
      setMessage(e instanceof Error ? e.message : '雲端備份失敗');
    }
  };

  const doPush = useCallback(async () => {
    const s = saveRef.current;
    if (!backupEnabled(s) || busy.current || !s.deviceId) return;
    busy.current = true;
    setPhase('saving');
    try {
      const key = fingerprint(s);
      const { backup: _b, ...data } = s;
      const at = await pushCloudSave(data, s.deviceId);
      lastKey.current = key;
      update((x) => ({ ...x, backup: { enabled: true, ...x.backup, lastPushAt: at, cloudUpdatedAt: at } }));
      setPhase('ok');
      setMessage('');
    } catch (e) {
      fail(e);
    } finally {
      busy.current = false;
    }
  }, [update]);

  const recheck = useCallback(async () => {
    const s = saveRef.current;
    if (!backupEnabled(s)) return;
    try {
      const meta = await fetchSaveMeta();
      const known = s.backup?.cloudUpdatedAt ?? '';
      if (meta && meta.device_id && meta.device_id !== s.deviceId && meta.updated_at > known) {
        setConflict(meta);
      } else {
        setConflict(null);
      }
      setChecked(true);
      if (phase === 'notready' || phase === 'error') setPhase('idle');
    } catch (e) {
      fail(e);
      setChecked(true);
    }
    // phase 只用來重置錯誤狀態，不需要列入依賴
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 開啟時與切回前景時檢查雲端是否有較新的存檔
  useEffect(() => {
    if (!enabled) return;
    void recheck();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void recheck();
      else if (fingerprint(saveRef.current) !== lastKey.current && !conflictRef.current) void doPush();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [enabled, recheck, doPush]);

  const conflictRef = useRef(conflict);
  conflictRef.current = conflict;

  // 存檔有變動 → 15 秒後備份
  useEffect(() => {
    if (!enabled || !checked || conflict || phase === 'notready') return;
    const key = fingerprint(save);
    if (key === lastKey.current) return;
    const t = window.setTimeout(() => void doPush(), lastKey.current ? DEBOUNCE_MS : 2000);
    return () => window.clearTimeout(t);
  }, [save, enabled, checked, conflict, phase, doPush]);

  const restore = useCallback(async () => {
    try {
      const row = await fetchCloudSave<SaveData>();
      if (!row) {
        setMessage('雲端還沒有存檔');
        return false;
      }
      const parsed = parseImport(JSON.stringify(row.data));
      if (!parsed) throw new Error('雲端存檔格式不正確');
      const cur = saveRef.current;
      const next: SaveData = {
        ...parsed,
        deviceId: cur.deviceId,
        backup: { enabled: true, ...cur.backup, cloudUpdatedAt: row.updated_at, lastPushAt: row.updated_at },
      };
      lastKey.current = fingerprint(next);
      replace(next);
      setConflict(null);
      setPhase('ok');
      setMessage('');
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  }, [replace]);

  const keepLocal = useCallback(async () => {
    setConflict(null);
    await doPush();
  }, [doPush]);

  return (
    <BackupContext.Provider value={{ phase: enabled ? phase : 'off', message, conflict, backupNow: doPush, restore, keepLocal, recheck }}>
      <PushKeeper />
      {children}
    </BackupContext.Provider>
  );
}

export function useBackup(): BackupContextValue {
  const ctx = useContext(BackupContext);
  if (!ctx) throw new Error('useBackup 必須在 BackupProvider 裡使用');
  return ctx;
}

/** 目前狀態的摘要，讓伺服器跳過已經做完的提醒 */
export function pushSnapshot(save: SaveData, today: string): PushSnapshot {
  const a = toActivity(save, today);
  const goal = save.player?.waterGoalMl ?? GAME_CONFIG.water.defaultGoalMl;
  const boss = bossStatus(save, today);
  return {
    day: today,
    waterDone: a.waterMl >= goal,
    meals: Object.keys(a.meals),
    expeditionEnd: save.inv?.expedition?.end ?? null,
    bossAlive: !boss.defeated,
    linked: !!save.cloud?.linked,
  };
}

/** 提醒已開啟時，把狀態變化（喝水達標、用膳、歷練）回報給伺服器 */
function PushKeeper() {
  const { save, today } = useGame();
  const prefs = save.reminders;
  const on = !!prefs?.enabled;
  const snap = on ? JSON.stringify(pushSnapshot(save, today)) : '';
  const prefsKey = on ? JSON.stringify(prefs) : '';
  const tz = save.player?.timeZone ?? 'Asia/Taipei';
  const last = useRef('');
  useEffect(() => {
    if (!on) return;
    const key = `${snap}|${prefsKey}`;
    if (key === last.current) return;
    const t = window.setTimeout(() => {
      last.current = key;
      void updatePush({ ...DEFAULT_REMINDERS, ...prefs! }, JSON.parse(snap) as PushSnapshot, tz).catch(() => undefined);
    }, 4000);
    return () => window.clearTimeout(t);
  }, [on, snap, prefsKey, prefs, tz]);
  return null;
}
