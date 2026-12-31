'use client';

import type { LangMode, UserState } from '@/lib/types';
import {
  AVATARS,
  CLASSES,
  STREAMS,
  buildWhatsAppShareUrl,
  formatStudentTrack,
  getActiveExams,
  getTrackOptionsForClass,
  isSeniorClass,
  resolveActiveTrackId,
  validateNickname,
} from '@/lib/utils';
import { Copy, KeyRound, Lock, Send, Share2, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ProfileSetupModalProps {
  mode: 'onboarding' | 'edit';
  user: UserState;
  hasPasswordAuth: boolean;
  onClose: () => void;
  onSave: (patch: Partial<UserState>) => Promise<void> | void;
  onChangePassword?: (newPass: string) => Promise<string | null>;
  onToast: (msg: string) => void;
}

export function ProfileSetupModal({
  mode,
  user,
  hasPasswordAuth,
  onClose,
  onSave,
  onChangePassword,
  onToast,
}: ProfileSetupModalProps) {
  const [nick, setNick] = useState(user.nickname || 'Student');
  const [avatar, setAvatar] = useState(user.avatar || '🎓');
  const [cls, setCls] = useState(user.selectedClass || 'Class 12');
  const [trackId, setTrackId] = useState<string>(() =>
    resolveActiveTrackId(
      user.selectedClass || 'Class 12',
      user.selectedBoard || 'CBSE',
      user.selectedExam || 'Boards',
      user.selectedStream,
      getActiveExams(user),
    ),
  );
  const [stream, setStream] = useState(user.selectedStream || 'PCM');
  const [lang, setLang] = useState<LangMode>(user.lang || 'en');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const [newPass, setNewPass] = useState('');
  const [passBusy, setPassBusy] = useState(false);
  const [passMsg, setPassMsg] = useState('');

  const isHi = lang === 'hi';
  const trackOptions = getTrackOptionsForClass(cls);
  const activeTrack = trackOptions.find((t) => t.id === trackId) || trackOptions[0];
  const showBoardStreamPicker = isSeniorClass(cls) && !activeTrack.lockedStream;
  const effectiveStream = activeTrack.lockedStream
    ? activeTrack.lockedStream
    : showBoardStreamPicker
      ? stream || 'PCM'
      : '';

  useEffect(() => {
    if (!trackOptions.some((t) => t.id === trackId)) {
      setTrackId(trackOptions[0].id);
    }
  }, [trackOptions, trackId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateNickname(nick);
    if (!check.valid) {
      setErr(check.error || 'Invalid nickname');
      return;
    }
    setErr('');
    setSaving(true);
    await onSave({
      nickname: check.value,
      avatar,
      selectedClass: cls,
      selectedBoard: activeTrack.board,
      selectedStream: effectiveStream,
      selectedExam: activeTrack.exam,
      selectedExams: getActiveExams({
        ...user,
        selectedClass: cls,
        selectedBoard: activeTrack.board,
        selectedStream: effectiveStream,
        selectedExam: activeTrack.exam,
        selectedExams: activeTrack.exams,
      }),
      lang,
      onboardingDone: true,
    });
    setSaving(false);
  };

  const handlePasswordUpdate = async () => {
    if (!onChangePassword) return;
    if (newPass.length < 6) {
      setPassMsg(isHi ? 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।' : 'Password must be at least 6 characters.');
      return;
    }
    setPassBusy(true);
    const errorMsg = await onChangePassword(newPass);
    setPassBusy(false);
    if (errorMsg) {
      setPassMsg(errorMsg);
    } else {
      setNewPass('');
      setPassMsg('');
      onToast(isHi ? 'पासवर्ड अपडेट हो गया।' : 'Password updated.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col max-h-[84dvh] -m-5">
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 pt-5 pb-3.5 shrink-0 border-b"
        style={{ borderColor: 'var(--glass-border)' }}
      >
        <div>
          <h3 className="font-bold text-[20px] leading-tight">
            {mode === 'onboarding'
              ? isHi
                ? 'अपना स्टडी ट्रैक चुनें'
                : 'Set Up Your Study Track'
              : isHi
                ? 'प्रोफ़ाइल संपादित करें'
                : 'Edit Profile'}
          </h3>
          {mode === 'onboarding' && (
            <p className="text-[14px] mt-0.5" style={{ color: 'var(--text-dim)' }}>
              {isHi ? 'इसे बाद में प्रोफ़ाइल से कभी भी बदल सकते हैं।' : 'You can change this anytime in Profile.'}
            </p>
          )}
        </div>
        {mode === 'edit' && (
          <button
            type="button"
            onClick={onClose}
            className="glass-btn w-10 h-10 rounded-full flex items-center justify-center shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Scrollable body */}
      <div className="scroll-pane flex-1 px-5 py-4 space-y-4">
        {/* Symmetrical 5×2 Avatar Grid */}
        <div>
          <div
            className="text-[13.5px] font-bold uppercase tracking-wider mb-2"
            style={{ color: 'var(--text-dim)' }}
          >
            {isHi ? 'अवतार' : 'Avatar'}
          </div>
          <div className="grid grid-cols-5 gap-2">
            {AVATARS.map((av) => (
              <button
                key={av}
                type="button"
                onClick={() => setAvatar(av)}
                className="h-12 rounded-2xl text-2xl flex items-center justify-center transition-transform cursor-pointer"
                style={{
                  background: avatar === av ? 'var(--pill-active)' : 'var(--glass-soft)',
                  border: `1.5px solid ${avatar === av ? 'var(--accent-1)' : 'var(--glass-border)'}`,
                  transform: avatar === av ? 'scale(1.04)' : 'scale(1)',
                }}
              >
                {av}
              </button>
            ))}
          </div>
        </div>

        {/* Nickname */}
        <div>
          <div
            className="text-[13.5px] font-bold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--text-dim)' }}
          >
            {isHi ? 'आपका नाम (Nickname)' : 'Nickname'}
          </div>
          <input
            required
            value={nick}
            onChange={(e) => {
              setNick(e.target.value);
              if (err) setErr('');
            }}
            placeholder={isHi ? 'आपका स्टडी नाम' : 'Your study name'}
            className="glass-input w-full rounded-2xl px-4 min-h-[46px] text-[15.5px] font-medium"
          />
          {err && <div className="text-[14.5px] font-semibold text-rose-600 mt-1">{err}</div>}
        </div>

        {/* Step 1: Class */}
        <div>
          <div
            className="text-[13.5px] font-bold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--text-dim)' }}
          >
            {isHi ? '1. कक्षा चुनें' : '1. Select Class'}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {CLASSES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCls(c)}
                className="glass-btn rounded-2xl min-h-[44px] px-2 text-[14px] font-semibold"
                style={
                  cls === c
                    ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                    : undefined
                }
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* Step 2: Strict Board / Exam Track */}
        <div>
          <div
            className="text-[13.5px] font-bold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--text-dim)' }}
          >
            {isHi ? '2. बोर्ड / परीक्षा चुनें' : '2. Select Board / Exam'}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {trackOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTrackId(opt.id)}
                className="glass-btn rounded-2xl min-h-[46px] px-3 text-[14px] font-bold"
                style={
                  activeTrack.id === opt.id
                    ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                    : undefined
                }
              >
                {isHi ? opt.hiLabel : opt.label}
              </button>
            ))}
          </div>
          {activeTrack.lockedStream && (
            <div
              className="mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[14px] font-semibold"
              style={{
                background: 'var(--pill-active)',
                color: 'var(--accent-1)',
                border: '1px solid var(--pill-active-border)',
              }}
            >
              <Lock className="w-3.5 h-3.5" />
              {isHi
                ? `${activeTrack.exam} के लिए स्ट्रीम लॉक: ${activeTrack.lockedStream}`
                : `Stream locked to ${activeTrack.lockedStream} for ${activeTrack.exam}`}
            </div>
          )}
        </div>

        {/* Step 3: Stream (ONLY for Class 11/12 Board students) */}
        {showBoardStreamPicker && (
          <div>
            <div
              className="text-[13.5px] font-bold uppercase tracking-wider mb-1.5"
              style={{ color: 'var(--text-dim)' }}
            >
              {isHi ? '3. स्ट्रीम चुनें' : '3. Select Stream'}
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {STREAMS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStream(st)}
                  className="glass-btn rounded-2xl min-h-[44px] px-2 text-[14px] font-semibold"
                  style={
                    effectiveStream === st
                      ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                      : undefined
                  }
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Language / Medium */}
        <div>
          <div
            className="text-[13.5px] font-bold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--text-dim)' }}
          >
            {isHi ? 'भाषा / माध्यम' : 'Language / Medium'}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'en', label: 'English' },
                { id: 'hi', label: 'हिन्दी' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setLang(m.id)}
                className="glass-btn rounded-2xl min-h-[44px] px-2 text-[14px] font-semibold"
                style={
                  lang === m.id
                    ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                    : undefined
                }
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Change Password */}
        {mode === 'edit' && hasPasswordAuth && onChangePassword && (
          <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--glass-border)' }}>
            <div className="flex items-center gap-1.5 text-[14px] font-bold">
              <KeyRound className="w-4 h-4" style={{ color: 'var(--accent-1)' }} />
              {isHi ? 'पासवर्ड बदलें' : 'Change Password'}
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder={isHi ? 'नया पासवर्ड (6+ अक्षर)' : 'New password (6+ chars)'}
                className="glass-input flex-1 rounded-2xl px-3.5 min-h-[44px] text-[15px]"
              />
              <button
                type="button"
                disabled={passBusy}
                onClick={handlePasswordUpdate}
                className="glass-btn rounded-full px-4 min-h-[44px] text-[14px] font-bold shrink-0"
              >
                {passBusy ? '...' : isHi ? 'अपडेट' : 'Update'}
              </button>
            </div>
            {passMsg && <div className="text-[14.5px] text-rose-600">{passMsg}</div>}
          </div>
        )}
      </div>

      {/* Sticky Footer Action Bar — never clipped! */}
      <div
        className="sticky bottom-0 px-5 pt-3 pb-4 shrink-0 border-t safe-bottom space-y-2"
        style={{ borderColor: 'var(--glass-border)', background: 'var(--glass-strong)' }}
      >
        <div
          className="text-center text-[13.5px] font-semibold truncate"
          style={{ color: 'var(--text-sub)' }}
        >
          {formatStudentTrack(cls, activeTrack.board, effectiveStream, activeTrack.exam)} ·{' '}
          {lang === 'hi' ? 'हिन्दी' : 'English'}
        </div>
        <button
          type="submit"
          disabled={saving}
          className="primary-btn w-full rounded-full min-h-[48px] text-[15.5px] font-bold disabled:opacity-60"
        >
          {saving
            ? isHi
              ? 'सेव हो रहा है...'
              : 'Saving...'
            : mode === 'onboarding'
              ? isHi
                ? 'पढ़ाई शुरू करें'
                : 'Start Learning'
              : isHi
                ? 'बदलाव सेव करें'
                : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}

export function ShareCardModal({
  title,
  text,
  badge,
  onClose,
  onToast,
}: {
  title: string;
  text: string;
  badge: string;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'StudySphere', text });
        return;
      } catch {
        // Cancelled
      }
    }
    window.open(buildWhatsAppShareUrl(text), '_blank', 'noopener,noreferrer');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      onToast('Copied!');
    } catch {
      onToast('Could not copy text.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-[17px]">{title}</h3>
        <button
          type="button"
          onClick={onClose}
          className="glass-btn w-9 h-9 rounded-full flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div
        className="rounded-[24px] p-5 text-white text-center space-y-2 shadow-lg"
        style={{ background: 'linear-gradient(135deg,#0ea5e9 0%,#0d9488 55%,#10b981 100%)' }}
      >
        <div className="text-[12px] font-bold uppercase tracking-widest opacity-85">StudySphere</div>
        <div className="text-3xl font-extrabold tabular-nums">{badge}</div>
        <div className="text-[14.5px] opacity-95 whitespace-pre-line">{text}</div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleCopy}
          className="glass-btn rounded-full min-h-[44px] text-[14px] font-bold flex items-center justify-center gap-1.5"
        >
          <Copy className="w-3.5 h-3.5" />
          Copy
        </button>
        <button
          type="button"
          onClick={handleNativeShare}
          className="primary-btn rounded-full min-h-[44px] text-[14px] font-bold flex items-center justify-center gap-1.5"
        >
          <Share2 className="w-3.5 h-3.5" />
          Share
        </button>
      </div>
    </div>
  );
}

