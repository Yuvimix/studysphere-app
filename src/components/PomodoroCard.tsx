'use client';

import { completePomodoroRemote, startActivityRemote } from '@/lib/cloud';
import { memo, useEffect, useState } from 'react';

interface PomodoroCardProps {
  isHindi: boolean;
  sessionUserId: string | null;
  subjects?: { id: string; name: string; hiName: string }[];
  selectedSubjectId?: string;
  onSelectSubject?: (id: string) => void;
  onCompleteLocal: () => void;
  onCompleteRemoteXp: (newXp?: number, awarded?: number) => void;
  onToast: (msg: string) => void;
  onRecordMinutes: (mins: number) => void;
}

function PomodoroCardInner({
  isHindi,
  sessionUserId,
  subjects = [],
  selectedSubjectId = '',
  onSelectSubject,
  onCompleteLocal,
  onCompleteRemoteXp,
  onToast,
  onRecordMinutes,
}: PomodoroCardProps) {
  const [pomoMode, setPomoMode] = useState<'study' | 'break'>('study');
  const [pomoSec, setPomoSec] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);

  useEffect(() => {
    if (!pomoRunning) return;
    const id = window.setInterval(() => {
      setPomoSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomoRunning]);

  useEffect(() => {
    if (!pomoRunning || pomoSec > 0) return;
    setPomoRunning(false);
    if (pomoMode === 'study') {
      onRecordMinutes(25);
      if (sessionUserId) {
        completePomodoroRemote().then((res) => {
          if (res && !res.error && typeof res.new_xp === 'number') {
            onCompleteRemoteXp(res.new_xp, res.xp_awarded || 25);
          } else if (res?.error === 'RPC_MISSING') {
            onCompleteLocal();
          } else {
            onToast('Timer finished.');
          }
        });
      } else {
        onCompleteLocal();
      }
      setPomoMode('break');
      setPomoSec(5 * 60);
    } else {
      onToast('Break over — back to study!');
      setPomoMode('study');
      setPomoSec(25 * 60);
    }
  }, [
    pomoRunning,
    pomoSec,
    pomoMode,
    sessionUserId,
    onCompleteLocal,
    onCompleteRemoteXp,
    onToast,
    onRecordMinutes,
  ]);

  const pomoTotal = (pomoMode === 'study' ? 25 : 5) * 60;
  const pomoDash = 263.89 * (1 - pomoSec / pomoTotal);
  const mm = String(Math.floor(pomoSec / 60)).padStart(2, '0');
  const ss = String(pomoSec % 60).padStart(2, '0');

  return (
    <div className="glass rounded-[24px] p-4 flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-[15px]">{isHindi ? 'फोकस टाइमर (+25 XP)' : 'Focus Timer (+25 XP)'}</h2>
        <div className="flex gap-1">
          {(['study', 'break'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setPomoRunning(false);
                setPomoMode(m);
                setPomoSec((m === 'study' ? 25 : 5) * 60);
              }}
              className="glass-btn rounded-full px-2.5 py-1 text-[12px] font-bold"
              style={
                pomoMode === m
                  ? {
                      background: 'var(--pill-active)',
                      borderColor: 'var(--pill-active-border)',
                    }
                  : undefined
              }
            >
              {m === 'study' ? (isHindi ? 'पढ़ाई 25m' : 'Focus 25m') : isHindi ? 'ब्रेक 5m' : 'Break 5m'}
            </button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-4">
        <div className="relative w-24 h-24 shrink-0">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-label="Focus timer progress">
            <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(148,163,184,0.25)" strokeWidth="8" />
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke="url(#pomoGrad)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray="263.89"
              strokeDashoffset={pomoDash}
            />
            <defs>
              <linearGradient id="pomoGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#0ea5e9" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex items-center justify-center font-mono font-extrabold text-[17px] tabular-nums">
            {mm}:{ss}
          </div>
        </div>
        <div className="flex-1 space-y-2 min-w-0">
          {subjects.length > 0 && onSelectSubject && (
            <select
              value={selectedSubjectId}
              onChange={(e) => onSelectSubject(e.target.value)}
              aria-label={isHindi ? 'फोकस विषय चुनें' : 'Select focus subject'}
              className="glass-input w-full rounded-full px-3 py-1.5 text-[13px] font-semibold"
            >
              <option value="">{isHindi ? 'सभी विषय (General Focus)' : 'General Focus'}</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {isHindi ? s.hiName : s.name}
                </option>
              ))}
            </select>
          )}
          <div className="text-[13.5px]" style={{ color: 'var(--text-sub)' }}>
            {pomoRunning
              ? isHindi
                ? 'गहरा फ़ोकस चालू — ध्यान भटकने से बचें!'
                : 'Deep focus active — stay off distractions!'
              : isHindi
                ? '25 मिनट का बिना रुकावट अध्ययन सत्र।'
                : 'Ready for a distraction-free study block.'}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPomoRunning((r) => {
                  const next = !r;
                  if (next && pomoMode === 'study' && sessionUserId) {
                    startActivityRemote('pomodoro', 'active').catch(() => {});
                  }
                  return next;
                });
              }}
              className="primary-btn rounded-full px-4 min-h-[40px] text-[13.5px] font-bold"
            >
              {pomoRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPomoRunning(false);
                setPomoSec((pomoMode === 'study' ? 25 : 5) * 60);
              }}
              className="glass-btn rounded-full px-3 min-h-[40px] text-[13.5px] font-semibold"
            >
              Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const PomodoroCard = memo(PomodoroCardInner);
export default PomodoroCard;
