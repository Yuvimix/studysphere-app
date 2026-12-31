-- StudySphere SQL 1/4: Tables, Columns & RLS

-- ============================================================================
-- StudySphere — Complete Non-Destructive Migration (Batch 1 + 2 + 3 + 4)
-- Safe to run even if you already ran schema.sql or migration_batch1.sql!
-- Zero data loss: uses IF NOT EXISTS / ADD COLUMN IF NOT EXISTS / ON CONFLICT.
-- Admin Email: your-admin-email@example.com
-- ============================================================================

-- 1. Helper: check if current authenticated user is the Admin
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'your-admin-email@example.com';
$$;

-- 2. Extend existing tables non-destructively
alter table public.profiles add column if not exists avatar text not null default '🎓';
alter table public.profiles add column if not exists selected_stream text not null default '';
alter table public.profiles add column if not exists onboarding_done boolean not null default false;
alter table public.profiles add column if not exists last_study_date date;
alter table public.profiles add column if not exists study_days jsonb not null default '[]'::jsonb;
alter table public.profiles add column if not exists weekly_minutes jsonb not null default '{}'::jsonb;
alter table public.profiles add column if not exists last_chapter_id text not null default '';
alter table public.profiles add column if not exists created_at timestamptz not null default now();

alter table public.subjects add column if not exists boards jsonb not null default '["UP Board","CBSE"]'::jsonb;
alter table public.subjects add column if not exists classes jsonb not null default '["Class 11","Class 12","Dropper"]'::jsonb;
alter table public.subjects add column if not exists streams jsonb not null default '["PCM","PCB","PCMB"]'::jsonb;

alter table public.chapters add column if not exists stream text not null default '';
alter table public.chapters add column if not exists tag text not null default 'Standard';
alter table public.chapters add column if not exists published boolean not null default true;

alter table public.mcqs add column if not exists stream text not null default '';
alter table public.mcqs add column if not exists tag text not null default 'Standard';
alter table public.mcqs add column if not exists published boolean not null default true;

alter table public.bug_reports add column if not exists report_type text not null default 'bug';
alter table public.bug_reports add column if not exists target_id text not null default '';

-- 3. App Settings (Admin-controlled Notice/Maintenance Banner, Books, Pro toggle)
create table if not exists public.app_settings (
  id text primary key,
  banner_enabled boolean not null default false,
  banner_text text not null default '',
  banner_type text not null default 'info' check (banner_type in ('info', 'warning', 'success')),
  books_enabled boolean not null default false,
  recommended_books jsonb not null default '[]'::jsonb,
  pro_banner_enabled boolean not null default true,
  pro_banner_title text not null default 'StudySphere Pro (Optional · Phase 2)',
  pro_banner_desc text not null default 'Core notes, PDFs, MCQs & XP stay 100% free. Optional supporter pack later.',
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;

drop policy if exists "app_settings_read" on public.app_settings;
create policy "app_settings_read" on public.app_settings for select using (true);

drop policy if exists "app_settings_admin_write" on public.app_settings;
create policy "app_settings_admin_write" on public.app_settings for all
  using (public.is_admin()) with check (public.is_admin());

insert into public.app_settings (id) values ('global') on conflict (id) do nothing;

-- 4. Anti-cheat & activity ledger tables (safe if already created in Batch 1)
create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null,
  target_id text not null,
  event_date date not null default current_date,
  xp_amount integer not null check (xp_amount > 0 and xp_amount <= 100),
  created_at timestamptz not null default now()
);

create unique index if not exists idx_xp_events_unique_lifetime
  on public.xp_events (user_id, event_type, target_id)
  where event_type in ('note', 'video', 'audio', 'mcq_first', 'mcq_mastery');

create unique index if not exists idx_xp_events_unique_daily
  on public.xp_events (user_id, event_type, target_id, event_date)
  where event_type in ('flashcard');

create table if not exists public.study_sessions (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('pomodoro', 'note', 'video', 'audio')),
  target_id text not null,
  started_at timestamptz not null default now(),
  primary key (user_id, kind, target_id)
);

create table if not exists public.mcq_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  mcq_id text not null references public.mcqs(id) on delete cascade,
  ever_wrong boolean not null default false,
  ever_correct boolean not null default false,
  attempts integer not null default 0,
  last_attempt_at timestamptz not null default now(),
  primary key (user_id, mcq_id)
);

create table if not exists public.suspicious_flags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  meta jsonb not null default '{}'::jsonb,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.xp_events enable row level security;
alter table public.study_sessions enable row level security;
alter table public.mcq_attempts enable row level security;
alter table public.suspicious_flags enable row level security;

drop policy if exists "xp_events_self_read" on public.xp_events;
create policy "xp_events_self_read" on public.xp_events for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "study_sessions_self_read" on public.study_sessions;
create policy "study_sessions_self_read" on public.study_sessions for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "mcq_attempts_self_read" on public.mcq_attempts;
create policy "mcq_attempts_self_read" on public.mcq_attempts for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "suspicious_flags_admin_all" on public.suspicious_flags;
create policy "suspicious_flags_admin_all" on public.suspicious_flags for all
  using (public.is_admin()) with check (public.is_admin());
