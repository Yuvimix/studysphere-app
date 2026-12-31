import { SUPPORT_EMAIL } from '@/lib/utils';
import Link from 'next/link';

export const metadata = {
  title: 'Privacy Policy — StudySphere',
  description: 'Minor-safe, DPDP-friendly privacy policy for StudySphere students and parents.',
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen p-4 sm:p-8 flex justify-center" style={{ background: 'var(--bg-base)' }}>
      <article className="glass rounded-[28px] p-6 sm:p-10 max-w-3xl w-full space-y-5 my-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold">Privacy Policy</h1>
          <Link href="/" className="glass-btn rounded-full px-4 py-2 text-[13.5px] font-bold">
            ← Back to App
          </Link>
        </div>
        <p className="text-[13.5px]" style={{ color: 'var(--text-dim)' }}>
          Last updated: December 31, 2026 · Designed to be minor-safe &amp; DPDP-friendly (India)
        </p>

        <section className="space-y-2 text-[15px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
          <h2 className="text-[17px] font-bold" style={{ color: 'var(--text-main)' }}>
            1. Minimal Data Collection
          </h2>
          <p>
            StudySphere only stores what is needed for your study progress: an email address (when you sign
            in), a public nickname you pick, a built-in emoji avatar, your selected Class/Board/Stream/Exam,
            bookmarks, completed chapters, mistake book IDs, XP, streak, terms acceptance timestamp, and study
            time totals. We do <b>not</b> collect phone numbers, home addresses, contacts, camera photos,
            microphone audio, or GPS location.
          </p>
        </section>

        <section className="space-y-2 text-[15px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
          <h2 className="text-[17px] font-bold" style={{ color: 'var(--text-main)' }}>
            2. Under-18 &amp; Parent / Guardian Notice
          </h2>
          <p>
            StudySphere is built for Class 9–12, UP Board, CBSE, JEE &amp; NEET learners, many of whom are
            under 18. Parents or guardians are encouraged to review their child’s account anytime. There is{' '}
            <b>no unmoderated public chat, no DMs, no real-photo uploads</b>, and leaderboard rankings display
            only nicknames and emoji avatars — never email addresses.
          </p>
        </section>

        <section className="space-y-2 text-[15px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
          <h2 className="text-[17px] font-bold" style={{ color: 'var(--text-main)' }}>
            3. Private In-App Storage &amp; Offline Downloads
          </h2>
          <p>
            StudySphere does <b>not</b> request broad Android device storage permissions or export files to
            your public Downloads folder. Saved Notes, Formula Sheets, and Audio revisions stay inside private
            in-app storage (<code>IndexedDB</code>), protected with a subtle account watermark, and can be
            deleted individually or cleared all at once anytime from <b>Saved → Clear All</b>.
          </p>
        </section>

        <section className="space-y-2 text-[15px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
          <h2 className="text-[17px] font-bold" style={{ color: 'var(--text-main)' }}>
            4. Security &amp; Official Content Policy (DMCA)
          </h2>
          <p>
            Passwords and authentication tokens are managed securely by Supabase Auth over HTTPS. Admin
            controls are locked by server-side Row-Level Security (RLS). We link only to official public
            resources (such as <code>ncert.nic.in</code>), embedded YouTube videos, and original notes. To
            report any content issue, use the in-app <b>Report Bug</b> button.
          </p>
        </section>

        <section className="space-y-2 text-[15px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
          <h2 className="text-[17px] font-bold" style={{ color: 'var(--text-main)' }}>
            5. 1-Click Account &amp; Data Deletion
          </h2>
          <p>
            You can export your data or permanently delete your account and all cloud/local records anytime
            from <b>Profile → Delete Account &amp; Data</b>.
          </p>
        </section>

        <div
          className="pt-3 border-t flex flex-wrap items-center justify-between gap-3 text-[13.5px]"
          style={{ borderColor: 'var(--glass-border)' }}
        >
          <Link href="/terms" className="underline font-semibold" style={{ color: 'var(--accent-1)' }}>
            Terms of Service
          </Link>
          <span style={{ color: 'var(--text-dim)' }}>
            {SUPPORT_EMAIL ? (
              <>
                Contact:{' '}
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="underline"
                  style={{ color: 'var(--accent-1)' }}
                >
                  {SUPPORT_EMAIL}
                </a>
              </>
            ) : (
              'Support: Profile → Report Bug inside app'
            )}
          </span>
        </div>
      </article>
    </main>
  );
}
