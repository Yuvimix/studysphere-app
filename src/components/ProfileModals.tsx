'use client';

import type { UserState } from '@/lib/types';
import {
  AVATARS,
  BOARDS,
  CLASSES,
  STREAMS,
  buildWhatsAppShareUrl,
  getExamsForTrack,
  isSeniorClass,
  validateNickname,
} from '@/lib/utils';
import { Copy, KeyRound, Send, Share2, X } from 'lucide-react';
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
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const [newPass, setNewPass] = useState('');
  const [passBusy, setPassBusy] = useState(false);
  const [passMsg, setPassMsg] = useState('');

  const availableExams = getExamsForTrack(cls, isSeniorClass(cls) ? stream : '');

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
      selectedStream: isSeniorClass(cls) ? stream : '',
      selectedExam: exam,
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
      onToast('Password updated successfully!');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-[17px]">
          {mode === 'onboarding' ? 'Welcome! Set Up Your Study Track' : 'Edit Profile & Study Track'}
        </h3>
        {mode === 'edit' && (
          <button
            type="button"
            onClick={onClose}
            className="glass-btn w-9 h-9 rounded-full flex items-center justify-center"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Avatar Picker */}
      <div>
        <div className="text-[11px] font-bold uppercase mb-1.5" style={{ color: 'var(--text-dim)' }}>
          Pick Avatar (Safe · No photo upload)
        </div>
        <div className="flex flex-wrap gap-2">
          {AVATARS.map((av) => (
            <button
              key={av}
              type="button"
              onClick={() => setAvatar(av)}
              className="w-10 h-10 rounded-xl text-xl flex items-center justify-center transition-transform"
              style={{
                background: avatar === av ? 'var(--pill-active)' : 'var(--glass-soft)',
                border: `1.5px solid ${avatar === av ? 'var(--accent-1)' : 'var(--glass-border)'}`,
                transform: avatar === av ? 'scale(1.08)' : 'scale(1)',
              }}
            >
              {av}
            </button>
          ))}
        </div>
      </div>

      {/* Nickname */}
      <div>
        <div className="text-[11px] font-bold uppercase mb-1" style={{ color: 'var(--text-dim)' }}>
          Public Nickname (No phone / email)
        </div>
        <input
          required
          value={nick}
          onChange={(e) => {
            setNick(e.target.value);
            if (err) setErr('');
          }}
          placeholder="e.g., Aarav_12JEE"
          className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[13.5px]"
        />
        {err && <div className="text-[11.5px] font-semibold text-rose-600 mt-1">{err}</div>}
      </div>

      {/* Class */}
      <div>
        <div className="text-[11px] font-bold uppercase mb-1.5" style={{ color: 'var(--text-dim)' }}>
          Class
        </div>
        <div className="grid grid-cols-3 gap-2">
          {CLASSES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCls(c)}
              className="glass-btn rounded-xl py-2 text-[12.5px] font-semibold"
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

      {/* Board */}
      <div>
        <div className="text-[11px] font-bold uppercase mb-1.5" style={{ color: 'var(--text-dim)' }}>
          Board
        </div>
        <div className="grid grid-cols-2 gap-2">
          {BOARDS.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBoard(b)}
              className="glass-btn rounded-xl py-2 text-[12.5px] font-semibold"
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

      {/* Stream (only for Class 11, 12, Dropper) */}
      {isSeniorClass(cls) && (
        <div>
          <div className="text-[11px] font-bold uppercase mb-1.5" style={{ color: 'var(--text-dim)' }}>
            Stream
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
            {STREAMS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStream(st)}
                className="glass-btn rounded-xl py-2 text-[12px] font-semibold"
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

      {/* Exam Focus */}
      <div>
        <div className="text-[11px] font-bold uppercase mb-1.5" style={{ color: 'var(--text-dim)' }}>
          Exam Focus
        </div>
        <div className="grid grid-cols-3 gap-2">
          {availableExams.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setExam(ex)}
              className="glass-btn rounded-xl py-2 text-[12.5px] font-semibold"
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

      <button
        type="submit"
        disabled={saving}
        className="primary-btn w-full rounded-full py-2.5 text-[13.5px] font-bold disabled:opacity-60"
      >
        {saving ? 'Saving...' : mode === 'onboarding' ? 'Start Learning 🚀' : 'Save Profile & Track'}
      </button>

      {/* Change Password section inside Edit Profile */}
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
              placeholder="New password (min 6 chars)"
              className="glass-input flex-1 rounded-xl px-3 py-2 text-[12.5px]"
            />
            <button
              type="button"
              disabled={passBusy}
              onClick={handlePasswordUpdate}
              className="glass-btn rounded-full px-4 py-2 text-[12px] font-bold shrink-0"
            >
              {passBusy ? '...' : 'Update'}
            </button>
          </div>
          {passMsg && <div className="text-[11.5px] text-rose-600">{passMsg}</div>}
        </div>
      )}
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
        // User cancelled or unsupported
      }
    }
    window.open(buildWhatsAppShareUrl(text), '_blank', 'noopener,noreferrer');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      onToast('Share text copied!');
    } catch {
      onToast('Could not copy automatically.');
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
        <div className="text-3xl font-extrabold">{badge}</div>
        <div className="text-[13px] opacity-95 whitespace-pre-line">{text}</div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleCopy}
          className="glass-btn rounded-full py-2.5 text-[12.5px] font-bold flex items-center justify-center gap-1.5"
        >
          <Copy className="w-3.5 h-3.5" />
          Copy Text
        </button>
        <button
          type="button"
          onClick={handleNativeShare}
          className="primary-btn rounded-full py-2.5 text-[12.5px] font-bold flex items-center justify-center gap-1.5"
        >
          <Share2 className="w-3.5 h-3.5" />
          WhatsApp / Share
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
    <form onSubmit={handle} className="space-y-3">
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
        Tell us which chapter, notes, or MCQs you need for <b>{trackLabel}</b>. It goes straight to the
        StudySphere Admin inbox!
      </p>
      <textarea
        required
        rows={3}
        value={msg}
        onChange={(e) => setMsg(e.target.value)}
        placeholder="e.g., Class 12 Accountancy Partnership Basics notes & MCQs..."
        className="glass-input w-full rounded-xl px-3.5 py-2.5 text-[13px]"
      />
      <button
        type="submit"
        disabled={busy}
        className="primary-btn w-full rounded-full py-2.5 text-[13px] font-bold flex items-center justify-center gap-1.5"
      >
        <Send className="w-3.5 h-3.5" />
        {busy ? 'Sending...' : 'Send Request'}
      </button>
    </form>
  );
}
