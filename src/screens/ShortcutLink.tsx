// 設定頁：連結 iPhone 健康（捷徑自動同步）
import { useState, type ReactNode } from 'react';
import { Panel } from '../components/ui.tsx';
import {
  SHORTCUT_NAME,
  createSyncToken,
  isCloudConfigured,
  loadSyncKey,
  syncUrl,
} from '../cloud/cloud.ts';
import { useCloudSync } from '../cloud/CloudSync.tsx';
import { useGame } from '../state/GameContext.tsx';
import { setCloudState } from '../state/game.ts';

/** AI 產生捷徑時，先用這段文字佔住網址的位置；描述裡不放網址，網址只由使用者貼進自己的捷徑 */
const HOLE = '在這裡貼上網址';
/** 給 iOS 27「描述捷徑」用。捷徑只負責列出健康樣本，合併與換算都在伺服器做 */
const DESCRIBE = `建立捷徑，名稱是「${SHORTCUT_NAME}」，照順序做：
1. 「文字」動作，內容是「${HOLE}」。
2. 尋找今天所有的「步數」健康樣本，計算數值的總和。
3. 尋找開始日期在過去 2 天內的「睡眠」健康樣本，每個樣本建立一行文字，格式是「開始日期|結束日期|數值」，日期用 ISO 8601 格式並包含時間，再用換行合併成一段文字。
4. 尋找開始日期在過去 2 天內的「體能訓練」健康樣本，每個樣本建立一行文字，格式是「開始日期|結束日期|體能訓練類型」，日期用 ISO 8601 格式並包含時間，再用換行合併成一段文字。如果沒有「體能訓練」這個類型，就略過這一步。
5. 「取得 URL 的內容」，網址是第 1 步的文字，方法用 POST，要求本文用 JSON，加入三個文字欄位：steps 是步數總和，sleep 是睡眠的文字，workouts 是體能訓練的文字。
6. 用「顯示通知」顯示 URL 的內容。`;

function formatTime(iso?: string): string {
  if (!iso) return '尚無';
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function CopyButton({ value, children }: { value: string; children: ReactNode }) {
  const { notify } = useGame();
  const [manual, setManual] = useState(false);
  return (
    <>
      <button
        className="btn btn-ghost btn-block"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setManual(false);
            notify('已複製', '到「捷徑」App 貼上');
          } catch {
            setManual(true);
            notify('無法自動複製', '請長按下方文字手動複製');
          }
        }}
      >
        {children}
      </button>
      {manual && <code className="copy-value copy-manual">{value}</code>}
    </>
  );
}

function SetupGuide({ token }: { token: string }) {
  return (
    <>
      <p className="hint">只要一個捷徑，就會送出步數、睡眠和體能訓練。</p>
      <h3 className="sub-head">1．做捷徑</h3>
      <CopyButton value={DESCRIBE}>① 複製描述</CopyButton>
      <p>到「捷徑」App 按「＋」，貼進「描述捷徑」後送出。</p>
      <CopyButton value={syncUrl(token)}>② 複製網址</CopyButton>
      <p>在剛做好的捷徑按「編輯」，把「{HOLE}」換成網址。</p>
      <p>按播放鍵，允許讀取健康和連線。看到「已同步」就成功了。</p>

      <h3 className="sub-head">2．讓它自動送</h3>
      <p>
        在捷徑按「編輯」，再按「自動化」，選「App」，挑一個每天會開很多次的 App，並關掉執行前的確認。手機鎖住時讀不到健康資料，所以不要選固定時間。
      </p>

      <details className="guide">
        <summary>不能用「描述捷徑」，或數字不對？</summary>
        <p>「描述捷徑」要 iPhone 15 Pro 以上、iOS 27，而且已開啟 Apple Intelligence。其他機型可以只送步數：</p>
        <ol>
          <li>打開「捷徑」App，按「＋」，名稱取為「{SHORTCUT_NAME}」。</li>
          <li>加入「尋找健康樣本」，類型選「步數」，條件選「開始日期」「是今天」。</li>
          <li>加入「計算統計資料」，選「總和」。</li>
          <li>加入「取得 URL 的內容」，貼上下面的網址，游標留在最後面，再點鍵盤上方的「統計資料」。</li>
        </ol>
        <CopyButton value={syncUrl(token, 'steps')}>複製只送步數的網址</CopyButton>
        <p>步數比「健康」App 多很多時，在「尋找健康樣本」加一個條件：「來源」是你的 iPhone。</p>
        <p>沒有睡眠紀錄時，先看「健康」App 裡有沒有昨晚的睡眠。沒有 Apple Watch 的話，要設定睡眠時間表，並開啟用 iPhone 記錄臥床時間。</p>
        <p>沒有體能訓練時，遊戲會用步數推算運動分鐘。</p>
      </details>
    </>
  );
}

