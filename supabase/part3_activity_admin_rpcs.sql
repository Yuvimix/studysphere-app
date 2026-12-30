-- StudySphere SQL 3/4: Anti-Cheat MCQ, Timer, Admin Stats & Delete RPCs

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
