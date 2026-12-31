-- StudySphere Optional SQL 5/5: Extra PDF, Diagram & Telegram Fields
-- Safe non-destructive migration (IF NOT EXISTS).
-- App works fine even before running this!

alter table public.chapters add column if not exists formula_pdf_url text not null default '';
alter table public.chapters add column if not exists image_url text not null default '';
alter table public.mcqs add column if not exists image_url text not null default '';
alter table public.app_settings add column if not exists telegram_enabled boolean not null default false;
alter table public.app_settings add column if not exists telegram_url text not null default '';
alter table public.profiles add column if not exists terms_accepted_at timestamptz;
