-- ============================================================================
-- StudySphere Supabase Schema + Strict Row-Level Security (RLS)
-- Admin Email: your-admin-email@example.com
-- Safe for Class 9-12 (minor-friendly): no phone/address/contacts stored!
-- ============================================================================

-- 1. Helper: check if current authenticated user is the Admin
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'your-admin-email@example.com';
$$;

-- 2. User Profiles (nickname-only leaderboard; email kept private)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default 'Student' check (char_length(nickname) between 2 and 24),
  selected_class text not null default 'Class 12',
  selected_board text not null default 'CBSE',
  selected_exam text not null default 'JEE',
  lang text not null default 'en' check (lang in ('en', 'hi')),
  xp integer not null default 0 check (xp >= 0 and xp <= 1000000),
  streak integer not null default 1 check (streak >= 0),
  freezes integer not null default 1 check (freezes >= 0 and freezes <= 10),
  bookmarks jsonb not null default '[]'::jsonb,
  completed_notes jsonb not null default '[]'::jsonb,
  completed_videos jsonb not null default '[]'::jsonb,
  completed_audios jsonb not null default '[]'::jsonb,
  mistake_ids jsonb not null default '[]'::jsonb,
  solved_quiz_count integer not null default 0 check (solved_quiz_count >= 0),
  pomo_done_count integer not null default 0 check (pomo_done_count >= 0),
  updated_at timestamptz not null default now()
);

-- Public privacy-safe leaderboard view (exposes ONLY nickname, track, xp, streak!)
create or replace view public.public_leaderboard as
  select nickname, selected_class, selected_board, selected_exam, xp, streak
  from public.profiles
  order by xp desc
  limit 50;

