import Link from 'next/link';

export const metadata = {
  title: 'Terms of Service — StudySphere',
  description: 'Terms of use, fair play rules, and educational content policy for StudySphere.',
};

export default function TermsPage() {
  return (
    <main className="min-h-screen p-4 sm:p-8 flex justify-center" style={{ background: 'var(--bg-base)' }}>
      <article className="glass rounded-[28px] p-6 sm:p-10 max-w-3xl w-full space-y-5 my-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold">Terms of Service</h1>
          <Link href="/" className="glass-btn rounded-full px-4 py-2 text-[12.5px] font-bold">
            ← Back to App
          </Link>
        </div>
        <p className="text-[12.5px]" style={{ color: 'var(--text-dim)' }}>
          Last updated: December 29, 2026
        </p>

        <section className="space-y-2 text-[14px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
          <h2 className="text-[16px] font-bold" style={{ color: 'var(--text-main)' }}>
            1. Educational Purpose
          </h2>
          <p>
            StudySphere provides revision notes, formula sheets, embedded lectures, audio recaps, and MCQs for
            Class 9–12, UP Board, CBSE, JEE &amp; NEET exam preparation. Always verify critical exam dates,
            syllabi, and official notices on your board’s official website.
          </p>
        </section>

        <section className="space-y-2 text-[14px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
          <h2 className="text-[16px] font-bold" style={{ color: 'var(--text-main)' }}>
            2. Fair Play &amp; Leaderboard Rules
          </h2>
          <p>
            There is no daily XP cap for genuine studying. However, automated scripts, bots, spam clicking, or
            attempts to tamper with XP, timers, or MCQ grading are prohibited and silently flagged for review.
          </p>
        </section>

        <section className="space-y-2 text-[14px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
          <h2 className="text-[16px] font-bold" style={{ color: 'var(--text-main)' }}>
            3. Respectful Nicknames &amp; Third-Party Links
          </h2>
          <p>
            Public nicknames must remain student-friendly and must not contain phone numbers, emails, or
            impersonation. External links (such as NCERT or YouTube) are governed by their own policies.
          </p>
        </section>

        <section className="space-y-2 text-[14px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
          <h2 className="text-[16px] font-bold" style={{ color: 'var(--text-main)' }}>
            4. Content Takedown / Feedback
          </h2>
          <p>
            If you spot an error, broken link, or copyright concern, report it immediately via the in-app{' '}
            <b>Report Bug</b> or <b>Report Wrong Question</b> tool for prompt removal or correction.
          </p>
        </section>

        <div
          className="pt-3 border-t flex flex-wrap gap-3 text-[13px]"
          style={{ borderColor: 'var(--glass-border)' }}
        >
          <Link href="/privacy" className="underline font-semibold" style={{ color: 'var(--accent-1)' }}>
            Privacy Policy
          </Link>
        </div>
      </article>
    </main>
  );
}
