# StudySphere 🚀

A zero-budget, Liquid Glass **Study App** for **Class 9–12, Dropper, UP Board, CBSE, JEE & NEET** — designed for Android tablets (like Xiaomi Pad 8), phones, and desktop browsers.

- **Live App:** [https://studysphere-app-five.vercel.app](https://studysphere-app-five.vercel.app)
- **Default Theme:** Light Glass *(with instant Dark Glass toggle)*
- **Languages:** English + Hindi (`EN / हिं`)
- **Admin Access:** Locked strictly by Supabase Row-Level Security (RLS) and server-side RPC verification *(no personal emails stored in source code)*

## Key Features
- **Fast 120Hz/144Hz Mobile UI:** Lightweight Liquid Glass surfaces on mobile, dynamic code splitting, isolated Pomodoro timer, debounced storage sync, and instant tab transitions
- **Clean 4-Tab Flow (`Home · Study · Saved · Profile`):**
  - **Home:** Greeting & clickable Track pill, your subjects right up top, **all matching exam countdowns** for your active exams, one **`Study`** & one **`Saved & Downloads`** shortcut, track-scoped **`Continue Studying`**, compact Level/XP + 7-day goal & Focus Timer
  - **Study:** Vertical drill-down **`Subjects` → ALL Chapters → Chapter Menu** (`Video`, `Notes`, `Formula`, `Audio`, `MCQs` — nothing auto-opened!)
  - **Saved:** 5 unified sections (**`Notes`**, **`Formulas`**, **`Audio`**, **`Bookmarks`**, **`Mistakes`**) with live storage meter, `Clear All`, and offline status banner
  - **Profile:** Leaderboard (`All India / My Track`), Achievements, Streak Freeze, Admin Panel (admin-only), Privacy & Terms, Data Export & 1-Click Account Deletion
- **Combined Tracks, Only Your Subjects:** Regular Class 11–12 get Board + JEE or Board + NEET together (PCMB gets Board + JEE + NEET); Dropper is pure PCM (JEE), PCB (NEET), or PCMB (JEE + NEET). Subjects, chapters, MCQs, search, syllabus percent & countdowns stay scoped to your own track — zero mixing from other students' tracks.
- **6 Separate Editable Exam Dates:** `CBSE 10`, `CBSE 12`, `UP 10`, `UP 12`, `JEE`, `NEET`
- **Private In-App Offline Downloads & Protection:** Notes, Formula Sheets, and Audio stored privately in `IndexedDB` (no public `Downloads/` export), `Download` → `Open Offline` + `Delete` swap, subtle `StudySphere · Nickname` watermark, and real `<audio>` `mm:ss` seek + `MediaSession` controls
- **Zero-Code Admin Panel:** Cascading filters, NCERT syllabus quick-pick, batch draft loader, `No PDF` / `No Video` / `No MCQ` badges, `Export CSV`, Bulk MCQ/Flashcard CSV import, 6-exam date editor, Bug/Report inbox, and JSON backup
- **Security & Automated Checks:** Strict CSP (`next.config.mjs`), Supabase RLS (`supabase/part1_tables.sql`–`part5_optional_extras.sql`), **Biome**, **TypeScript**, **Node Smoke Tests**, **Gitleaks**, **OSV-Scanner**, **CodeQL**, and **Dependabot**

---

## Live Setup & Launch Checklist

### 1. Supabase (Auth + Database)
1. Create a **Free** project on [supabase.com](https://supabase.com) (region: **Mumbai** or **Singapore**).
2. Open **SQL Editor → New Query** and run in order:
   - `supabase/part1_tables.sql` *(replace `your-admin-email@example.com` inside the SQL Editor only — never commit your personal email to public GitHub!)*
   - `supabase/part2_core_rpcs.sql`
   - `supabase/part3_activity_admin_rpcs.sql`
   - `supabase/part4_seed_subjects.sql`
   - `supabase/part5_optional_extras.sql` *(optional extra columns: `formula_pdf_url`, `image_url`, `telegram_*`, `terms_accepted_at`)*
3. Under **Authentication → URL Configuration**:
   - **Site URL:** your live Vercel URL (`https://your-app.vercel.app`)
   - **Redirect URLs:** add both your Vercel URL and `app.studysphere.android://auth` (for native Google Sign-In inside the Android APK!)

### 2. Vercel Environment Variables
Under **Project → Settings → Environment Variables**, configure:
- `NEXT_PUBLIC_SUPABASE_URL` = *(your Supabase Project URL)*
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` = *(your Supabase anon/publishable key)*
- `NEXT_PUBLIC_ADMIN_EMAIL` = *(optional UI hint; real access is enforced by Supabase RLS)*
- `NEXT_PUBLIC_SUPPORT_EMAIL` = *(optional dedicated app support email shown on Privacy & Terms pages)*

### 3. Android Release Readiness
- Test Google Sign-In deep-link redirect on the latest Capacitor APK built by GitHub Actions (`.github/workflows/build-apk.yml`).
- Before Play Store submission: generate a **permanent Android Release Keystore** to sign `.aab` bundles (keep it backed up privately — never commit to GitHub).

## Local Development & Quality Checks
```bash
npm install
cp .env.example .env.local
npm run dev

# Verification suite
npm run lint
npm run typecheck
npm test
npm run build
```

