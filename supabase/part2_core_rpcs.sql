-- StudySphere SQL 2/4: Triggers, Public MCQs, Leaderboard & XP Helper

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
