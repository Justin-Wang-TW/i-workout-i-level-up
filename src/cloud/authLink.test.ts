import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseAuthLink } from './authLink.ts';
import { fetchCloudSave, resetPasswordWithToken, signInWithPassword } from './cloud.ts';

const at = (hash: string, search = '') => parseAuthLink({ hash, search });

describe('信件連結', () => {
  it('重設密碼連結：取出憑證', () => {
    expect(at('#access_token=abc.def&expires_in=3600&refresh_token=r&token_type=bearer&type=recovery')).toEqual({ kind: 'recovery', accessToken: 'abc.def' });
  });
  it('過期或用過的連結', () => {
    expect(at('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')).toEqual({ kind: 'error', expired: true });
    expect(at('', '?error=access_denied&error_code=otp_expired')).toEqual({ kind: 'error', expired: true });
  });
  it('一般開啟、推播分頁與 Email 驗證連結不受影響', () => {
    expect(at('')).toBeNull();
    expect(at('', '?tab=quests')).toBeNull();
    expect(at('#access_token=a&refresh_token=r&type=email_change')).toBeNull();
  });
});

describe('重設密碼與登入', () => {
  afterEach(() => vi.unstubAllGlobals());
  const stub = (status: number, body: unknown) => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }));
    vi.stubGlobal('fetch', fetchMock);
    return { store, fetchMock };
  };

  it('用連結的憑證改密碼，不更換這個瀏覽器的雲端身分', async () => {
    const { store, fetchMock } = stub(200, {});
    await resetPasswordWithToken('tok', 'new-password');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/auth\/v1\/user$/);
    expect(init).toMatchObject({ method: 'PUT', headers: { Authorization: 'Bearer tok' }, body: '{"password":"new-password"}' });
    expect(store.size).toBe(0);
  });

  it('憑證過期時提示重新寄信', async () => {
    stub(403, { error_code: 'bad_jwt', msg: 'invalid JWT: token is expired' });
    await expect(resetPasswordWithToken('tok', 'new-password')).rejects.toThrow('連結已經過期');
  });

  it('登入後要等玩家確認才更換身分，避免本機小存檔蓋掉雲端存檔', async () => {
    const { store } = stub(200, { access_token: 'a', refresh_token: 'r', expires_in: 3600, user: { id: 'u' } });
    const login = await signInWithPassword('a@b.c', 'pw');
    expect(store.size).toBe(0);
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: RequestInit) => {
      expect(init.headers).toMatchObject({ Authorization: 'Bearer a' });
      return new Response('[]');
    }));
    expect(await fetchCloudSave(login)).toBeNull();
    expect(store.size).toBe(0);
    login.commit();
    expect(store.size).toBe(1);
  });
});
