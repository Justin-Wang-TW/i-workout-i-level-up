// 設定頁：連結 iPhone 健康（捷徑自動同步）
import { useState, type ReactNode } from 'react';
import { Panel } from '../components/ui.tsx';
import {
  SHORTCUT_NAME,
  createSyncToken,
  isCloudConfigured,
  loadSyncKey,
  syncUrl,
  type SyncEvent,
} from '../cloud/cloud.ts';
import { useCloudSync } from '../cloud/CloudSync.tsx';
import { useGame } from '../state/GameContext.tsx';
import { setCloudState } from '../state/game.ts';

/** AI 產生捷徑時，先用這段文字佔住網址的位置；描述裡不放網址，網址只由使用者貼進自己的捷徑 */
const HOLE = '在這裡貼上網址';
const DESCRIBE = `先建立一個「文字」動作，內容是「${HOLE}」。再尋找今天所有的「步數」健康樣本，計算數值的總和。接著用「取得 URL 的內容」，網址是那段文字後面直接接上總和，中間不要空格，方法用 GET。最後顯示 URL 的內容。捷徑名稱取為「${SHORTCUT_NAME}」。`;

/** 睡眠、體能訓練的捷徑：某個時機自動打開網址。每個時機各做一個捷徑 */
interface TriggerShortcut {
  event: SyncEvent;
  /** 選單上的短名稱 */
  label: string;
  name: string;
  /** 接在「當」後面的觸發條件 */
  when: string;
}

const SLEEP_SHORTCUTS: TriggerShortcut[] = [
  { event: 'bed', label: '開啟時', name: '我運動我升級入睡', when: '「睡眠」專注模式開啟' },
  { event: 'wake', label: '關閉時', name: '我運動我升級起床', when: '「睡眠」專注模式關閉' },
];

const WORKOUT_SHORTCUTS: TriggerShortcut[] = [
  { event: 'start', label: '開始', name: '我運動我升級運動開始', when: '任何類型的體能訓練開始' },
  { event: 'walk', label: '步行結束', name: '我運動我升級步行結束', when: '「步行」體能訓練結束' },
  { event: 'run', label: '跑步結束', name: '我運動我升級跑步結束', when: '「跑步」體能訓練結束' },
  { event: 'other', label: '其他結束', name: '我運動我升級運動結束', when: '「傳統肌力訓練」體能訓練結束' },
];

const describeTrigger = (t: TriggerShortcut) =>
  `當${t.when}時，自動立即執行這個捷徑，執行前不要詢問。先建立一個「文字」動作，內容是「${HOLE}」。接著用「取得 URL 的內容」，網址就是那段文字，方法用 GET。最後用「顯示通知」顯示 URL 的內容。不要加其他動作。捷徑名稱取為「${t.name}」。`;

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

function Segmented<T extends string>({ items, value, onChange }: { items: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="segmented seg-sm">
      {items.map(([k, label]) => (
        <button key={k} className={k === value ? 'active' : ''} aria-pressed={k === value} onClick={() => onChange(k)}>
          {label}
        </button>
      ))}
    </div>
  );
}

type Way = 'ai' | 'hand';

function WayPicker({ value, onChange }: { value: Way; onChange: (v: Way) => void }) {
  return (
    <Segmented
      items={[
        ['ai', '用一句話產生'],
        ['hand', '自己加動作'],
      ]}
      value={value}
      onChange={onChange}
    />
  );
}

function AiRequirement() {
  return <p className="hint">需要 iPhone 15 Pro 以上、iOS 27，並已開啟 Apple Intelligence。不符合就選「自己加動作」。</p>;
}

/** 用描述產生「某個時機自動打開網址」的捷徑：先選要做哪一個，再複製描述與網址 */
function TriggerAiGuide({ token, shortcuts, note }: { token: string; shortcuts: TriggerShortcut[]; note?: ReactNode }) {
  const [event, setEvent] = useState(shortcuts[0].event);
  const t = shortcuts.find((x) => x.event === event) ?? shortcuts[0];
  return (
    <>
      <AiRequirement />
      <p className="hint">每個時機各做一個捷徑。先選要做哪一個：</p>
      <Segmented items={shortcuts.map((x): [SyncEvent, string] => [x.event, x.label])} value={t.event} onChange={setEvent} />
      <CopyButton key={`say-${t.event}`} value={describeTrigger(t)}>
        ① 複製「{t.label}」的捷徑描述
      </CopyButton>
      <ol>
        <li>打開「捷徑」App，按「＋」，貼上描述後送出。</li>
        <li>確認觸發條件是「{t.when.replace(/[「」]/g, '')}」。如果沒有，再送一句描述請它補上。</li>
      </ol>
      <CopyButton key={`url-${t.event}`} value={syncUrl(token, t.event)}>
        ② 複製「{t.label}」的網址
      </CopyButton>
      <ol start={3}>
        <li>回到「捷徑」，按「編輯」，把「{HOLE}」換成網址。</li>
        <li>按播放鍵，允許連線。跳出遊戲的通知就接通了；如果寫「網址已經失效」，請重新複製網址。</li>
      </ol>
      {note}
    </>
  );
}

