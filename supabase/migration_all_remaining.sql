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

-- 5. Direct XP / Streak lock triggers (server RPC only!)
create or replace function public.guard_profile_xp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(current_setting('app.allow_xp_update', true), 'false') <> 'true'
     and not public.is_admin() then
    new.xp := old.xp;
    new.streak := old.streak;
    new.freezes := old.freezes;
    new.solved_quiz_count := old.solved_quiz_count;
    new.pomo_done_count := old.pomo_done_count;
    new.last_study_date := old.last_study_date;
    new.study_days := old.study_days;
  end if;
  if new.xp < 0 then
    new.xp := 0;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_xp on public.profiles;
create trigger trg_guard_profile_xp
before update on public.profiles
for each row execute function public.guard_profile_xp();

create or replace function public.guard_profile_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.xp := 0;
    new.streak := 1;
    new.freezes := 1;
    new.solved_quiz_count := 0;
    new.pomo_done_count := 0;
    new.study_days := '[]'::jsonb;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_insert on public.profiles;
create trigger trg_guard_profile_insert
before insert on public.profiles
for each row execute function public.guard_profile_insert();

-- 6. Hide MCQ answer key (`correct_index` & `explanation`) from direct client SELECT
drop policy if exists "mcqs_read" on public.mcqs;
drop policy if exists "mcqs_admin_read" on public.mcqs;
create policy "mcqs_admin_read" on public.mcqs for select
  using (public.is_admin());

drop view if exists public.public_mcqs;
create view public.public_mcqs as
  select
    id,
    subject_id,
    chapter_id,
    board,
    class_level,
    stream,
    exam_focus,
    tag,
    language,
    difficulty,
    question,
    options,
    created_at
  from public.mcqs
  where published = true;

grant select on public.public_mcqs to anon, authenticated;

-- Tighten bug_reports insert
drop policy if exists "bugs_insert" on public.bug_reports;
create policy "bugs_insert" on public.bug_reports for insert
  with check (
    (auth.uid() is null and user_id is null)
    or (auth.uid() is not null and (user_id is null or user_id = auth.uid()))
  );

-- 7. Helper RPCs
create or replace function public.check_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin();
$$;
grant execute on function public.check_is_admin() to authenticated;

