'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Check,
  Eye,
  EyeOff,
  FileText,
  Layers,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { useState } from 'react';

export function SplashScreen() {
  return (
    <motion.div
      key="studysphere-splash"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 select-none overflow-hidden"
      style={{ background: 'var(--bg-base)' }}
      aria-label="Loading StudySphere"
    >
      {/* GPU-safe soft aurora backdrop */}
      <div className="orb-layer" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      <div className="relative z-10 flex flex-col items-center text-center">
        {/* Emblem with subtle expanding halo */}
        <div className="relative flex items-center justify-center">
          <motion.div
            initial={{ scale: 0.72, opacity: 0.55 }}
            animate={{ scale: 1.48, opacity: 0 }}
            transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
            className="absolute w-24 h-24 rounded-[30px]"
            style={{ background: 'var(--accent-grad)' }}
            aria-hidden="true"
          />
          <motion.div
            initial={{ scale: 0.6, opacity: 0, rotate: -10 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 22, mass: 0.85 }}
            className="w-24 h-24 rounded-[30px] flex items-center justify-center text-white shadow-2xl relative"
            style={{ background: 'var(--accent-grad)' }}
          >
            <Layers className="w-12 h-12" strokeWidth={2.2} />
          </motion.div>
        </div>

        {/* Wordmark */}
        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 text-3xl sm:text-4xl font-extrabold tracking-tight"
          style={{ color: 'var(--text-main)' }}
        >
          StudySphere
        </motion.h1>

        {/* Tagline */}
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="mt-1.5 text-[13.5px] font-medium"
          style={{ color: 'var(--text-sub)' }}
        >
          Class 9–12 · Boards · JEE · NEET
        </motion.p>

        {/* Minimal loading bar */}
        <div className="mt-7 w-32 h-1.5 rounded-full overflow-hidden bg-slate-400/20">
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 1.05, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="h-full origin-left rounded-full"
            style={{ background: 'var(--xp-grad)' }}
          />
        </div>
      </div>
    </motion.div>
  );
}

interface AuthGateProps {
  isSupabaseConfigured: boolean;
  authMode: 'signin' | 'signup';
  setAuthMode: (mode: 'signin' | 'signup') => void;
  authNick: string;
  setAuthNick: (v: string) => void;
  authEmail: string;
  setAuthEmail: (v: string) => void;
  authPassword: string;
  setAuthPassword: (v: string) => void;
  showPassword: boolean;
  setShowPassword: (v: boolean | ((p: boolean) => boolean)) => void;
  authBusy: boolean;
  authError: string;
  authMsg: string;
  termsAccepted: boolean;
  onToggleTerms: (next: boolean) => void;
  onClearMessages: () => void;
  onGoogleSignIn: () => void;
  onEmailAuth: (e: React.FormEvent) => void;
  onForgotPassword: () => void;
  onResendVerification: () => void;
}

const TERMS_SUMMARY = [
  {
    heading: '1. Acceptance & Under-18 Guidance',
    text: 'By signing in to StudySphere, you agree to these Terms & Conditions and our Privacy Policy. If you are under 18, please use StudySphere with a parent or guardian’s knowledge.',
  },
  {
    heading: '2. Account & Safe Nicknames',
    text: 'Keep your password private. Public nicknames must be respectful and must never contain phone numbers, emails, or impersonation.',
  },
  {
    heading: '3. Educational Purpose',
    text: 'Notes, formula sheets, videos, audio recaps, and MCQs support exam preparation for Class 9–12, UP Board, CBSE, JEE, NEET & CUET. Always verify official dates and syllabi on official board websites.',
  },
  {
    heading: '4. Fair Play XP & Anti-Cheat',
    text: 'There is no daily XP cap for honest studying. Bots, scripts, spam clicking, or tampering with timers/XP are prohibited and may be flagged or reset.',
  },
  {
    heading: '5. Official Content & Takedown',
    text: 'External textbook links, PDFs, and YouTube lectures belong to their respective owners. Use the in-app Report Bug / Wrong Question button for prompt removal or fixes.',
  },
  {
    heading: '6. Free Core & Optional Packs',
    text: 'Core study material and progress tracking remain free. Any optional future study packs or book links will be clearly labeled with zero hidden charges.',
  },
  {
    heading: '7. Data Deletion & Governing Law',
    text: 'You can permanently delete your account and all cloud/local data anytime in Profile → Delete Account & Data. Governed by the laws of India.',
  },
];

