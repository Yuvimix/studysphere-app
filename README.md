# StudySphere 🚀

A zero-budget, Liquid Glass **Study App** for **Class 9–12, UP Board, CBSE, JEE & NEET** — designed for Android tablets (like Xiaomi Pad 8), phones, and desktop browsers.

- **Default Theme:** Light Glass *(with instant Dark Glass toggle)*
- **Languages:** English + Hindi (`EN / हिं`)
- **Admin Email (locked by Supabase RLS):** `dcironmangamer@gmail.com`

## Features Included (v1)
- Smooth **144Hz Liquid Glass UI** with GPU-safe radial aurora orbs & sliding glass pills (no blank-screen blur bugs on Android WebView!)
- **Left / Right Swipe Gestures** between tabs (**Home · Study Hub · Quiz · Profile**) and inside chapters (**Notes · Video · Audio · MCQ**) + **Edge-Swipe Back**
- **3 Extra Game-Changers:** **Exam Countdown**, **Formula Flashcards (Swipe Left/Right)**, and **Auto Mistake Book**
- **XP, Levels, Daily Streak + Streak Freeze, Daily Missions, Badges, Privacy-Safe Nickname Leaderboard, Pomodoro Focus Timer (`25m / 5m`)**
- **Zero-Code Admin Panel:** `Board → Class → Subject → Chapter` dropdowns, add Notes/PDF/YouTube/Audio, **Single + Bulk CSV Upload + Bulk Copy-Paste MCQs**, Send Notifications, Update Exam Countdowns, Bug Reports Inbox, and **1-Click JSON Backup**
- **Offline Downloads** (private in-app storage + safe `.txt` formula sheet download — no broad gallery/contacts permissions!)
- **Security & Auto Checks:** Strict CSP & headers (`next.config.mjs`), Supabase RLS (`supabase/schema.sql`), **Biome**, **TypeScript**, **Gitleaks**, **OSV-Scanner**, **CodeQL**, and **Dependabot**

---

## 5-Minute Live Setup Guide (Zero Coding!)

### Step 1: Set up Supabase (Login + Database)
1. Go to [supabase.com](https://supabase.com) and open/create a **Free** project (region: **Mumbai** or **Singapore**).
2. Open **SQL Editor → New Query**.
3. Copy-paste the entire contents of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
4. *(Optional Google Login)*: Go to **Authentication → Providers → Google** and enable Google Sign-In. Email/Password works out of the box!
5. Go to **Project Settings → API** and note your:
   - `Project URL` (`NEXT_PUBLIC_SUPABASE_URL`)
   - `anon` / `publishable` key (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)

### Step 2: Deploy Free on Vercel
1. Go to [vercel.com](https://vercel.com) → **Add New Project** → Import **`Yuvimix/studysphere-app`**.
2. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL` = *(your Supabase Project URL)*
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = *(your Supabase anon/publishable key)*
   - `NEXT_PUBLIC_ADMIN_EMAIL` = `dcironmangamer@gmail.com`
3. Click **Deploy**! You'll get a free live `https://...vercel.app` URL.
4. *(For Google Sign-In redirect)*: Add your live Vercel URL inside **Supabase → Authentication → URL Configuration → Site URL**.

### Step 3: Install on Xiaomi Pad 8 / Android
- Open your live Vercel URL in **Chrome** → menu **`⋮`** → **Install App / Add to Home Screen**.
- *(Later, to generate a standalone `.apk` file, paste your live URL into [PWABuilder](https://www.pwabuilder.com/) or wrap with Capacitor.)*

> **Note:** Even before adding Supabase keys, StudySphere runs seamlessly in **Local Demo Mode** with sample Class 9–12 / UP Board / CBSE / JEE / NEET content!

## Local Development
```bash
npm install
cp .env.example .env.local
npm run dev
```

## Quality Checks
```bash
npm run lint
npm run typecheck
npm run build
```
