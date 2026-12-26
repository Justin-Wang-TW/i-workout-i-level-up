// 從信裡的連結回到遊戲時，雲端會把結果放在網址的 # 後面（失敗時也可能放在 ? 後面）。
export type AuthLink = { kind: 'recovery'; accessToken: string } | { kind: 'error'; expired: boolean };

export function parseAuthLink(url: { hash: string; search: string }): AuthLink | null {
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
  const token = hash.get('access_token');
  if (token) return hash.get('type') === 'recovery' ? { kind: 'recovery', accessToken: token } : null;
  const src = hash.has('error_code') ? hash : new URLSearchParams(url.search);
  const code = src.get('error_code');
  return code ? { kind: 'error', expired: code === 'otp_expired' } : null;
}
