-- v1.0：雲端存檔、推播提醒、睡眠同步
-- 這份檔案可以重複執行（全部用 if not exists），GitHub Actions 每次部署都會執行一次。

-- ───────── 雲端存檔：每位修士一份完整存檔 ─────────
create table if not exists public.saves (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null,
  device_id text,
  updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'saves' and policyname = 'own save') then
    create policy "own save" on public.saves
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;
grant select, insert, update, delete on public.saves to authenticated;
grant all on public.saves to service_role;

-- ───────── 睡眠（捷徑選填） ─────────
alter table public.daily_health add column if not exists sleep_hours numeric(4, 1)
  check (sleep_hours is null or sleep_hours between 0 and 24);

-- ───────── 推播提醒 ─────────
-- 只有伺服器（service role）讀寫；網頁透過 push 函式訂閱
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  time_zone text not null default 'Asia/Taipei',
  prefs jsonb not null default '{}'::jsonb,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
grant all on public.push_subscriptions to service_role;

create table if not exists public.push_log (
  endpoint text not null,
  key text not null,
  sent_at timestamptz not null default now(),
  primary key (endpoint, key)
);
alter table public.push_log enable row level security;
grant all on public.push_log to service_role;

-- 伺服器自用的設定值（VAPID 金鑰、排程密碼）；沒有任何 policy，只有 service role 讀得到
create table if not exists public.app_kv (
  key text primary key,
  value text not null
);
alter table public.app_kv enable row level security;
grant all on public.app_kv to service_role;
insert into public.app_kv (key, value)
  values ('cron_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  on conflict (key) do nothing;

-- ───────── 每 5 分鐘呼叫 push 函式送出到點的提醒 ─────────
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'iwlu-push-tick') then
    perform cron.unschedule('iwlu-push-tick');
  end if;
  perform cron.schedule(
    'iwlu-push-tick',
    '*/5 * * * *',
    $job$
      select net.http_post(
        url := 'https://mkpiijqcwfjazdxxqbti.supabase.co/functions/v1/push',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-cron-secret', (select value from public.app_kv where key = 'cron_secret')
        ),
        body := '{"action":"tick"}'::jsonb
      );
    $job$
  );
end $$;