export function ChapterRequestModal({
  trackLabel,
  onClose,
  onSubmit,
}: {
  trackLabel: string;
  onClose: () => void;
  onSubmit: (message: string) => Promise<void> | void;
}) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const handle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msg.trim()) return;
    setBusy(true);
    await onSubmit(`[${trackLabel}] ${msg.trim()}`);
    setBusy(false);
    onClose();
  };

  return (
    <form onSubmit={handle} className="space-y-3.5">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-[17px]">Request a Chapter</h3>
        <button
          type="button"
          onClick={onClose}
          className="glass-btn w-9 h-9 rounded-full flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <p className="text-[14px]" style={{ color: 'var(--text-sub)' }}>
        Which chapter or topic do you need for <b>{trackLabel}</b>?
      </p>
      <textarea
        required
        rows={3}
        value={msg}
        onChange={(e) => setMsg(e.target.value)}
        placeholder="e.g., Class 12 Accountancy Partnership notes"
        className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-[14.5px]"
      />
      <button
        type="submit"
        disabled={busy}
        className="primary-btn w-full rounded-full min-h-[44px] text-[14.5px] font-bold flex items-center justify-center gap-1.5"
      >
        <Send className="w-3.5 h-3.5" />
        {busy ? 'Sending...' : 'Send Request'}
      </button>
    </form>
  );
}

