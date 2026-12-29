'use client';

import { getLast7DayKeys, getTodayKey, getWeekDayLabel } from '@/lib/utils';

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
    <div className="glass rounded-[24px] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-bold text-[15px]">
            {isHindi ? 'साप्ताहिक स्ट्रीक और समय' : 'Weekly Streak & Study Time'}
          </h2>
          <p className="text-[11.5px]" style={{ color: 'var(--text-dim)' }}>
            {totalMin} min {isHindi ? 'पिछले 7 दिनों में' : 'in the last 7 days'}
          </p>
        </div>
        <span
          className="px-2.5 py-1 rounded-full text-[11.5px] font-bold"
          style={{ background: 'rgba(245,158,11,0.16)', color: 'var(--accent-3)' }}
        >
          🔥 {streak}d
        </span>
      </div>

      {/* 7-Day Streak Dots */}
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {days.map((d) => {
          const active = studyDays.includes(d) || (weeklyMinutes[d] || 0) > 0;
          const isToday = d === today;
          return (
            <div key={d} className="flex flex-col items-center gap-1">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold transition-transform"
                style={{
                  background: active ? 'var(--accent-grad)' : 'var(--glass-soft)',
                  color: active ? '#fff' : 'var(--text-dim)',
                  border: isToday
                    ? '2px solid var(--accent-1)'
                    : `1px solid ${active ? 'transparent' : 'var(--glass-border)'}`,
                  boxShadow: active ? '0 4px 12px rgba(14,165,233,0.28)' : 'none',
                }}
              >
                {active ? '✓' : getWeekDayLabel(d)}
              </div>
              <span
                className="text-[10px] font-semibold"
                style={{ color: isToday ? 'var(--accent-1)' : 'var(--text-dim)' }}
              >
                {isToday ? (isHindi ? 'आज' : 'Today') : getWeekDayLabel(d)}
              </span>
            </div>
          );
        })}
      </div>

      {/* Compact SVG Weekly Bar Chart */}
      <div className="pt-1">
        <svg
          viewBox="0 0 280 76"
          className="w-full h-[76px] overflow-visible"
          role="img"
          aria-label="Weekly study minutes chart"
        >
          <defs>
            <linearGradient id="ssBarGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0ea5e9" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
          </defs>
          {days.map((d, idx) => {
            const v = values[idx];
            const barH = v > 0 ? Math.max(8, Math.round((v / maxVal) * 52)) : 4;
            const x = idx * 40 + 11;
            const y = 58 - barH;
            return (
              <g key={d}>
                <rect
                  x={x}
                  y={y}
                  width="18"
                  height={barH}
                  rx="6"
                  fill={v > 0 ? 'url(#ssBarGrad)' : 'rgba(148,163,184,0.28)'}
                />
                <text x={x + 9} y="72" textAnchor="middle" fontSize="9" fill="currentColor" opacity="0.58">
                  {v > 0 ? `${v}m` : '0m'}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
