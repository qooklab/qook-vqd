-- Run once in Supabase SQL Editor. Records when outside services (KIS and others) were called
-- and which visit caused it. Keep this table inaccessible to browser clients.
create table if not exists public.api_usage_log (
 id bigint generated always as identity primary key,
 at timestamptz not null default now(),
 service text not null,
 action text not null,
 code text,
 detail text,
 ip text,
 country text,
 agent text,
 referer text
);
create index if not exists api_usage_log_at on public.api_usage_log (at desc);
alter table public.api_usage_log enable row level security;
revoke all on public.api_usage_log from anon, authenticated;
