'use client';

import type { LangMode, UserState } from '@/lib/types';
import {
  AVATARS,
  BOARDS,
  CLASSES,
  buildWhatsAppShareUrl,
  getExamsForTrack,
  getStreamsForClass,
  isSeniorClass,
  validateNickname,
} from '@/lib/utils';
import { Copy, KeyRound, Send, Share2, SlidersHorizontal, X } from 'lucide-react';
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
  const [board, setBoard] = useState(user.selectedBoard || 'CBSE');
  const [stream, setStream] = useState(user.selectedStream || 'PCM');
  const [exam, setExam] = useState(user.selectedExam || 'Boards');
  const [lang, setLang] = useState<LangMode>(user.lang || 'en');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const [newPass, setNewPass] = useState('');
  const [passBusy, setPassBusy] = useState(false);
  const [passMsg, setPassMsg] = useState('');

  const availableStreams = getStreamsForClass(cls);
  const effectiveStream = availableStreams.length > 0 ? stream : '';
  const availableExams = getExamsForTrack(cls, effectiveStream);

  useEffect(() => {
    if (availableStreams.length > 0 && !availableStreams.includes(stream)) {
      setStream(availableStreams[0]);
    }
  }, [availableStreams, stream]);

  useEffect(() => {
    if (!availableExams.includes(exam)) {
      setExam(availableExams[0] || 'Boards');
    }
  }, [availableExams, exam]);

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
      selectedBoard: board,
      selectedStream: availableStreams.length > 0 ? stream : '',
      selectedExam: exam,
      lang,
      onboardingDone: true,
    });
    setSaving(false);
  };

  const handlePasswordUpdate = async () => {
    if (!onChangePassword) return;
    if (newPass.length < 6) {
      setPassMsg('Password must be at least 6 characters.');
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
      onToast('Password updated.');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col max-h-[82dvh] -m-5">
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 pt-5 pb-3 shrink-0 border-b"
        style={{ borderColor: 'var(--glass-border)' }}
      >
        <div>
          <h3 className="font-bold text-[17px] leading-tight">
            {mode === 'onboarding' ? 'Set Up Your Study Track' : 'Edit Profile'}
          </h3>
          {mode === 'onboarding' && (
            <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-dim)' }}>
              You can change this anytime in Profile.
            </p>
          )}
        </div>
        {mode === 'edit' && (
          <button
            type="button"
            onClick={onClose}
            className="glass-btn w-9 h-9 rounded-full flex items-center justify-center shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Scrollable body */}
      <div className="scroll-pane flex-1 px-5 py-4 space-y-3.5">
        {/* Symmetrical 5×2 Avatar Grid */}
        <div>
          <div
            className="text-[11px] font-bold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--text-dim)' }}
          >
            Avatar
          </div>
          <div className="grid grid-cols-5 gap-2">
            {AVATARS.map((av) => (
              <button
                key={av}
                type="button"
                onClick={() => setAvatar(av)}
                className="h-11 rounded-2xl text-xl flex items-center justify-center transition-transform cursor-pointer"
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
            className="text-[11px] font-bold uppercase tracking-wider mb-1"
            style={{ color: 'var(--text-dim)' }}
          >
            Nickname
          </div>
          <input
            required
            value={nick}
            onChange={(e) => {
              setNick(e.target.value);
              if (err) setErr('');
            }}
            placeholder="Your study name"
            className="glass-input w-full rounded-2xl px-3.5 min-h-[42px] text-[13.5px] font-medium"
          />
          {err && <div className="text-[11.5px] font-semibold text-rose-600 mt-1">{err}</div>}
        </div>

        {/* Class */}
        <div>
          <div
            className="text-[11px] font-bold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--text-dim)' }}
          >
            Class
          </div>
          <div className="grid grid-cols-3 gap-2">
            {CLASSES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCls(c)}
                className="glass-btn rounded-2xl min-h-[40px] px-2 text-[12.5px] font-semibold"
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

        {/* Board & Medium */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <div
              className="text-[11px] font-bold uppercase tracking-wider mb-1.5"
              style={{ color: 'var(--text-dim)' }}
            >
              Board
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {BOARDS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBoard(b)}
                  className="glass-btn rounded-2xl min-h-[40px] px-2 text-[12px] font-semibold"
                  style={
                    board === b
                      ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                      : undefined
                  }
                >
                  {b}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div
              className="text-[11px] font-bold uppercase tracking-wider mb-1.5"
              style={{ color: 'var(--text-dim)' }}
            >
              Medium
            </div>
            <div className="grid grid-cols-2 gap-1.5">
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
                  className="glass-btn rounded-2xl min-h-[40px] px-2 text-[12px] font-semibold"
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
        </div>

        {/* Stream (Class 11, 12 & Dropper only) */}
        {availableStreams.length > 0 && (
          <div>
            <div
              className="text-[11px] font-bold uppercase tracking-wider mb-1.5"
              style={{ color: 'var(--text-dim)' }}
            >
              Stream {cls === 'Dropper' ? '(Science)' : ''}
            </div>
            <div
              className={`grid gap-1.5 ${availableStreams.length === 3 ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-5'}`}
            >
              {availableStreams.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStream(st)}
                  className="glass-btn rounded-2xl min-h-[40px] px-2 text-[12px] font-semibold"
                  style={
                    stream === st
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

        {/* Exam Focus (auto-filtered by Class & Stream) */}
        <div>
          <div
            className="text-[11px] font-bold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--text-dim)' }}
          >
            Exam Focus
          </div>
          <div
            className={`grid gap-2 ${availableExams.length >= 4 ? 'grid-cols-2 sm:grid-cols-4' : availableExams.length === 3 ? 'grid-cols-3' : availableExams.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}
          >
            {availableExams.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setExam(ex)}
                className="glass-btn rounded-2xl min-h-[40px] px-2 text-[12.5px] font-semibold"
                style={
                  exam === ex
                    ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                    : undefined
                }
              >
                {ex}
              </button>
            ))}
          </div>
        </div>

        {/* Change Password */}
        {mode === 'edit' && hasPasswordAuth && onChangePassword && (
          <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--glass-border)' }}>
            <div className="flex items-center gap-1.5 text-[12px] font-bold">
              <KeyRound className="w-3.5 h-3.5" style={{ color: 'var(--accent-1)' }} />
              Change Password
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="New password (6+ chars)"
                className="glass-input flex-1 rounded-2xl px-3.5 min-h-[40px] text-[12.5px]"
              />
              <button
                type="button"
                disabled={passBusy}
                onClick={handlePasswordUpdate}
                className="glass-btn rounded-full px-4 min-h-[40px] text-[12px] font-bold shrink-0"
              >
                {passBusy ? '...' : 'Update'}
              </button>
            </div>
            {passMsg && <div className="text-[11.5px] text-rose-600">{passMsg}</div>}
          </div>
        )}
      </div>

      {/* Sticky Footer Action Bar — never clipped! */}
      <div
        className="sticky bottom-0 px-5 pt-2.5 pb-4 shrink-0 border-t safe-bottom space-y-2"
        style={{ borderColor: 'var(--glass-border)', background: 'var(--glass-strong)' }}
      >
        <div
          className="text-center text-[11.5px] font-semibold truncate"
          style={{ color: 'var(--text-sub)' }}
        >
          {cls} · {board}
          {isSeniorClass(cls) && effectiveStream ? ` · ${effectiveStream}` : ''} · {exam} ·{' '}
          {lang === 'hi' ? 'हिन्दी' : 'English'}
        </div>
        <button
          type="submit"
          disabled={saving}
          className="primary-btn w-full rounded-full min-h-[46px] text-[14px] font-bold disabled:opacity-60"
        >
          {saving ? 'Saving...' : mode === 'onboarding' ? 'Start Learning' : 'Save Changes'}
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
        <div className="text-[11px] font-bold uppercase tracking-widest opacity-85">StudySphere</div>
        <div className="text-3xl font-extrabold tabular-nums">{badge}</div>
        <div className="text-[13px] opacity-95 whitespace-pre-line">{text}</div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleCopy}
          className="glass-btn rounded-full min-h-[44px] text-[12.5px] font-bold flex items-center justify-center gap-1.5"
        >
          <Copy className="w-3.5 h-3.5" />
          Copy
        </button>
        <button
          type="button"
          onClick={handleNativeShare}
          className="primary-btn rounded-full min-h-[44px] text-[12.5px] font-bold flex items-center justify-center gap-1.5"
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
      <p className="text-[12.5px]" style={{ color: 'var(--text-sub)' }}>
        Which chapter or topic do you need for <b>{trackLabel}</b>?
      </p>
      <textarea
        required
        rows={3}
        value={msg}
        onChange={(e) => setMsg(e.target.value)}
        placeholder="e.g., Class 12 Accountancy Partnership notes"
        className="glass-input w-full rounded-2xl px-3.5 py-2.5 text-[13px]"
      />
      <button
        type="submit"
        disabled={busy}
        className="primary-btn w-full rounded-full min-h-[44px] text-[13px] font-bold flex items-center justify-center gap-1.5"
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
  const [board, setBoard] = useState(user.selectedBoard || 'CBSE');
  const [stream, setStream] = useState(user.selectedStream || 'PCM');
  const [exam, setExam] = useState(user.selectedExam || 'Boards');
  const [lang, setLang] = useState<LangMode>(user.lang || 'en');
  const [saving, setSaving] = useState(false);

  const availableStreams = getStreamsForClass(cls);
  const effectiveStream = availableStreams.length > 0 ? stream : '';
  const availableExams = getExamsForTrack(cls, effectiveStream);

  useEffect(() => {
    if (availableStreams.length > 0 && !availableStreams.includes(stream)) {
      setStream(availableStreams[0]);
    }
  }, [availableStreams, stream]);

  useEffect(() => {
    if (!availableExams.includes(exam)) {
      setExam(availableExams[0] || 'Boards');
    }
  }, [availableExams, exam]);

  const handleApply = async () => {
    setSaving(true);
    await onApply({
      selectedClass: cls,
      selectedBoard: board,
      selectedStream: effectiveStream,
      selectedExam: exam,
      lang,
    });
    setSaving(false);
    onClose();
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4" style={{ color: 'var(--accent-1)' }} />
          <h3 className="font-bold text-[16px]">Quick Switch Track</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="glass-btn w-8 h-8 rounded-full flex items-center justify-center"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div>
        <div
          className="text-[10.5px] font-bold uppercase tracking-wider mb-1.5"
          style={{ color: 'var(--text-dim)' }}
        >
          Class
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {CLASSES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCls(c)}
              className="glass-btn rounded-xl min-h-[38px] text-[12px] font-semibold"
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

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <div
            className="text-[10.5px] font-bold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--text-dim)' }}
          >
            Board
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {BOARDS.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBoard(b)}
                className="glass-btn rounded-xl min-h-[38px] px-1.5 text-[11.5px] font-semibold"
                style={
                  board === b
                    ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                    : undefined
                }
              >
                {b === 'UP Board' ? 'UP' : b}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div
            className="text-[10.5px] font-bold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--text-dim)' }}
          >
            Medium
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'en', label: 'EN' },
                { id: 'hi', label: 'हिं' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setLang(m.id)}
                className="glass-btn rounded-xl min-h-[38px] text-[12px] font-semibold"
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
      </div>

      {availableStreams.length > 0 && (
        <div>
          <div
            className="text-[10.5px] font-bold uppercase tracking-wider mb-1.5"
            style={{ color: 'var(--text-dim)' }}
          >
            Stream
          </div>
          <div className={`grid gap-1.5 ${availableStreams.length === 3 ? 'grid-cols-3' : 'grid-cols-5'}`}>
            {availableStreams.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStream(st)}
                className="glass-btn rounded-xl min-h-[38px] px-1 text-[11.5px] font-semibold"
                style={
                  stream === st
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
          className="text-[10.5px] font-bold uppercase tracking-wider mb-1.5"
          style={{ color: 'var(--text-dim)' }}
        >
          Exam Focus
        </div>
        <div
          className={`grid gap-1.5 ${availableExams.length >= 4 ? 'grid-cols-4' : availableExams.length === 3 ? 'grid-cols-3' : availableExams.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}
        >
          {availableExams.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setExam(ex)}
              className="glass-btn rounded-xl min-h-[38px] text-[12px] font-semibold"
              style={
                exam === ex
                  ? { background: 'var(--pill-active)', borderColor: 'var(--pill-active-border)' }
                  : undefined
              }
            >
              {ex}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={onOpenFullProfile}
          className="glass-btn rounded-full min-h-[42px] text-[12px] font-bold"
        >
          Edit Profile
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleApply}
          className="primary-btn rounded-full min-h-[42px] text-[12.5px] font-bold disabled:opacity-60"
        >
          {saving ? 'Applying...' : 'Apply Track'}
        </button>
      </div>
    </div>
  );
}
