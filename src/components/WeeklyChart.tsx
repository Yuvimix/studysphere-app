'use client';

import { getLast7DayKeys, getTodayKey, getWeekDayLabel } from '@/lib/utils';
import { Check, Flame } from 'lucide-react';

interface WeeklyChartProps {
  studyDays?: string[];
  weeklyMinutes?: Record<string, number>;
  streak: number;
  dailyGoalMin?: number;
  onChangeGoal?: (mins: number) => void;
  isHindi: boolean;
}

const GOAL_STEPS = [15, 30, 45, 60];

export default function WeeklyChart({
  studyDays = [],
  weeklyMinutes = {},
  streak,
  dailyGoalMin = 30,
  onChangeGoal,
  isHindi,
}: WeeklyChartProps) {
  const days = getLast7DayKeys();
  const today = getTodayKey();
  const values = days.map((d) => Math.max(0, Number(weeklyMinutes[d] || 0)));
  const maxVal = Math.max(20, ...values);
  const totalMin = values.reduce((a, b) => a + b, 0);
  const todayMin = Math.max(0, Number(weeklyMinutes[today] || 0));
  const goalPct = Math.min(100, Math.round((todayMin / Math.max(1, dailyGoalMin)) * 100));
  const ringR = 20;
  const ringC = 2 * Math.PI * ringR;
  const ringOffset = ringC - (goalPct / 100) * ringC;

  const cycleGoal = () => {
    if (!onChangeGoal) return;
    const idx = GOAL_STEPS.indexOf(dailyGoalMin);
    onChangeGoal(GOAL_STEPS[(idx + 1) % GOAL_STEPS.length]);
  };

  return (
    <div className="glass rounded-[24px] p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={cycleGoal}
            title={isHindi ? 'डेली टारगेट बदलें' : 'Tap to change daily goal'}
            className="relative w-12 h-12 shrink-0 flex items-center justify-center cursor-pointer"
          >
            <svg viewBox="0 0 48 48" className="w-12 h-12 -rotate-90" aria-label="Daily study goal ring">
              <circle
                cx="24"
                cy="24"
                r={ringR}
                fill="none"
                stroke="rgba(148,163,184,0.22)"
                strokeWidth="4.5"
              />
              <circle
                cx="24"
                cy="24"
                r={ringR}
                fill="none"
                stroke="url(#ssRingGrad)"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={ringC}
                strokeDashoffset={ringOffset}
              />
              <defs>
                <linearGradient id="ssRingGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#0ea5e9" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
              </defs>
            </svg>
            <span className="absolute text-[12px] font-extrabold tabular-nums">{goalPct}%</span>
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-bold text-[15px] leading-tight">
                {isHindi ? 'पिछले 7 दिन' : 'Last 7 Days'}
              </h2>
              {onChangeGoal && (
                <button
                  type="button"
                  onClick={cycleGoal}
                  className="glass-btn rounded-full px-2 py-0.5 text-[12px] font-bold cursor-pointer"
                  style={{ color: 'var(--accent-1)' }}
                  title={isHindi ? 'डेली टारगेट बदलें' : 'Tap to change daily goal'}
                >
                  {isHindi ? `लक्ष्य: ${dailyGoalMin}m` : `Goal: ${dailyGoalMin}m`}
                </button>
              )}
            </div>
            <p className="text-[12.5px] tabular-nums truncate mt-0.5" style={{ color: 'var(--text-dim)' }}>
              {isHindi
                ? `आज: ${todayMin}/${dailyGoalMin}m · 7 दिन: ${totalMin}m`
                : `Today: ${todayMin}/${dailyGoalMin}m · 7d: ${totalMin}m`}
            </p>
          </div>
        </div>
        <span
          className="px-2.5 py-1 rounded-full text-[13.5px] font-bold flex items-center gap-1 tabular-nums shrink-0"
          style={{ background: 'rgba(245,158,11,0.14)', color: 'var(--accent-3)' }}
        >
          <Flame className="w-3.5 h-3.5" />
          {streak}d
        </span>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center">
        {days.map((d) => {
          const active = studyDays.includes(d) || (weeklyMinutes[d] || 0) > 0;
          const isToday = d === today;
          return (
            <div key={d} className="flex flex-col items-center gap-1">
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-bold transition-transform"
                style={{
                  background: active ? 'var(--accent-grad)' : 'var(--glass-soft)',
                  color: active ? '#fff' : 'var(--text-dim)',
                  border: isToday
                    ? '2px solid var(--accent-1)'
                    : `1px solid ${active ? 'transparent' : 'var(--glass-border)'}`,
                  boxShadow: active ? '0 4px 12px rgba(14,165,233,0.25)' : 'none',
                }}
              >
                {active ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : '·'}
              </div>
              <span
                className="text-[12px] font-semibold"
                style={{ color: isToday ? 'var(--accent-1)' : 'var(--text-dim)' }}
              >
                {isToday ? (isHindi ? 'आज' : 'Today') : getWeekDayLabel(d)}
              </span>
            </div>
          );
        })}
      </div>

      <svg
        viewBox="0 0 280 72"
        className="w-full h-[72px] overflow-visible"
        role="img"
        aria-label="Weekly study minutes"
      >
        <defs>
          <linearGradient id="ssBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
        </defs>
        {days.map((d, idx) => {
          const v = values[idx];
          const barH = v > 0 ? Math.max(8, Math.round((v / maxVal) * 48)) : 4;
          const x = idx * 40 + 11;
          const y = 54 - barH;
          return (
            <g key={d}>
              <rect
                x={x}
                y={y}
                width="18"
                height={barH}
                rx="6"
                fill={v > 0 ? 'url(#ssBarGrad)' : 'rgba(148,163,184,0.26)'}
              />
              <text x={x + 9} y="69" textAnchor="middle" fontSize="9.5" fill="currentColor" opacity="0.62">
                {v > 0 ? `${v}m` : '·'}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
