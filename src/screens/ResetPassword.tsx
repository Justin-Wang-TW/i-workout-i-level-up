// 從重設密碼信的連結進來時的畫面。信件連結會在 Safari 打開，和主畫面的遊戲是分開的，
// 所以這裡只負責改密碼，改完請玩家回到遊戲登入。
import { useState } from 'react';
import { Panel } from '../components/ui.tsx';
import type { AuthLink } from '../cloud/authLink.ts';
import { resetPasswordWithToken, sendPasswordReset } from '../cloud/cloud.ts';

const MIN_LENGTH = 8;
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function ResetPassword({ link, onClose }: { link: AuthLink; onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<'saved' | 'sent' | null>(null);

  // 完成或離開時才清掉網址裡的憑證；中途重新整理仍可繼續設定
  const clearUrl = () => window.history.replaceState(null, '', window.location.pathname);

  const run = async (job: () => Promise<void>, result: 'saved' | 'sent') => {
    setBusy(true);
    setErr('');
    try {
      await job();
      clearUrl();
      setDone(result);
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    clearUrl();
    onClose();
  };

  const resend = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => sendPasswordReset(email), 'sent');
      }}
    >
      <label className="field">
        <span>Email</span>
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <button className="btn btn-primary btn-block" disabled={busy || !email.trim()}>
        {busy ? '寄送中…' : '重新寄重設密碼信'}
      </button>
    </form>
  );

  return (
    <div className="onboarding">
      <Panel title={link.kind === 'recovery' ? '設定新密碼' : '連結無法使用'}>
        {done === 'saved' ? (
          <p className="ok-box" role="status">
            密碼已設定。請回到主畫面的遊戲，用 Email 和新密碼登入，就能載入雲端存檔。
          </p>
        ) : done === 'sent' ? (
          <p className="ok-box" role="status">
            信已寄出。請點最新一封信裡的連結，舊的連結已經失效。
          </p>
        ) : link.kind === 'recovery' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => resetPasswordWithToken(link.accessToken, pw), 'saved');
            }}
          >
            <label className="field">
              <span>新密碼（至少 {MIN_LENGTH} 個字元）</span>
              <input type={show ? 'text' : 'password'} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            </label>
            <label className="switch-row">
              <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
              <span>顯示密碼</span>
            </label>
            <button className="btn btn-primary btn-block" disabled={busy || pw.length < MIN_LENGTH}>
              {busy ? '儲存中…' : '儲存新密碼'}
            </button>
          </form>
        ) : (
          <>
            <p className="hint">{link.expired ? '這個連結已經過期或用過了。每封信的連結只能用一次，而且只有最新一封有效。' : '這個連結沒有通過驗證，請重新寄一封。'}</p>
            {resend}
          </>
        )}
        {err && <p className="error-text" role="alert">{err}</p>}
        {err.includes('過期') && link.kind === 'recovery' && resend}
        <button className="btn btn-ghost btn-block" onClick={close}>
          {done ? '在這個瀏覽器打開遊戲' : '先不設定，打開遊戲'}
        </button>
      </Panel>
    </div>
  );
}