const PRIVACY_SUMMARY = [
  {
    heading: '1. Minimal Data Only',
    text: 'We only store your sign-in email, chosen nickname, built-in emoji avatar, Class/Board/Stream/Exam track, bookmarks, progress, XP, and streaks. We never collect phone numbers, contacts, home addresses, camera photos, mic audio, or GPS location.',
  },
  {
    heading: '2. Minor-Safe by Design',
    text: 'There is no public chat, no DMs, and no personal photo uploads. Leaderboards show only nicknames and emoji avatars — never email addresses.',
  },
  {
    heading: '3. No Broad Storage Permission',
    text: 'Downloaded sheets use standard browser downloads or private offline cache without asking for full device storage access.',
  },
  {
    heading: '4. Security & Control',
    text: 'Authentication and passwords are handled securely by Supabase over HTTPS with server-side Row-Level Security. You can export or permanently delete your account anytime.',
  },
];

export function AuthGate({
  isSupabaseConfigured,
  authMode,
  setAuthMode,
  authNick,
  setAuthNick,
  authEmail,
  setAuthEmail,
  authPassword,
  setAuthPassword,
  showPassword,
  setShowPassword,
  authBusy,
  authError,
  authMsg,
  termsAccepted,
  onToggleTerms,
  onClearMessages,
  onGoogleSignIn,
  onEmailAuth,
  onForgotPassword,
  onResendVerification,
}: AuthGateProps) {
  const [termsError, setTermsError] = useState(false);
  const [legalDoc, setLegalDoc] = useState<'none' | 'terms' | 'privacy'>('none');

  const requireTerms = (): boolean => {
    if (termsAccepted) return true;
    setTermsError(true);
    return false;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireTerms()) return;
    onEmailAuth(e);
  };

  const handleGoogle = () => {
    if (!requireTerms()) return;
    onGoogleSignIn();
  };

  return (
    <motion.div
      key="studysphere-auth-gate"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      style={{ background: 'var(--bg-base)' }}
    >
      {/* Aurora background */}
      <div className="orb-layer" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
        <div className="orb orb-4" />
      </div>

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-5 items-center my-auto">
        {/* Brand Highlight Panel (full on tablet/desktop, compact header on phone) */}
        <div className="hidden lg:flex flex-col space-y-6 pr-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-14 h-14 rounded-[22px] flex items-center justify-center text-white shadow-xl shrink-0"
              style={{ background: 'var(--accent-grad)' }}
            >
              <Layers className="w-7 h-7" strokeWidth={2.2} />
            </div>
            <div>
              <div className="text-3xl font-extrabold tracking-tight">StudySphere</div>
              <div className="text-[14.5px] font-medium" style={{ color: 'var(--text-sub)' }}>
                Class 9–12 · UP Board · CBSE · JEE · NEET
              </div>
            </div>
          </div>

          <h2 className="text-[28px] leading-[1.2] font-extrabold tracking-tight">
            Focused study,{' '}
            <span className="bg-clip-text text-transparent" style={{ backgroundImage: 'var(--accent-grad)' }}>
              clean &amp; distraction-free.
            </span>
          </h2>

          <div className="space-y-3">
            {[
              {
                icon: BookOpen,
                title: 'Notes, Formulas & NCERT PDFs',
                desc: 'Organized by Board, Class, Stream & Chapter.',
              },
              {
                icon: Trophy,
                title: 'Fair XP, Streaks & Leaderboards',
                desc: 'Earn XP honestly as you read, watch & solve MCQs.',
              },
              {
                icon: Sparkles,
                title: 'Bilingual English & हिन्दी',
                desc: 'Switch medium or study track in one tap.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="glass rounded-[20px] p-3.5 flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-[14px]">{feat.title}</div>
                    <div className="text-[14px]" style={{ color: 'var(--text-sub)' }}>
                      {feat.desc}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Auth Glass Card */}
        <div className="glass-strong rounded-[28px] p-5 sm:p-7 w-full max-w-[440px] mx-auto space-y-4">
          {/* Mobile / Compact Brand Header */}
          <div className="flex flex-col items-center text-center lg:hidden pb-1">
            <div
              className="w-12 h-12 rounded-[18px] flex items-center justify-center text-white shadow-lg mb-2.5"
              style={{ background: 'var(--accent-grad)' }}
            >
              <Layers className="w-6 h-6" strokeWidth={2.2} />
            </div>
            <h1 className="text-[22px] font-extrabold tracking-tight leading-tight">StudySphere</h1>
            <p className="text-[13.5px] mt-0.5" style={{ color: 'var(--text-sub)' }}>
              Class 9–12 · Boards · JEE · NEET
            </p>
          </div>

          <div className="text-center lg:text-left">
            <h2 className="text-[19px] font-bold leading-tight">
              {!isSupabaseConfigured
                ? 'Welcome to StudySphere'
                : authMode === 'signin'
                  ? 'Sign in to continue'
                  : 'Create your student account'}
            </h2>
            <p className="text-[14px] mt-0.5" style={{ color: 'var(--text-dim)' }}>
              {authMode === 'signin'
                ? 'Save your progress, streak & bookmarks across devices.'
                : 'Next step: pick your Class, Board, Stream & Exam.'}
            </p>
          </div>

          {isSupabaseConfigured && (
            <div
              className="grid grid-cols-2 p-1 rounded-full gap-1"
              style={{ background: 'var(--glass-soft)', border: '1px solid var(--glass-border)' }}
            >
              {(['signin', 'signup'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setAuthMode(mode);
                    onClearMessages();
                  }}
                  className="rounded-full min-h-[38px] text-[14px] font-bold transition-colors cursor-pointer"
                  style={
                    authMode === mode
                      ? {
                          background: 'var(--pill-active)',
                          border: '1px solid var(--pill-active-border)',
                          color: 'var(--text-main)',
                        }
                      : { color: 'var(--text-sub)' }
                  }
                >
                  {mode === 'signin' ? 'Sign In' : 'Sign Up'}
                </button>
              ))}
            </div>
          )}

          {/* Google Sign-In */}
          {isSupabaseConfigured && (
            <>
              <button
                type="button"
                disabled={authBusy}
                onClick={handleGoogle}
                className="glass-btn w-full rounded-full min-h-[44px] text-[14.5px] font-bold flex items-center justify-center gap-2 disabled:opacity-55"
              >
                <span className="inline-flex w-5 h-5 rounded-full items-center justify-center text-[13.5px] font-extrabold bg-white text-slate-900 shadow-sm">
                  G
                </span>
                Continue with Google
              </button>
              <div className="flex items-center gap-3 text-[12px]" style={{ color: 'var(--text-dim)' }}>
                <div className="flex-1 h-px" style={{ background: 'var(--glass-border)' }} />
                <span>or with email</span>
                <div className="flex-1 h-px" style={{ background: 'var(--glass-border)' }} />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-2.5">
            {(!isSupabaseConfigured || authMode === 'signup') && (
              <input
                required
                value={authNick}
                onChange={(e) => setAuthNick(e.target.value)}
                placeholder="Public nickname (e.g. Aarav)"
                className="glass-input w-full rounded-2xl px-3.5 min-h-[44px] text-[14.5px]"
              />
            )}
            <input
              required={isSupabaseConfigured}
              type="email"
              autoComplete="email"
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              placeholder="Email address"
              className="glass-input w-full rounded-2xl px-3.5 min-h-[44px] text-[14.5px]"
            />
            {isSupabaseConfigured && (
              <div className="relative">
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="Password (min 6 characters)"
                  className="glass-input w-full rounded-2xl pl-3.5 pr-11 min-h-[44px] text-[14.5px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-full opacity-70 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            )}

            {/* Mandatory Terms & Conditions + Privacy Policy Acceptance */}
            <motion.div
              animate={termsError ? { x: [-6, 6, -4, 4, 0] } : { x: 0 }}
              transition={{ duration: 0.3 }}
              className="rounded-2xl p-3 flex items-start gap-2.5 transition-colors"
              style={{
                background: termsError
                  ? 'rgba(225,29,72,0.09)'
                  : termsAccepted
                    ? 'rgba(16,185,129,0.09)'
                    : 'var(--glass-soft)',
                border: `1px solid ${
                  termsError
                    ? 'rgba(225,29,72,0.48)'
                    : termsAccepted
                      ? 'rgba(16,185,129,0.38)'
                      : 'var(--glass-border)'
                }`,
              }}
            >
              <label className="relative mt-0.5 shrink-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  aria-label="Accept Terms & Conditions and Privacy Policy"
                  onChange={(e) => {
                    const next = e.target.checked;
                    onToggleTerms(next);
                    if (next) setTermsError(false);
                  }}
                  className="sr-only peer"
                />
                <span
                  className="w-5 h-5 rounded-md flex items-center justify-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-sky-500"
                  style={{
                    background: termsAccepted ? 'var(--accent-grad)' : 'var(--input-bg)',
                    border: `1.5px solid ${termsAccepted ? 'transparent' : termsError ? '#e11d48' : 'var(--text-dim)'}`,
                    color: '#fff',
                  }}
                >
                  {termsAccepted && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                </span>
              </label>
              <div className="text-[13.5px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
                I agree to the{' '}
                <button
                  type="button"
                  onClick={() => setLegalDoc('terms')}
                  className="font-bold underline cursor-pointer"
                  style={{ color: 'var(--accent-1)' }}
                >
                  Terms &amp; Conditions
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => setLegalDoc('privacy')}
                  className="font-bold underline cursor-pointer"
                  style={{ color: 'var(--accent-1)' }}
                >
                  Privacy Policy
                </button>
                .
                {termsError && (
                  <div className="text-[12px] font-semibold text-rose-600 mt-0.5">
                    Please accept Terms &amp; Conditions to continue.
                  </div>
                )}
              </div>
            </motion.div>

            {authError && (
              <div className="rounded-xl px-3 py-2 text-[13.5px] font-medium bg-rose-500/12 text-rose-600">
                {authError}
              </div>
            )}
            {authMsg && (
              <div className="rounded-xl px-3 py-2 text-[13.5px] font-medium bg-emerald-500/12 text-emerald-700">
                {authMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={authBusy}
              className="primary-btn w-full rounded-full min-h-[46px] text-[13.5px] font-bold disabled:opacity-55"
            >
              {authBusy
                ? 'Please wait...'
                : !isSupabaseConfigured
                  ? 'Continue to App'
                  : authMode === 'signin'
                    ? 'Sign In'
                    : 'Create Account'}
            </button>

            {isSupabaseConfigured && authMode === 'signin' && (
              <div className="flex items-center justify-between text-[13.5px] font-semibold pt-1">
                <button
                  type="button"
                  onClick={onForgotPassword}
                  className="cursor-pointer"
                  style={{ color: 'var(--accent-2)' }}
                >
                  Forgot Password?
                </button>
                <button
                  type="button"
                  onClick={onResendVerification}
                  className="cursor-pointer"
                  style={{ color: 'var(--text-sub)' }}
                >
                  Resend verify email
                </button>
              </div>
            )}
          </form>

          <div
            className="flex items-center justify-center gap-1.5 text-[12px] pt-1"
            style={{ color: 'var(--text-dim)' }}
          >
            <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--accent-2)' }} />
            <span>Minor-safe · No phone number or photo uploads</span>
          </div>
        </div>
      </div>

      {/* In-App Legal Reader Modal (so user never loses typed form inputs!) */}
      <AnimatePresence>
        {legalDoc !== 'none' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] bg-slate-950/45 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setLegalDoc('none');
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 14 }}
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              className="glass-strong rounded-[26px] w-[min(520px,100%)] max-h-[82dvh] flex flex-col overflow-hidden"
            >
              <div
                className="flex items-center justify-between px-5 py-3.5 border-b shrink-0"
                style={{ borderColor: 'var(--glass-border)' }}
              >
                <div className="flex items-center gap-2 font-bold text-[16px]">
                  <FileText className="w-4 h-4" style={{ color: 'var(--accent-1)' }} />
                  {legalDoc === 'terms' ? 'Terms & Conditions' : 'Privacy Policy'}
                </div>
                <button
                  type="button"
                  onClick={() => setLegalDoc('none')}
                  className="glass-btn w-8 h-8 rounded-full flex items-center justify-center"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="scroll-pane flex-1 px-5 py-4 space-y-3.5">
                {(legalDoc === 'terms' ? TERMS_SUMMARY : PRIVACY_SUMMARY).map((item) => (
                  <div key={item.heading} className="space-y-1">
                    <div className="font-bold text-[13.5px]">{item.heading}</div>
                    <p className="text-[14px] leading-relaxed" style={{ color: 'var(--text-sub)' }}>
                      {item.text}
                    </p>
                  </div>
                ))}
                <div className="pt-1 flex gap-3 text-[13.5px] font-semibold">
                  <a
                    href={legalDoc === 'terms' ? '/terms' : '/privacy'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                    style={{ color: 'var(--accent-1)' }}
                  >
                    Open full {legalDoc === 'terms' ? 'Terms' : 'Privacy'} page ↗
                  </a>
                </div>
              </div>
              <div
                className="px-5 py-3.5 border-t shrink-0 flex gap-2"
                style={{ borderColor: 'var(--glass-border)', background: 'var(--glass-strong)' }}
              >
                <button
                  type="button"
                  onClick={() => setLegalDoc('none')}
                  className="glass-btn rounded-full px-4 min-h-[42px] text-[14px] font-bold"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleTerms(true);
                    setTermsError(false);
                    setLegalDoc('none');
                  }}
                  className="primary-btn flex-1 rounded-full min-h-[42px] text-[14.5px] font-bold"
                >
                  I Agree &amp; Accept
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
