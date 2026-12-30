'use client';

import { getLast7DayKeys, getTodayKey, getWeekDayLabel } from '@/lib/utils';
import { Check, Flame } from 'lucide-react';

interface WeeklyChartProps {
  studyDays?: string[];
  weeklyMinutes?: Record<string, number>;
  streak: number;
  isHindi: boolean;
}

export default function WeeklyChart({
  studyDays = [],
  weeklyMinutes = {},
  streak,
  isHindi,
}: WeeklyChartProps) {
  const days = getLast7DayKeys();
  const today = getTodayKey();
  const values = days.map((d) => Math.max(0, Number(weeklyMinutes[d] || 0)));
  const maxVal = Math.max(20, ...values);
  const totalMin = values.reduce((a, b) => a + b, 0);

  return (
    <div className="glass rounded-[24px] p-4 sm:p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-bold text-[15px]">{isHindi ? 'साप्ताहिक प्रगति' : 'Weekly Activity'}</h2>
          <p className="text-[12px] tabular-nums" style={{ color: 'var(--text-dim)' }}>
            {totalMin} min {isHindi ? 'पिछले 7 दिन' : 'last 7 days'}
          </p>
        </div>
        <span
          className="px-2.5 py-1 rounded-full text-[12px] font-bold flex items-center gap-1 tabular-nums"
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
                className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold transition-transform"
                style={{
                  background: active ? 'var(--accent-grad)' : 'var(--glass-soft)',
                  color: active ? '#fff' : 'var(--text-dim)',
                  border: isToday
                    ? '2px solid var(--accent-1)'
                    : `1px solid ${active ? 'transparent' : 'var(--glass-border)'}`,
                  boxShadow: active ? '0 4px 12px rgba(14,165,233,0.25)' : 'none',
                }}
              >
                {active ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : getWeekDayLabel(d)}
              </div>
              <span
                className="text-[10.5px] font-semibold"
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
