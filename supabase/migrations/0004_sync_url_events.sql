-- v1.10：捷徑改用專用網址同步。記下運動與睡眠模式的開始時間，結束時才算得出長度。
-- 這份檔案可以重複執行。
alter table public.sync_tokens add column if not exists open_at timestamptz;
alter table public.sync_tokens add column if not exists sleep_at timestamptz;
notify pgrst, 'reload schema';