export function QuickTrackModal({
  user,
  onClose,
  onApply,
  onOpenFullProfile,
}: {
  user: UserState;
  onClose: () => void;
  onApply: (patch: Partial<UserState>) => Promise<void> | void;
  onOpenFullProfile: () => void;
}) {
  const [cls, setCls] = useState(user.selectedClass || 'Class 12');
  const [trackId, setTrackId] = useState<string>(() =>
    resolveActiveTrackId(
      user.selectedClass || 'Class 12',
      user.selectedBoard || 'CBSE',
      user.selectedExam || 'Boards',
      user.selectedStream,
      getActiveExams(user),
    ),
  );
  const [stream, setStream] = useState(user.selectedStream || 'PCM');
  const [lang, setLang] = useState<LangMode>(user.lang || 'en');
  const [saving, setSaving] = useState(false);

  const isHi = lang === 'hi';
  const trackOptions = getTrackOptionsForClass(cls);
  const activeTrack = trackOptions.find((t) => t.id === trackId) || trackOptions[0];
  const showBoardStreamPicker = isSeniorClass(cls) && !activeTrack.lockedStream;
  const effectiveStream = activeTrack.lockedStream
    ? activeTrack.lockedStream
    : showBoardStreamPicker
      ? stream || 'PCM'
      : '';

  useEffect(() => {
    if (!trackOptions.some((t) => t.id === trackId)) {
      setTrackId(trackOptions[0].id);
    }
  }, [trackOptions, trackId]);

  const handleApply = async () => {
    setSaving(true);
    await onApply({
      selectedClass: cls,
      selectedBoard: activeTrack.board,
      selectedStream: effectiveStream,
      selectedExam: activeTrack.exam,
      selectedExams: getActiveExams({
        ...user,
        selectedClass: cls,
        selectedBoard: activeTrack.board,
        selectedStream: effectiveStream,
        selectedExam: activeTrack.exam,
        selectedExams: activeTrack.exams,
      }),
      lang,
    });
    setSaving(false);
    onClose();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5" style={{ color: 'var(--accent-1)' }} />
          <h3 className="font-bold text-[19px]">{isHi ? 'ट्रैक बदलें' : 'Quick Switch Track'}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="glass-btn w-9 h-9 rounded-full flex items-center justify-center"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div>
        <div
          className="text-[13.5px] font-bold uppercase tracking-wider mb-1.5"
          style={{ color: 'var(--text-dim)' }}
        >
          {isHi ? '1. कक्षा' : '1. Class'}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {CLASSES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCls(c)}
              className="glass-btn rounded-xl min-h-[42px] text-[14px] font-semibold"
              style={
                cls === c
                  ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                  : undefined
              }
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div
          className="text-[13.5px] font-bold uppercase tracking-wider mb-1.5"
          style={{ color: 'var(--text-dim)' }}
        >
          {isHi ? '2. बोर्ड / परीक्षा' : '2. Board / Exam'}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {trackOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTrackId(opt.id)}
              className="glass-btn rounded-xl min-h-[44px] px-2 text-[14px] font-bold"
              style={
                activeTrack.id === opt.id
                  ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                  : undefined
              }
            >
              {isHi ? opt.hiLabel : opt.label}
            </button>
          ))}
        </div>
        {activeTrack.lockedStream && (
          <div
            className="mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13.5px] font-semibold"
            style={{ background: 'var(--pill-active)', color: 'var(--accent-1)' }}
          >
            <Lock className="w-3.5 h-3.5" />
            {isHi ? `स्ट्रीम लॉक: ${activeTrack.lockedStream}` : `Stream locked: ${activeTrack.lockedStream}`}
          </div>
        )}
      </div>

      {showBoardStreamPicker && (
        <div>
          <div
            className="text-[13.5px] font-bold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--text-dim)' }}
          >
            {isHi ? '3. स्ट्रीम' : '3. Stream'}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
            {STREAMS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStream(st)}
                className="glass-btn rounded-xl min-h-[42px] px-1 text-[13.5px] font-semibold"
                style={
                  effectiveStream === st
                    ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                    : undefined
                }
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <div
          className="text-[13.5px] font-bold uppercase tracking-wider mb-1.5"
          style={{ color: 'var(--text-dim)' }}
        >
          {isHi ? 'भाषा' : 'Medium'}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: 'en', label: 'English' },
              { id: 'hi', label: 'हिन्दी' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setLang(m.id)}
              className="glass-btn rounded-xl min-h-[42px] text-[14px] font-semibold"
              style={
                lang === m.id
                  ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                  : undefined
              }
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={onOpenFullProfile}
          className="glass-btn rounded-full min-h-[44px] text-[14px] font-bold"
        >
          {isHi ? 'प्रोफ़ाइल एडिट' : 'Edit Profile'}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleApply}
          className="primary-btn rounded-full min-h-[44px] text-[14px] font-bold disabled:opacity-60"
        >
          {saving ? '...' : isHi ? 'लागू करें' : 'Apply Track'}
        </button>
      </div>
    </div>
  );
}
