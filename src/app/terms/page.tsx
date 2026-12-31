import { SUPPORT_EMAIL } from '@/lib/utils';
import Link from 'next/link';

export const metadata = {
  title: 'Terms & Conditions — StudySphere',
  description:
    'Terms & Conditions, student safety, fair play XP policy, and content guidelines for StudySphere.',
};

const SECTIONS = [
  {
    title: '1. Acceptance of Terms & Eligibility',
    body: [
      'By creating an account, signing in, or using StudySphere, you agree to these Terms & Conditions and our Privacy Policy. If you do not agree, please do not access or use the app.',
      'StudySphere is designed for Class 9–12, Dropper, UP Board, CBSE, JEE, NEET, and CUET learners. If you are under 18 years of age, you confirm that you are using StudySphere with the knowledge and guidance of a parent or legal guardian.',
    ],
  },
  {
    title: '2. Your Account & Security',
    body: [
      'You are responsible for keeping your login credentials secure and for all activity under your account. Do not share your password with anyone or attempt to access another student’s account.',
      'You may use StudySphere with a student-friendly public nickname and built-in avatar. Never include your phone number, home address, email address, or offensive words in your public nickname.',
    ],
  },
  {
    title: '3. Educational Purpose & Accuracy',
    body: [
      'StudySphere provides study notes, formula sheets, embedded lectures, audio recaps, flashcards, and practice MCQs strictly for educational revision.',
      'While we strive to keep content accurate and aligned with rationalized NCERT/Board syllabi, StudySphere is not affiliated with NCERT, CBSE, UPMSP, NTA, or any government body. Always verify official exam dates, syllabus updates, and rules on the respective official websites.',
    ],
  },
  {
    title: '4. Fair Play XP & Leaderboard Integrity',
    body: [
      'There is no daily XP cap for genuine studying — you earn XP fairly for reading notes, completing lectures, reviewing flashcards, finishing focus sessions, and solving MCQs.',
      'Automated scripts, bots, spam tapping, exploiting timers, using multiple fake accounts, or tampering with network requests to inflate XP or rankings are strictly prohibited. Such activity may be silently flagged, have XP adjusted, or lead to account suspension.',
    ],
  },
  {
    title: '5. Permitted Use & Restrictions',
    body: [
      'You may view, study, and download provided study sheets solely for your personal, non-commercial learning. You may not copy, resell, redistribute, scrape, reverse-engineer, or disrupt the app, database, or servers.',
    ],
  },
  {
    title: '6. Intellectual Property & Content Takedown (DMCA)',
    body: [
      'Original app code, UI design, and StudySphere-authored materials remain the property of StudySphere. Linked external resources (such as official NCERT textbooks, Google Drive PDFs, and embedded YouTube videos) belong to their respective owners and are governed by their own terms.',
      'If you believe any link or resource infringes your copyright or contains an error, report it immediately through the in-app Report Bug or Report Wrong Question option for prompt review and removal.',
    ],
  },
  {
    title: '7. Third-Party Services',
    body: [
      'StudySphere relies on trusted services such as Supabase (authentication & database), Google Sign-In, YouTube embeds, and official textbook/document links. We are not responsible for the availability, content, or privacy practices of external third-party websites.',
    ],
  },
  {
    title: '8. Free Core Access & Optional Future Packs',
    body: [
      'Core notes, formula sheets, MCQs, and progress tracking are free to use. In the future, optional supporter features or recommended study book links may be offered clearly and transparently with zero hidden charges.',
    ],
  },
  {
    title: '9. Account Deletion & Changes to Terms',
    body: [
      'You may permanently delete your account and associated cloud/local data anytime from Profile → Delete Account & Data. We may update these Terms as StudySphere grows; continued use after an update indicates acceptance of the revised Terms.',
    ],
  },
  {
    title: '10. Limitation of Liability & Governing Law',
    body: [
      'StudySphere is provided on an “as-is” and “as-available” basis without warranties of uninterrupted availability or guaranteed exam results. These Terms are governed by the laws of India.',
    ],
  },
];

export default function TermsPage() {
  return (
    <main className="min-h-screen p-4 sm:p-8 flex justify-center" style={{ background: 'var(--bg-base)' }}>
      <article className="glass rounded-[28px] p-6 sm:p-10 max-w-3xl w-full space-y-5 my-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold">Terms &amp; Conditions</h1>
          <Link href="/" className="glass-btn rounded-full px-4 py-2 text-[12.5px] font-bold">
            ← Back to App
          </Link>
        </div>
        <p className="text-[13.5px]" style={{ color: 'var(--text-dim)' }}>
          Last updated: December 31, 2026 · Applicable to all StudySphere users
        </p>

        <div className="space-y-5">
          {SECTIONS.map((sec) => (
            <section
              key={sec.title}
              className="space-y-2 text-[15px] leading-relaxed"
              style={{ color: 'var(--text-sub)' }}
            >
              <h2 className="text-[17px] font-bold" style={{ color: 'var(--text-main)' }}>
                {sec.title}
              </h2>
              {sec.body.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </section>
          ))}
        </div>

        <div
          className="pt-4 border-t flex flex-wrap items-center justify-between gap-3 text-[13.5px]"
          style={{ borderColor: 'var(--glass-border)' }}
        >
          <Link href="/privacy" className="underline font-semibold" style={{ color: 'var(--accent-1)' }}>
            Privacy Policy
          </Link>
          <span className="text-[13px]" style={{ color: 'var(--text-dim)' }}>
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
              'Questions? Use in-app Report Bug / Feedback.'
            )}
          </span>
        </div>
      </article>
    </main>
  );
}
