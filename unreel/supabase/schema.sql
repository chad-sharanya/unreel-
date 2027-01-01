-- Unreel Supabase Schema (run in Supabase SQL Editor)
-- Enables real multiplayer study groups, live presence, and focus leaderboards.

create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(),
  invite_code text unique not null,
  name text not null,
  description text default '',
  challenge_goal_min integer not null default 2400,
  created_at timestamptz not null default now()
);

create table if not exists public.group_presence (
  member_id text not null,
  group_code text not null references public.study_groups(invite_code) on delete cascade,
  display_name text not null,
  status text not null default 'idle' check (status in ('idle', 'studying', 'break')),
  subject_name text default '',
  started_at_ms bigint not null default 0,
  today_min integer not null default 0,
  week_min integer not null default 0,
  all_min integer not null default 0,
  streak_days integer not null default 0,
  reels_blocked integer not null default 0,
  cheers integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (member_id, group_code)
);

create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  member_id text not null,
  display_name text not null,
  subject_name text not null,
  duration_min integer not null check (duration_min > 0),
  task text default '',
  studied_date date not null default current_date,
  created_at timestamptz not null default now()
);

alter table public.study_groups enable row level security;
alter table public.group_presence enable row level security;
alter table public.focus_sessions enable row level security;

-- Starter open policies for private invite-code groups.
-- Tighten with auth.uid() when you enable Supabase Auth.
create policy "groups_read_all" on public.study_groups for select using (true);
create policy "groups_insert_all" on public.study_groups for insert with check (true);
create policy "groups_update_all" on public.study_groups for update using (true);

create policy "presence_all" on public.group_presence for all using (true) with check (true);
create policy "sessions_read" on public.focus_sessions for select using (true);
create policy "sessions_insert" on public.focus_sessions for insert with check (true);
