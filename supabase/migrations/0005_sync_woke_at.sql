-- v1.11：記下睡眠模式關閉的時間，分辨「半夜短暫醒來」和「白天按播放鍵測試」。
-- 這份檔案可以重複執行。
alter table public.sync_tokens add column if not exists woke_at timestamptz;
notify pgrst, 'reload schema';