-- Filterable privacy-safe leaderboard RPC (no UUIDs exposed!)
drop function if exists public.get_leaderboard(integer);
create or replace function public.get_leaderboard(
  p_limit integer default 25,
  p_class text default '',
  p_board text default '',
  p_exam text default ''
)
returns table (
  nickname text,
  avatar text,
  selected_class text,
  selected_board text,
  selected_stream text,
  selected_exam text,
  xp integer,
  streak integer,
  is_me boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select
    p.nickname,
    p.avatar,
    p.selected_class,
    p.selected_board,
    p.selected_stream,
    p.selected_exam,
    p.xp,
    p.streak,
    (auth.uid() is not null and p.id = auth.uid()) as is_me
  from public.profiles p
  where (p_class = '' or p.selected_class = p_class)
    and (p_board = '' or p.selected_board = p_board)
    and (p_exam = '' or p.selected_exam = p_exam)
  order by p.xp desc, p.updated_at asc
  limit least(greatest(p_limit, 1), 50);
$$;
grant execute on function public.get_leaderboard(integer, text, text, text) to anon, authenticated;

-- 8. Internal XP + Real Streak + Study Days helper (NO daily cap!)
create or replace function public._touch_and_award_xp(
  p_uid uuid,
  p_event_type text,
  p_target_id text,
  p_amount integer,
  p_inc_quiz boolean default false,
  p_inc_pomo boolean default false
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_xp integer;
  v_last date;
  v_streak integer;
  v_freezes integer;
  v_days jsonb;
  v_today_str text := to_char(current_date, 'YYYY-MM-DD');
begin
  insert into public.profiles (id) values (p_uid) on conflict (id) do nothing;

  insert into public.xp_events (user_id, event_type, target_id, xp_amount)
  values (p_uid, p_event_type, p_target_id, p_amount)
  on conflict do nothing;

  if not found then
    select xp into v_new_xp from public.profiles where id = p_uid;
    return coalesce(v_new_xp, 0);
  end if;

  select last_study_date, streak, freezes, coalesce(study_days, '[]'::jsonb)
    into v_last, v_streak, v_freezes, v_days
    from public.profiles where id = p_uid;

  if v_last is null then
    v_streak := 1;
  elsif v_last = current_date then
    null;
  elsif v_last = current_date - 1 then
    v_streak := v_streak + 1;
  elsif v_last = current_date - 2 and v_freezes > 0 then
    v_freezes := v_freezes - 1;
    v_streak := v_streak + 1;
  else
    v_streak := 1;
  end if;

  if not (v_days ? v_today_str) then
    v_days := v_days || to_jsonb(v_today_str);
    -- Keep latest 21 entries
    select coalesce(jsonb_agg(val), '[]'::jsonb) into v_days
    from (
      select val from jsonb_array_elements_text(v_days) as val
      order by val desc limit 21
    ) t;
  end if;

  perform set_config('app.allow_xp_update', 'true', true);
  update public.profiles
     set xp = xp + p_amount,
         streak = v_streak,
         freezes = v_freezes,
         last_study_date = current_date,
         study_days = v_days,
         solved_quiz_count = solved_quiz_count + (case when p_inc_quiz then 1 else 0 end),
         pomo_done_count = pomo_done_count + (case when p_inc_pomo then 1 else 0 end),
         updated_at = now()
   where id = p_uid
   returning xp into v_new_xp;
  perform set_config('app.allow_xp_update', 'false', true);

  return v_new_xp;
end;
$$;

-- 9. Anti-cheat MCQ grading, Study timers, Pomodoro, Flashcards
create or replace function public.submit_mcq(p_mcq_id text, p_selected_index integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_mcq record;
  v_last_at timestamptz;
  v_attempt record;
  v_is_correct boolean;
  v_xp_awarded integer := 0;
  v_new_xp integer := 0;
  v_fast_count integer := 0;
  v_mistakes jsonb;
begin
  if v_uid is null then return jsonb_build_object('error', 'AUTH_REQUIRED'); end if;
  if p_selected_index not between 0 and 3 then return jsonb_build_object('error', 'INVALID_OPTION'); end if;

  select id, correct_index, explanation into v_mcq
    from public.mcqs where id = p_mcq_id and published = true;
  if not found then return jsonb_build_object('error', 'MCQ_NOT_FOUND'); end if;

  select max(last_attempt_at) into v_last_at from public.mcq_attempts where user_id = v_uid;
  if v_last_at is not null and (now() - v_last_at) < interval '2 seconds' then
    return jsonb_build_object('error', 'COOLDOWN', 'cooldown_hit', true, 'message', 'Please take a moment to read the question!');
  end if;

  v_is_correct := (p_selected_index = v_mcq.correct_index);
  insert into public.profiles (id) values (v_uid) on conflict (id) do nothing;

  select * into v_attempt from public.mcq_attempts where user_id = v_uid and mcq_id = p_mcq_id;
  if not found then
    insert into public.mcq_attempts (user_id, mcq_id, ever_wrong, ever_correct, attempts, last_attempt_at)
    values (v_uid, p_mcq_id, not v_is_correct, v_is_correct, 1, now());

    if v_is_correct then
      v_xp_awarded := 15;
      v_new_xp := public._touch_and_award_xp(v_uid, 'mcq_first', p_mcq_id, 15, true, false);
    else
      select xp, mistake_ids into v_new_xp, v_mistakes from public.profiles where id = v_uid;
      if not coalesce(v_mistakes, '[]'::jsonb) ? p_mcq_id then
        update public.profiles
           set mistake_ids = coalesce(mistake_ids, '[]'::jsonb) || to_jsonb(p_mcq_id)
         where id = v_uid;
      end if;
    end if;
  else
    update public.mcq_attempts
       set ever_wrong = ever_wrong or (not v_is_correct),
           ever_correct = ever_correct or v_is_correct,
           attempts = attempts + 1,
           last_attempt_at = now()
     where user_id = v_uid and mcq_id = p_mcq_id;

    if v_is_correct and v_attempt.ever_wrong and not v_attempt.ever_correct then
      v_xp_awarded := 5;
      v_new_xp := public._touch_and_award_xp(v_uid, 'mcq_mastery', p_mcq_id, 5, true, false);
      update public.profiles
         set mistake_ids = coalesce((
           select jsonb_agg(x) from jsonb_array_elements_text(coalesce(mistake_ids, '[]'::jsonb)) x
           where x <> p_mcq_id
         ), '[]'::jsonb)
       where id = v_uid;
    else
      select xp into v_new_xp from public.profiles where id = v_uid;
    end if;
  end if;

  select count(*) into v_fast_count
    from public.mcq_attempts
   where user_id = v_uid and last_attempt_at > now() - interval '90 seconds';

  if v_fast_count >= 30 then
    if not exists (
      select 1 from public.suspicious_flags
       where user_id = v_uid and reason = 'rapid_mcq_burst' and created_at > now() - interval '6 hours'
    ) then
      insert into public.suspicious_flags (user_id, reason, meta)
      values (v_uid, 'rapid_mcq_burst', jsonb_build_object('count_90s', v_fast_count));
    end if;
  end if;

  return jsonb_build_object(
    'is_correct', v_is_correct,
    'correct_index', v_mcq.correct_index,
    'explanation', v_mcq.explanation,
    'xp_awarded', v_xp_awarded,
    'new_xp', v_new_xp
  );
end;
$$;
grant execute on function public.submit_mcq(text, integer) to authenticated;

create or replace function public.start_activity(p_kind text, p_target_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or p_kind not in ('pomodoro', 'note', 'video', 'audio') then
    return jsonb_build_object('ok', false);
  end if;
  insert into public.study_sessions (user_id, kind, target_id, started_at)
  values (v_uid, p_kind, p_target_id, now())
  on conflict (user_id, kind, target_id) do update set started_at = now();
  return jsonb_build_object('ok', true, 'started_at', now());
end;
$$;
grant execute on function public.start_activity(text, text) to authenticated;

create or replace function public.complete_chapter_activity(p_kind text, p_chapter_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_started timestamptz;
  v_min_sec integer;
  v_amount integer;
  v_already boolean;
  v_new_xp integer := 0;
begin
  if v_uid is null then return jsonb_build_object('error', 'AUTH_REQUIRED'); end if;
  if p_kind = 'note' then v_min_sec := 10; v_amount := 15;
  elsif p_kind = 'video' then v_min_sec := 15; v_amount := 25;
  elsif p_kind = 'audio' then v_min_sec := 15; v_amount := 20;
  else return jsonb_build_object('error', 'INVALID_KIND'); end if;

  select exists (
    select 1 from public.xp_events where user_id = v_uid and event_type = p_kind and target_id = p_chapter_id
  ) into v_already;
  if v_already then
    select xp into v_new_xp from public.profiles where id = v_uid;
    return jsonb_build_object('already_claimed', true, 'xp_awarded', 0, 'new_xp', coalesce(v_new_xp, 0));
  end if;

  select started_at into v_started from public.study_sessions
   where user_id = v_uid and kind = p_kind and target_id = p_chapter_id;

  if v_started is null or extract(epoch from (now() - v_started)) < v_min_sec then
    return jsonb_build_object(
      'error', 'TOO_FAST', 'xp_awarded', 0,
      'remaining_sec', greatest(1, v_min_sec - coalesce(floor(extract(epoch from (now() - v_started)))::integer, 0))
    );
  end if;

  v_new_xp := public._touch_and_award_xp(v_uid, p_kind, p_chapter_id, v_amount, false, false);

  if p_kind = 'note' then
    update public.profiles set completed_notes = case
      when not coalesce(completed_notes, '[]'::jsonb) ? p_chapter_id
      then coalesce(completed_notes, '[]'::jsonb) || to_jsonb(p_chapter_id) else completed_notes end
    where id = v_uid;
  elsif p_kind = 'video' then
    update public.profiles set completed_videos = case
      when not coalesce(completed_videos, '[]'::jsonb) ? p_chapter_id
      then coalesce(completed_videos, '[]'::jsonb) || to_jsonb(p_chapter_id) else completed_videos end
    where id = v_uid;
  elsif p_kind = 'audio' then
    update public.profiles set completed_audios = case
      when not coalesce(completed_audios, '[]'::jsonb) ? p_chapter_id
      then coalesce(completed_audios, '[]'::jsonb) || to_jsonb(p_chapter_id) else completed_audios end
    where id = v_uid;
  end if;

  return jsonb_build_object('already_claimed', false, 'xp_awarded', v_amount, 'new_xp', v_new_xp);
end;
$$;
grant execute on function public.complete_chapter_activity(text, text) to authenticated;

create or replace function public.complete_pomodoro()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_started timestamptz;
  v_elapsed integer;
  v_new_xp integer;
  v_token text;
begin
  if v_uid is null then return jsonb_build_object('error', 'AUTH_REQUIRED'); end if;
  select started_at into v_started from public.study_sessions
   where user_id = v_uid and kind = 'pomodoro' and target_id = 'active';
  if v_started is null then return jsonb_build_object('error', 'NOT_STARTED', 'xp_awarded', 0); end if;
  v_elapsed := floor(extract(epoch from (now() - v_started)))::integer;
  if v_elapsed < 1200 then
    return jsonb_build_object('error', 'TOO_EARLY', 'elapsed_sec', v_elapsed, 'xp_awarded', 0);
  end if;
  delete from public.study_sessions where user_id = v_uid and kind = 'pomodoro' and target_id = 'active';
  v_token := 'pomo-' || extract(epoch from now())::bigint::text;
  v_new_xp := public._touch_and_award_xp(v_uid, 'pomodoro', v_token, 25, false, true);
  return jsonb_build_object('xp_awarded', 25, 'new_xp', v_new_xp);
end;
$$;
grant execute on function public.complete_pomodoro() to authenticated;

create or replace function public.award_flashcard_xp(p_card_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_already boolean;
  v_new_xp integer := 0;
begin
  if v_uid is null then return jsonb_build_object('error', 'AUTH_REQUIRED'); end if;
  select exists (
    select 1 from public.xp_events
     where user_id = v_uid and event_type = 'flashcard' and target_id = p_card_id and event_date = current_date
  ) into v_already;
  if v_already then
    select xp into v_new_xp from public.profiles where id = v_uid;
    return jsonb_build_object('already_claimed', true, 'xp_awarded', 0, 'new_xp', coalesce(v_new_xp, 0));
  end if;
  v_new_xp := public._touch_and_award_xp(v_uid, 'flashcard', p_card_id, 10, false, false);
  return jsonb_build_object('already_claimed', false, 'xp_awarded', 10, 'new_xp', v_new_xp);
end;
$$;
grant execute on function public.award_flashcard_xp(text) to authenticated;

-- 10. Admin Overview Analytics RPC (includes chapter_requests, by_stream, drafts)
create or replace function public.get_admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_res jsonb;
begin
  if not public.is_admin() then raise exception 'ADMIN_ONLY'; end if;

  select jsonb_build_object(
    'total_users', (select count(*) from public.profiles),
    'signups_today', (select count(*) from public.profiles where created_at::date = current_date),
    'signups_7d', (select count(*) from public.profiles where created_at >= now() - interval '7 days'),
    'active_today', (select count(*) from public.profiles where last_study_date = current_date),
    'total_chapters', (select count(*) from public.chapters),
    'draft_chapters', (select count(*) from public.chapters where published = false),
    'total_mcqs', (select count(*) from public.mcqs),
    'total_flashcards', (select count(*) from public.flashcards),
    'total_mcqs_solved', (select coalesce(sum(solved_quiz_count), 0) from public.profiles),
    'open_bugs', (select count(*) from public.bug_reports where resolved = false and report_type = 'bug'),
    'question_reports', (select count(*) from public.bug_reports where resolved = false and report_type = 'question'),
    'chapter_requests', (select count(*) from public.bug_reports where resolved = false and report_type = 'chapter_request'),
    'suspicious_count', (select count(*) from public.suspicious_flags where resolved = false),
    'by_class', coalesce((
      select jsonb_object_agg(selected_class, cnt)
      from (select selected_class, count(*) as cnt from public.profiles group by selected_class) t
    ), '{}'::jsonb),
    'by_board', coalesce((
      select jsonb_object_agg(selected_board, cnt)
      from (select selected_board, count(*) as cnt from public.profiles group by selected_board) t
    ), '{}'::jsonb),
    'by_stream', coalesce((
      select jsonb_object_agg(coalesce(nullif(selected_stream, ''), 'Class 9-10'), cnt)
      from (select selected_stream, count(*) as cnt from public.profiles group by selected_stream) t
    ), '{}'::jsonb),
    'by_exam', coalesce((
      select jsonb_object_agg(selected_exam, cnt)
      from (select selected_exam, count(*) as cnt from public.profiles group by selected_exam) t
    ), '{}'::jsonb),
    'recent_flags', coalesce((
      select jsonb_agg(row_to_json(f))
      from (
        select sf.id, sf.reason, sf.meta, sf.created_at, p.nickname
        from public.suspicious_flags sf
        left join public.profiles p on p.id = sf.user_id
        where sf.resolved = false
        order by sf.created_at desc
        limit 10
      ) f
    ), '[]'::jsonb)
  ) into v_res;

  return v_res;
end;
$$;
grant execute on function public.get_admin_stats() to authenticated;

create or replace function public.resolve_suspicious_flag(p_flag_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'ADMIN_ONLY'; end if;
  update public.suspicious_flags set resolved = true where id = p_flag_id;
  return true;
end;
$$;
grant execute on function public.resolve_suspicious_flag(uuid) to authenticated;

create or replace function public.delete_my_account()
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  delete from auth.users where id = v_uid;
  return true;
end;
$$;
grant execute on function public.delete_my_account() to authenticated;

-- 11. Seed full Class 9–12 / UP Board / CBSE / PCM / PCB / Commerce / Arts Subjects
insert into public.subjects (id, name, hi_name, icon, grad, description, sort_order, boards, classes, streams) values
  ('phy', 'Physics', 'भौतिक विज्ञान', '⚡', 'linear-gradient(135deg,#0ea5e9,#2563eb)', 'Mechanics, Optics, Electrostatics', 1, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12","Dropper"]'::jsonb, '["PCM","PCB","PCMB"]'::jsonb),
  ('chem', 'Chemistry', 'रसायन विज्ञान', '🧪', 'linear-gradient(135deg,#10b981,#0d9488)', 'Organic, Inorganic & Physical', 2, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12","Dropper"]'::jsonb, '["PCM","PCB","PCMB"]'::jsonb),
  ('math', 'Mathematics', 'गणित', '∑', 'linear-gradient(135deg,#f59e0b,#ea580c)', 'Algebra, Calculus, Matrices, Vectors', 3, '["UP Board","CBSE"]'::jsonb, '["Class 9","Class 10","Class 11","Class 12","Dropper"]'::jsonb, '["PCM","PCMB","Commerce"]'::jsonb),
  ('bio', 'Biology', 'जीव विज्ञान', '🧬', 'linear-gradient(135deg,#14b8a6,#0ea5e9)', 'NCERT Line-by-Line · NEET', 4, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12","Dropper"]'::jsonb, '["PCB","PCMB"]'::jsonb),
  ('sci', 'Science', 'विज्ञान', '🔬', 'linear-gradient(135deg,#06b6d4,#10b981)', 'Physics, Chemistry & Biology (9–10)', 5, '["UP Board","CBSE"]'::jsonb, '["Class 9","Class 10"]'::jsonb, '[]'::jsonb),
  ('sst', 'Social Science', 'सामाजिक विज्ञान', '🌍', 'linear-gradient(135deg,#f97316,#f59e0b)', 'History, Geography, Civics & Eco', 6, '["UP Board","CBSE"]'::jsonb, '["Class 9","Class 10"]'::jsonb, '[]'::jsonb),
  ('eng', 'English', 'अंग्रेज़ी', '📖', 'linear-gradient(135deg,#6366f1,#0ea5e9)', 'Prose, Poetry & Grammar', 7, '["UP Board","CBSE"]'::jsonb, '["Class 9","Class 10","Class 11","Class 12"]'::jsonb, '["PCM","PCB","PCMB","Commerce","Arts"]'::jsonb),
  ('hin', 'Hindi', 'हिन्दी', '✍️', 'linear-gradient(135deg,#ec4899,#f97316)', 'गद्य, पद्य और व्याकरण', 8, '["UP Board","CBSE"]'::jsonb, '["Class 9","Class 10","Class 11","Class 12"]'::jsonb, '["PCM","PCB","PCMB","Commerce","Arts"]'::jsonb),
  ('cs', 'Computer / IT', 'कंप्यूटर / आईटी', '💻', 'linear-gradient(135deg,#3b82f6,#6366f1)', 'Python, SQL & IT Basics', 9, '["UP Board","CBSE"]'::jsonb, '["Class 9","Class 10","Class 11","Class 12"]'::jsonb, '["PCM","PCMB","Commerce"]'::jsonb),
  ('acc', 'Accountancy', 'लेखाशास्त्र', '📊', 'linear-gradient(135deg,#059669,#0284c7)', 'Ledger, Partnership & Company Accounts', 10, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Commerce"]'::jsonb),
  ('bst', 'Business Studies', 'व्यवसाय अध्ययन', '💼', 'linear-gradient(135deg,#0d9488,#0891b2)', 'Management, Marketing & Finance', 11, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Commerce"]'::jsonb),
  ('eco', 'Economics', 'अर्थशास्त्र', '📈', 'linear-gradient(135deg,#10b981,#f59e0b)', 'Micro, Macro & Indian Economy', 12, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Commerce","Arts"]'::jsonb),
  ('hist', 'History', 'इतिहास', '🏛️', 'linear-gradient(135deg,#d97706,#b45309)', 'Ancient, Medieval & Modern History', 13, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Arts"]'::jsonb),
  ('geo', 'Geography', 'भूगोल', '🗺️', 'linear-gradient(135deg,#0ea5e9,#059669)', 'Physical & Human Geography', 14, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Arts"]'::jsonb),
  ('pol', 'Political Science', 'राजनीति विज्ञान', '⚖️', 'linear-gradient(135deg,#6366f1,#2563eb)', 'Constitution & World Politics', 15, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Arts"]'::jsonb),
  ('soc', 'Sociology', 'समाजशास्त्र', '👥', 'linear-gradient(135deg,#8b5cf6,#06b6d4)', 'Society, Culture & Social Change', 16, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Arts"]'::jsonb)
on conflict (id) do update set
  boards = excluded.boards,
  classes = excluded.classes,
  streams = excluded.streams,
  sort_order = excluded.sort_order;