export function ShortcutLink() {
  const { save, update } = useGame();
  const { state, message, syncNow } = useCloudSync();
  const [token, setToken] = useState<string | null>(loadSyncKey);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cloud = save.cloud;

  if (!isCloudConfigured()) {
    return (
      <Panel title="連結 iPhone 健康（捷徑）">
        <p className="hint">
          這個網站還沒有設定雲端服務，所以暫時無法使用捷徑同步。網站管理者請依 README「啟用捷徑同步」設定 Supabase，重新部署後這裡就會出現「產生網址」。
        </p>
      </Panel>
    );
  }

  const generate = async () => {
    if (cloud?.linked && !window.confirm('重新產生後，舊的網址和金鑰會失效，現有的捷徑要換成新網址。確定嗎？')) return;
    setBusy(true);
    setError('');
    try {
      setToken(await createSyncToken());
      update((s) => setCloudState(s, { linked: true, tokenCreatedAt: new Date().toISOString() }));
    } catch (e) {
      setError(e instanceof Error ? e.message : '產生網址失敗');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      title="連結 iPhone 健康（捷徑）"
      right={<span className={cloud?.linked ? 'ok' : 'muted'}>{cloud?.linked ? '已連結' : '未連結'}</span>}
    >
      {cloud?.linked && (
        <>
          <div className="sync-status">
            <div>
              <span className="muted">捷徑最近送達：</span>
              {formatTime(cloud.lastReceivedAt)}
            </div>
            <div>
              <span className="muted">遊戲最近抓取：</span>
              {formatTime(cloud.lastFetchAt)}
            </div>
            {message && <div className={state === 'error' ? 'error-text' : 'muted'}>{message}</div>}
          </div>
          <div className="water-actions">
            <button className="btn btn-primary" onClick={() => void syncNow()} disabled={state === 'syncing'}>
              {state === 'syncing' ? '同步中…' : '從雲端抓取'}
            </button>
            <a className="btn btn-ghost link-btn" href={`shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}`}>
              執行捷徑
            </a>
          </div>
        </>
      )}

      {token ? (
        <details className="guide" open={!cloud?.lastReceivedAt || undefined}>
          <summary>設定步驟（只需做一次）</summary>
          <p className="hint">網址只屬於你，請不要給別人。送出的只有步數、睡眠和運動時間。</p>
          <SetupGuide token={token} />
          <button className="btn btn-ghost btn-block" onClick={generate} disabled={busy}>
            {busy ? '產生中…' : '重新產生網址'}
          </button>
        </details>
      ) : (
        <>
          <p className="hint">
            {cloud?.linked
              ? '新的設定方式只要貼一段描述和一個網址。目前的捷徑還能繼續用；想改用新方式，或這支裝置沒有存網址時，再重新產生，舊的會失效。'
              : '產生一個只屬於你的網址，貼進 iPhone 的「捷徑」，步數就會自動送進遊戲，修為不再減半。送出的只有步數、睡眠和運動時間。'}
          </p>
          <button className={`btn btn-block ${cloud?.linked ? 'btn-ghost' : 'btn-primary'}`} onClick={generate} disabled={busy}>
            {busy ? '產生中…' : cloud?.linked ? '改用新方式（重新產生網址）' : '產生網址'}
          </button>
        </>
      )}
      {error && <p className="error-text">{error}</p>}
    </Panel>
  );
}