function StepsGuide({ token }: { token: string }) {
  const [way, setWay] = useState<Way>('ai');
  const url = syncUrl(token, 'steps');
  return (
    <>
      <h3 className="sub-head">1．做捷徑</h3>
      <WayPicker value={way} onChange={setWay} />
      {way === 'ai' ? (
        <>
          <AiRequirement />
          <CopyButton value={DESCRIBE}>① 先複製捷徑描述</CopyButton>
          <ol>
            <li>打開「捷徑」App，按「＋」，貼上描述後送出。</li>
            <li>回到這裡，按下面的按鈕複製你的網址。</li>
          </ol>
          <CopyButton value={url}>② 再複製步數用的網址</CopyButton>
          <ol start={3}>
            <li>回到「捷徑」，按「編輯」，把「{HOLE}」換成網址。</li>
            <li>按播放鍵，允許讀取健康和連線。</li>
          </ol>
        </>
      ) : (
        <>
          <CopyButton value={url}>複製步數用的網址</CopyButton>
          <ol>
            <li>打開「捷徑」App，按「＋」，名稱取為「{SHORTCUT_NAME}」。</li>
            <li>加入「尋找健康樣本」，類型選「步數」，條件選「開始日期」「是今天」。</li>
            <li>加入「計算統計資料」，選「總和」。</li>
            <li>加入「取得 URL 的內容」，貼上網址，游標留在最後面，再點鍵盤上方的「統計資料」。其他設定都不用改。</li>
            <li>按播放鍵，允許讀取健康和連線。</li>
          </ol>
        </>
      )}
      <p className="hint">
        看到「已同步」就成功了。如果步數比「健康」App 多很多，在「尋找健康樣本」加一個條件：「來源」是你的 iPhone。
      </p>

      <h3 className="sub-head">2．讓它自動送</h3>
      <ol>
        <li>到「自動化」分頁按「＋」，選「App」。</li>
        <li>挑一個每天會開很多次的 App，選「已開啟」和「立即執行」，再選剛才的捷徑。</li>
      </ol>
      <p className="hint">
        之後每次打開那個 App，步數就會更新；同一天重複送不會重複計算修為。手機鎖住時讀不到健康資料，所以不建議選固定時間。
      </p>
    </>
  );
}

function SleepGuide({ token }: { token: string }) {
  const [way, setWay] = useState<Way>('ai');
  return (
    <>
      <p className="hint">用睡眠模式開啟到關閉的時間，算出昨晚睡了幾小時。請先到「健康」App 設好睡眠時間表，讓睡眠模式每天自動開關。</p>
      <WayPicker value={way} onChange={setWay} />
      {way === 'ai' ? (
        <TriggerAiGuide token={token} shortcuts={SLEEP_SHORTCUTS} note={<p className="hint">「開啟時」和「關閉時」兩個都要做，才算得出時數。</p>} />
      ) : (
        <>
          <ol>
            <li>打開「捷徑」的「自動化」分頁，按「＋」，在專注模式裡選「睡眠」。</li>
            <li>時機選「開啟」和「立即執行」，動作加入「取得 URL 的內容」，貼上「開啟」的網址。</li>
            <li>再新增一個，時機選「關閉」，貼上「關閉」的網址。</li>
          </ol>
          <CopyButton value={syncUrl(token, 'bed')}>複製睡眠模式「開啟」的網址</CopyButton>
          <CopyButton value={syncUrl(token, 'wake')}>複製睡眠模式「關閉」的網址</CopyButton>
        </>
      )}
    </>
  );
}

const WORKOUTS: [SyncEvent, string][] = [
  ['walk', '步行'],
  ['run', '跑步'],
  ['other', '其他運動'],
];

function WorkoutGuide({ token }: { token: string }) {
  const [way, setWay] = useState<Way>('ai');
  return (
    <>
      <p className="hint">用「健身」App 或 Apple Watch 開始和結束體能訓練時，自動記下分鐘數。</p>
      <WayPicker value={way} onChange={setWay} />
      {way === 'ai' ? (
        <TriggerAiGuide
          token={token}
          shortcuts={WORKOUT_SHORTCUTS}
          note={
            <p className="hint">
              「開始」一定要做，再做你會用到的「結束」。「其他結束」的描述寫的是「傳統肌力訓練」，做別的運動時，貼上後改成那個運動的名稱。
            </p>
          }
        />
      ) : (
        <>
          <ol>
            <li>打開「捷徑」的「自動化」分頁，按「＋」，選「體能訓練」。</li>
            <li>類型選「任何」，時機選「開始」，再選「立即執行」。</li>
            <li>動作加入「取得 URL 的內容」，貼上「開始」的網址，其他不用改。</li>
            <li>再新增一個，類型選你會做的運動，時機選「結束」，貼上對應的網址。每種運動各做一個。</li>
          </ol>
          <CopyButton value={syncUrl(token, 'start')}>複製「開始」的網址</CopyButton>
          {WORKOUTS.map(([e, name]) => (
            <CopyButton key={e} value={syncUrl(token, e)}>
              複製「{name}結束」的網址
            </CopyButton>
          ))}
        </>
      )}
      <p className="hint">沒有 Apple Watch 時，手機不一定支援。找不到或沒反應，先用步數就好，遊戲會用步數推算運動分鐘。</p>
    </>
  );
}

export function ShortcutLink() {
  const { save, update } = useGame();
  const { state, message, syncNow } = useCloudSync();
  const [token, setToken] = useState<string | null>(loadSyncKey);
  const [tab, setTab] = useState<'steps' | 'sleep' | 'workout'>('steps');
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
          <Segmented
            items={[
              ['steps', '步數'],
              ['sleep', '睡眠'],
              ['workout', '體能訓練'],
            ]}
            value={tab}
            onChange={setTab}
          />
          {tab === 'steps' ? <StepsGuide token={token} /> : tab === 'sleep' ? <SleepGuide token={token} /> : <WorkoutGuide token={token} />}
          <button className="btn btn-ghost btn-block" onClick={generate} disabled={busy}>
            {busy ? '產生中…' : '重新產生網址'}
          </button>
        </details>
      ) : (
        <>
          <p className="hint">
            {cloud?.linked
              ? '新的設定方式只要三個動作。目前的捷徑還能繼續用；想改用新方式，或這支裝置沒有存網址時，再重新產生，舊的會失效。'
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