-- 3. Subjects
create table if not exists public.subjects (
  id text primary key,
  name text not null,
  hi_name text not null,
  icon text not null default '📘',
  grad text not null default 'linear-gradient(135deg,#0ea5e9,#2563eb)',
  description text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4. Chapters (Notes / PDF / YouTube Video / Audio / Formula Flashcards)
create table if not exists public.chapters (
  id text primary key,
  subject_id text not null references public.subjects(id) on delete cascade,
  board text not null default 'CBSE',
  class_level text not null default 'Class 12',
  exam_focus text not null default 'Boards',
  chapter_num text not null default 'Ch 1',
  title text not null,
  hi_title text not null,
  duration text not null default '15 min read',
  summary text not null default '',
  formulas jsonb not null default '[]'::jsonb,
  pdf_url text not null default '' check (pdf_url = '' or pdf_url ~ '^https://'),
  video_title text not null default '',
  video_url text not null default '' check (video_url = '' or video_url ~ '^https://'),
  audio_title text not null default '',
  audio_url text not null default '' check (audio_url = '' or audio_url ~ '^https://'),
  audio_length text not null default '04:00',
  published boolean not null default true,
  created_at timestamptz not null default now()
);

-- 5. MCQs (Single & Bulk CSV/Paste imports)
create table if not exists public.mcqs (
  id text primary key,
  subject_id text not null references public.subjects(id) on delete cascade,
  chapter_id text references public.chapters(id) on delete set null,
  board text not null default 'CBSE',
  class_level text not null default 'Class 12',
  exam_focus text not null default 'JEE',
  language text not null default 'en' check (language in ('en', 'hi')),
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  question text not null,
  options jsonb not null check (jsonb_array_length(options) = 4),
  correct_index integer not null check (correct_index between 0 and 3),
  explanation text not null default '',
  published boolean not null default true,
  created_at timestamptz not null default now()
);

-- 6. Flashcards (Swipe Left = Revise, Right = Got It)
create table if not exists public.flashcards (
  id text primary key,
  subject_id text not null references public.subjects(id) on delete cascade,
  chapter_id text references public.chapters(id) on delete set null,
  front_text text not null,
  back_text text not null,
  created_at timestamptz not null default now()
);

-- 7. Notifications / Board Alerts
create table if not exists public.notifications (
  id text primary key,
  title text not null,
  body text not null,
  target_board text not null default 'All',
  target_class text not null default 'All',
  created_at timestamptz not null default now()
);

-- 8. Exam Countdowns
create table if not exists public.exam_countdowns (
  id text primary key,
  label text not null,
  target_date date not null,
  updated_at timestamptz not null default now()
);

-- 9. Bug Reports / Student Feedback (write-only for students, read/resolve for Admin!)
create table if not exists public.bug_reports (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
  message text not null check (char_length(message) between 3 and 1000),
  page_hint text not null default '',
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY (RLS) ON EVERY TABLE
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.mcqs enable row level security;
alter table public.flashcards enable row level security;
alter table public.notifications enable row level security;
alter table public.exam_countdowns enable row level security;
alter table public.bug_reports enable row level security;

-- Profiles: users read/update/delete ONLY their own row; admin can read all
drop policy if exists "profiles_self_select" on public.profiles;
create policy "profiles_self_select" on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_self_insert" on public.profiles;
create policy "profiles_self_insert" on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_self_update" on public.profiles;
create policy "profiles_self_update" on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles_self_delete" on public.profiles;
create policy "profiles_self_delete" on public.profiles for delete
  using (auth.uid() = id);

-- Study content: everyone reads published content; ONLY Admin can insert/update/delete!
drop policy if exists "subjects_read" on public.subjects;
create policy "subjects_read" on public.subjects for select using (true);
drop policy if exists "subjects_admin_write" on public.subjects;
create policy "subjects_admin_write" on public.subjects for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "chapters_read" on public.chapters;
create policy "chapters_read" on public.chapters for select
  using (published = true or public.is_admin());
drop policy if exists "chapters_admin_write" on public.chapters;
create policy "chapters_admin_write" on public.chapters for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "mcqs_read" on public.mcqs;
create policy "mcqs_read" on public.mcqs for select
  using (published = true or public.is_admin());
drop policy if exists "mcqs_admin_write" on public.mcqs;
create policy "mcqs_admin_write" on public.mcqs for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "flashcards_read" on public.flashcards;
create policy "flashcards_read" on public.flashcards for select using (true);
drop policy if exists "flashcards_admin_write" on public.flashcards;
create policy "flashcards_admin_write" on public.flashcards for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "notifications_read" on public.notifications;
create policy "notifications_read" on public.notifications for select using (true);
drop policy if exists "notifications_admin_write" on public.notifications;
create policy "notifications_admin_write" on public.notifications for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "countdowns_read" on public.exam_countdowns;
create policy "countdowns_read" on public.exam_countdowns for select using (true);
drop policy if exists "countdowns_admin_write" on public.exam_countdowns;
create policy "countdowns_admin_write" on public.exam_countdowns for all
  using (public.is_admin()) with check (public.is_admin());

-- Bug reports: anyone signed-in (or anon) can submit; ONLY Admin can read/resolve/delete!
drop policy if exists "bugs_insert" on public.bug_reports;
create policy "bugs_insert" on public.bug_reports for insert with check (true);
drop policy if exists "bugs_admin_read" on public.bug_reports;
create policy "bugs_admin_read" on public.bug_reports for select using (public.is_admin());
drop policy if exists "bugs_admin_update" on public.bug_reports;
create policy "bugs_admin_update" on public.bug_reports for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "bugs_admin_delete" on public.bug_reports;
create policy "bugs_admin_delete" on public.bug_reports for delete using (public.is_admin());

-- Anti-cheat: cap single-request XP jumps inside profiles updates (max +250 XP per update)
create or replace function public.guard_profile_xp()
returns trigger
language plpgsql
as $$
begin
  if not public.is_admin() then
    if new.xp > old.xp + 250 then
      new.xp := old.xp + 250;
    end if;
    if new.xp < 0 then
      new.xp := 0;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_xp on public.profiles;
create trigger trg_guard_profile_xp
before update on public.profiles
for each row execute function public.guard_profile_xp();

-- Seed initial subjects (safe upsert)
insert into public.subjects (id, name, hi_name, icon, grad, description, sort_order) values
  ('phy', 'Physics', 'भौतिक विज्ञान', '⚡', 'linear-gradient(135deg,#0ea5e9,#2563eb)', 'Mechanics, Optics, Electrostatics', 1),
  ('chem', 'Chemistry', 'रसायन विज्ञान', '🧪', 'linear-gradient(135deg,#10b981,#0d9488)', 'Organic, Inorganic & Physical', 2),
  ('math', 'Mathematics', 'गणित', '∑', 'linear-gradient(135deg,#f59e0b,#ea580c)', 'Calculus, Matrices, Vectors', 3),
  ('bio', 'Biology', 'जीव विज्ञान', '🧬', 'linear-gradient(135deg,#14b8a6,#0ea5e9)', 'NCERT Line-by-Line · NEET', 4)
on conflict (id) do nothing;

insert into public.exam_countdowns (id, label, target_date) values
  ('jee', 'JEE Main Session', '2027-01-24'),
  ('boards', 'Board Exams (CBSE / UP)', '2027-02-18'),
  ('neet', 'NEET UG', '2027-05-02')
on conflict (id) do nothing;
