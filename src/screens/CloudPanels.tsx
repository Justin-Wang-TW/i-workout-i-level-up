// v1.0：雲端存檔、帳號綁定、推播提醒、同步健檢
import { useEffect, useState } from 'react';
import { addDays, GAME_CONFIG, levelInfo } from '../../packages/game-core/index.ts';
import { Panel } from '../components/ui.tsx';
import { pushSnapshot, useBackup } from '../cloud/Backup.tsx';
import {
  CloudNotReadyError,
  fetchCloudSave,
  fetchUser,
  hasSession,
  isCloudConfigured,
  requestEmailBind,
  sendPasswordReset,
  setPassword,
  signInWithPassword,
  type CloudUser,
} from '../cloud/cloud.ts';
import { disablePush, enablePush, currentSubscription, isIos, isStandalone, pushSupported, testPush } from '../cloud/push.ts';
import { useCloudSync } from '../cloud/CloudSync.tsx';
import { useGame } from '../state/GameContext.tsx';
import { parseImport, totalXp } from '../state/game.ts';
import { DEFAULT_REMINDERS, type ReminderPrefs, type SaveData } from '../state/types.ts';

function fmt(iso?: string | null): string {
  if (!iso) return '尚無';
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

// ───────── 換手機：Email＋密碼登入並載入雲端存檔 ─────────

export function LoginRestore({ onDone, compact = false }: { onDone?: () => void; compact?: boolean }) {
  const { save, replace, notify } = useGame();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const login = async () => {
    setBusy(true);
    setErr('');
    try {
      const account = await signInWithPassword(email, pw);
      const row = await fetchCloudSave<SaveData>(account);
      if (!row) {
        account.commit();
        setErr('登入成功，但雲端還沒有存檔。請先在舊手機打開遊戲讓它備份一次。');
        return;
      }
      const parsed = parseImport(JSON.stringify(row.data));
      if (!parsed?.player) throw new Error('雲端存檔格式不正確');
      if (save.player && !window.confirm(`要用雲端存檔（${parsed.player.name}・Lv ${levelInfo(totalXp(parsed)).level}）取代這支手機目前的資料嗎？`)) return;
      account.commit();
      replace({
        ...parsed,
        deviceId: save.deviceId,
        backup: { enabled: true, email: email.trim(), cloudUpdatedAt: row.updated_at, lastPushAt: row.updated_at },
      });
      notify('已載入雲端存檔', `歡迎回來，${parsed.player.name}`);
      onDone?.();
    } catch (e) {
      const t = errText(e);
      setErr(/invalid login|credentials/i.test(t) ? 'Email 或密碼不正確。如果綁定 Email 後沒有設定過密碼，請按「忘記密碼」設定一組' : /not confirmed/i.test(t) ? '這個 Email 還沒完成驗證，請到信箱點驗證連結' : t);
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!email) {
      setErr('請先填 Email');
      return;
    }
    try {
      await sendPasswordReset(email);
      notify('已寄出重設密碼信', '點最新一封信裡的連結，在打開的網頁設定新密碼，再回到這裡登入');
    } catch (e) {
      setErr(errText(e));
    }
  };

  return (
    <div className={compact ? '' : 'login-restore'}>
      <label className="field">
        <span>Email</span>
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="field">
        <span>密碼</span>
        <input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      </label>
      {err && <p className="error-text">{err}</p>}
      <button className="btn btn-primary btn-block" disabled={busy || !email || pw.length < 6} onClick={login}>
        {busy ? '登入中…' : '登入並載入存檔'}
      </button>
      <button className="btn btn-ghost btn-sm" onClick={reset}>
        忘記密碼
      </button>
    </div>
  );
}

// ───────── 雲端存檔與帳號 ─────────

export function CloudSavePanel() {
  const { save, update, notify } = useGame();
  const { phase, message, backupNow, restore } = useBackup();
  const [user, setUser] = useState<CloudUser | null>(null);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [showLogin, setShowLogin] = useState(false);

  const loadUser = async () => {
    if (!hasSession()) return;
    try {
      setUser(await fetchUser());
    } catch {
      /* 離線時略過 */
    }
  };
  useEffect(() => {
    void loadUser();
  }, []);

  if (!isCloudConfigured()) return null;
  const enabled = save.backup?.enabled !== false;
  const b = save.backup;

  const bind = async () => {
    setBusy(true);
    setErr('');
    try {
      await requestEmailBind(email);
      notify('驗證信已寄出', '到信箱點連結完成驗證，再回來設定密碼');
      await loadUser();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const savePw = async () => {
    setBusy(true);
    setErr('');
    try {
      await setPassword(pw);
      const u = await fetchUser();
      setUser(u);
      update((s) => ({ ...s, backup: { enabled: true, ...s.backup, email: u.email ?? undefined } }));
      setPw('');
      notify('密碼已設定', '換手機時用 Email＋密碼登入就能接著玩');
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const status =
    phase === 'saving'
      ? '備份中…'
      : phase === 'notready'
        ? '雲端存檔還沒啟用'
        : phase === 'error'
          ? `備份失敗：${message}`
          : b?.lastPushAt
            ? `已備份・${fmt(b.lastPushAt)}`
            : '尚未備份';

  const confirmedEmail = user?.confirmed && user.email ? user.email : null;

  return (
    <Panel title="雲端存檔" right={<span className={phase === 'error' || phase === 'notready' ? 'warn' : 'muted'}>{enabled ? status : '已關閉'}</span>}>
      <p className="hint">
        存檔有變動時會自動備份到雲端。綁定 Email 並設定密碼後，換手機或清掉 Safari 資料，都能用 Email 登入接回原本的修為。
      </p>
      {phase === 'notready' && (
        <p className="warn-box">雲端資料表還沒更新到 v1.0。完成「設定說明」裡的一次性雲端更新後就會自動開始備份，資料不會遺失。</p>
      )}
      <div className="form-row">
        <button className="btn btn-ghost grow" disabled={!enabled || phase === 'saving'} onClick={() => void backupNow()}>
          立即備份
        </button>
        <button
          className="btn btn-ghost grow"
          onClick={async () => {
            if (!window.confirm('用雲端存檔取代這支手機目前的資料？')) return;
            if (await restore()) notify('已從雲端還原');
          }}
        >
          從雲端還原
        </button>
      </div>
      <label className="switch-row">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => update((s) => ({ ...s, backup: { ...s.backup, enabled: e.target.checked } }))}
        />
        <span>自動備份到雲端</span>
      </label>

      <h3 className="sub-head">帳號</h3>
      {confirmedEmail ? (
        <p className="ok-box">已綁定 {confirmedEmail}。換手機時到「設定 › 雲端存檔 › 用 Email 登入」，或在入門畫面選「已有存檔」。</p>
      ) : user?.newEmail ? (
        <>
          <p className="hint">
            驗證信已寄到 <b>{user.newEmail}</b>。點信裡的連結後（會開啟 Safari，看到遊戲畫面即可關掉），回來按「我已驗證」。
          </p>
          <button className="btn btn-ghost btn-block" onClick={() => void loadUser()}>
            我已驗證
          </button>
        </>
      ) : user?.email && !user.confirmed ? (
        <p className="hint">Email {user.email} 尚未驗證，請到信箱點驗證連結。</p>
      ) : (
        <div className="form-row">
          <label className="field grow">
            <span>綁定 Email（目前只綁在這支手機）</span>
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button className="btn btn-primary" disabled={busy || !/^\S+@\S+\.\S+$/.test(email)} onClick={bind}>
            寄驗證信
          </button>
        </div>
      )}
      {confirmedEmail && !b?.email && <p className="warn-box">還差一步：請在下面設定密碼。沒有密碼，換手機或重新加入主畫面後會無法登入。</p>}
      {user?.confirmed && user.email && (
        <div className="form-row">
          <label className="field grow">
            <span>{b?.email ? '更換密碼' : '設定密碼（至少 8 個字元）'}</span>
            <input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          </label>
          <button className="btn btn-primary" disabled={busy || pw.length < 8} onClick={savePw}>
            儲存
          </button>
        </div>
      )}
      {err && <p className="error-text">{err}</p>}

      <details className="guide" open={showLogin} onToggle={(e) => setShowLogin((e.target as HTMLDetailsElement).open)}>
        <summary>用 Email 登入（換手機時）</summary>
        <LoginRestore compact onDone={() => setShowLogin(false)} />
      </details>
    </Panel>
  );
}

/** 雲端有別支手機寫入的較新存檔時，顯示在畫面上方 */
export function ConflictBanner() {
  const { conflict, restore, keepLocal } = useBackup();
  const { notify } = useGame();
  if (!conflict) return null;
  return (
    <div className="conflict-banner" role="alert">
      <p>
        雲端有另一支手機在 {fmt(conflict.updated_at)} 存的較新存檔。要載入它，還是以這支手機為準？
      </p>
      <div className="form-row">
        <button
          className="btn btn-gold grow"
          onClick={async () => {
            if (await restore()) notify('已載入雲端存檔');
          }}
        >
          載入雲端
        </button>
        <button className="btn btn-ghost grow" onClick={() => void keepLocal()}>
          以這支手機為準
        </button>
      </div>
    </div>
  );
}

// ───────── 推播提醒 ─────────

export function RemindersPanel() {
  const { save, today, update, notify } = useGame();
  const prefs: ReminderPrefs = { ...DEFAULT_REMINDERS, ...save.reminders };
  const [busy, setBusy] = useState(false);
  const [subscribed, setSubscribed] = useState<boolean | null>(null);
  const [newTime, setNewTime] = useState('');
  const tz = save.player?.timeZone ?? 'Asia/Taipei';

  useEffect(() => {
    void currentSubscription().then((s) => setSubscribed(!!s));
  }, []);

  if (!isCloudConfigured()) return null;
  const supported = pushSupported();
  const needInstall = isIos() && !isStandalone();

  const set = (patch: Partial<ReminderPrefs>) => update((s) => ({ ...s, reminders: { ...DEFAULT_REMINDERS, ...s.reminders, ...patch } }));

  const turnOn = async () => {
    setBusy(true);
    try {
      const next = { ...prefs, enabled: true };
      await enablePush(next, pushSnapshot(save, today), tz);
      set({ enabled: true });
      setSubscribed(true);
      notify('傳音符已開啟', '可以按「送一則測試」確認');
    } catch (e) {
      notify('無法開啟提醒', e instanceof CloudNotReadyError ? '雲端推播功能尚未部署' : errText(e));
    } finally {
      setBusy(false);
    }
  };
  const turnOff = async () => {
    setBusy(true);
    try {
      await disablePush();
    } catch {
      /* 伺服器端清不掉也沒關係，送不到會自動移除 */
    }
    set({ enabled: false });
    setSubscribed(false);
    setBusy(false);
  };

  const on = prefs.enabled && subscribed !== false;

  return (
    <Panel title="傳音提醒（推播）" right={<span className={on ? 'ok' : 'muted'}>{on ? '已開啟' : '未開啟'}</span>}>
      {!supported ? (
        <p className="hint">這個瀏覽器不支援推播通知。iPhone 需 iOS 16.4 以上，並從主畫面的遊戲圖示開啟。</p>
      ) : needInstall ? (
        <p className="warn-box">iPhone 只有「加入主畫面」的網頁才能收通知：在 Safari 按分享 ›「加入主畫面」，再從主畫面的圖示打開遊戲，回到這裡開啟提醒。</p>
      ) : null}
      <p className="hint">到點時手機會跳出通知；已經做完的事（例如喝水已達標、這餐已打卡）就不會再提醒。</p>

      <label className="switch-row">
        <input type="checkbox" checked={prefs.water} onChange={(e) => set({ water: e.target.checked })} />
        <span>喝水：{prefs.waterTimes.join('、') || '（未設定時間）'}</span>
      </label>
      {prefs.water && (
        <div className="chip-row">
          {prefs.waterTimes.map((t) => (
            <button key={t} className="chip" onClick={() => set({ waterTimes: prefs.waterTimes.filter((x) => x !== t) })} aria-label={`移除 ${t}`}>
              {t} ✕
            </button>
          ))}
          {prefs.waterTimes.length < 8 && (
            <span className="chip-add">
              <input type="time" value={newTime} onChange={(e) => setNewTime(e.target.value)} />
              <button
                className="btn btn-ghost btn-sm"
                disabled={!newTime || prefs.waterTimes.includes(newTime)}
                onClick={() => {
                  set({ waterTimes: [...prefs.waterTimes, newTime].sort() });
                  setNewTime('');
                }}
              >
                加入
              </button>
            </span>
          )}
        </div>
      )}
      <label className="switch-row">
        <input type="checkbox" checked={prefs.meals} onChange={(e) => set({ meals: e.target.checked })} />
        <span>三餐時段開始時（{GAME_CONFIG.meals.map((m) => m.start).join('、')}）</span>
      </label>
      <label className="switch-row">
        <input type="checkbox" checked={prefs.sync} onChange={(e) => set({ sync: e.target.checked })} />
        <span>19:00 還沒收到今天的步數時</span>
      </label>
      <label className="switch-row">
        <input type="checkbox" checked={prefs.expedition} onChange={(e) => set({ expedition: e.target.checked })} />
        <span>歷練歸來</span>
      </label>
      <label className="switch-row">
        <input type="checkbox" checked={prefs.boss} onChange={(e) => set({ boss: e.target.checked })} />
        <span>週日 19:30 秘境首領還沒打倒時</span>
      </label>

      {on ? (
        <div className="form-row">
          <button
            className="btn btn-ghost grow"
            disabled={busy}
            onClick={async () => {
              try {
                await testPush();
                notify('已送出測試通知', '幾秒內會出現；沒出現請確認手機的通知設定');
              } catch (e) {
                notify('測試失敗', errText(e));
              }
            }}
          >
            送一則測試
          </button>
          <button className="btn btn-ghost grow" disabled={busy} onClick={turnOff}>
            關閉提醒
          </button>
        </div>
      ) : (
        <button className="btn btn-primary btn-block" disabled={busy || !supported || needInstall} onClick={turnOn}>
          {busy ? '開啟中…' : '開啟提醒'}
        </button>
      )}
    </Panel>
  );
}

// ───────── 同步健檢 ─────────

interface Check {
  ok: boolean | null;
  title: string;
  detail: string;
}

export function SyncHealthPanel() {
  const { save, today } = useGame();
  const { state, message, syncNow } = useCloudSync();
  const cloud = save.cloud;
  if (!isCloudConfigured()) return null;

  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -6 + i));
  const synced = new Set(cloud?.syncedDays ?? []);
  const lastAt = cloud?.lastReceivedAt;
  const hoursSince = lastAt ? (Date.now() - Date.parse(lastAt)) / 3600_000 : Infinity;
  const recent = days.map((d) => save.days[d]).filter(Boolean);
  const bigExercise = recent.some((d) => d!.workouts.some((w) => w.synced && w.durationMin > 300));
  const missing = days.filter((d) => d < today && !synced.has(d));
  const noWatch = recent.length > 0 && recent.every((d) => !d!.workouts.some((w) => w.synced && w.source === 'shortcut' && w.durationMin > 0));

  const checks: Check[] = [
    {
      ok: !!cloud?.linked,
      title: '專用網址',
      detail: cloud?.linked ? `已產生（${fmt(cloud.tokenCreatedAt)}）` : '還沒產生。到下方「連結 iPhone 健康」按「產生網址」。',
    },
    {
      ok: lastAt ? hoursSince < 26 : false,
      title: '最近一次收到捷徑資料',
      detail: lastAt
        ? `${fmt(lastAt)}（${hoursSince < 1 ? '不到 1 小時前' : `${Math.floor(hoursSince)} 小時前`}）${hoursSince >= 26 ? '。超過一天沒收到，請確認捷徑的自動化有開，或手動執行一次。' : ''}`
        : '雲端還沒收到任何資料。請在「捷徑」App 執行一次「我運動我升級同步」。',
    },
    {
      ok: missing.length === 0,
      title: '這 7 天的同步紀錄',
      detail: missing.length === 0 ? '每天都有收到' : `缺 ${missing.map((d) => d.slice(5).replace('-', '/')).join('、')}。捷徑只送當天的步數，漏掉的日子請在任務頁手動補登。`,
    },
    {
      ok: bigExercise ? false : null,
      title: '欄位對應',
      detail: bigExercise
        ? '有一天運動時間超過 300 分鐘，可能把步數或距離對應到「運動時間」了。請檢查舊版捷徑「取得 URL 內容」的欄位，或到下方改用新方式。'
        : '沒發現異常。',
    },
    {
      ok: null,
      title: '運動分鐘',
      detail: noWatch
        ? `「健康」裡沒有運動分鐘（通常是沒有 Apple Watch）。遊戲會改用步數推算：超過 ${GAME_CONFIG.stepEstimate.baselineSteps.toLocaleString()} 步後，每 ${GAME_CONFIG.stepEstimate.stepsPerMinute} 步算 1 分鐘快走。`
        : '有收到運動分鐘。',
    },
  ];

  return (
    <Panel title="靈脈健檢（同步狀態）">
      <div className="sync-week" aria-label="近 7 天同步">
        {days.map((d) => (
          <span key={d} className={`sync-day ${synced.has(d) ? 'on' : d === today ? 'today' : 'off'}`}>
            <b>{'一二三四五六日'[(new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7]}</b>
            <i>{synced.has(d) ? '✓' : d === today ? '…' : '✕'}</i>
          </span>
        ))}
      </div>
      <ul className="check-list">
        {checks.map((c) => (
          <li key={c.title} className={c.ok === true ? 'good' : c.ok === false ? 'bad' : 'info'}>
            <span className="check-mark">{c.ok === true ? '✓' : c.ok === false ? '!' : 'i'}</span>
            <div>
              <b>{c.title}</b>
              <p>{c.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <button className="btn btn-ghost btn-block" disabled={state === 'syncing' || !cloud?.linked} onClick={() => void syncNow()}>
        {state === 'syncing' ? '抓取中…' : '重新從雲端抓取'}
      </button>
      {state === 'error' && <p className="error-text">{message}</p>}
    </Panel>
  );
}
