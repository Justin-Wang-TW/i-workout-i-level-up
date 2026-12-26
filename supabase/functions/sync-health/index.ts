// iPhone 捷徑呼叫的入口：
// - 專用網址（v1.10 起）：金鑰與數字都在網址裡，見 _shared/urlSync.ts
// - 舊版捷徑：POST，標頭 x-sync-token，本文 JSON（見需求書 3.6），繼續支援
// 部署時需加 --no-verify-jwt（捷徑沒有登入憑證，改用同步金鑰驗證）
import { restDb } from '../_shared/rest.ts';
import { handleSync, json } from '../_shared/sync.ts';
import { handleUrlSync } from '../_shared/urlSync.ts';

const url = Deno.env.get('SUPABASE_URL') ?? '';
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

Deno.serve(async (req) => {
  try {
    const db = restDb(url, key);
    return new URL(req.url).searchParams.has('k') ? await handleUrlSync(req, db) : await handleSync(req, db);
  } catch (e) {
    console.error(e);
    return json({ ok: false, error: '伺服器錯誤', message: '同步失敗：伺服器錯誤，請稍後再試' }, 500);
  }
});
