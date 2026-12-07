import React from 'react';

interface Props {
  date: Date;
  timezone?: string;
  size?: number;
  showSeconds?: boolean;
  showNumbers?: boolean;
}

export const AnalogClockFace: React.FC<Props> = ({
  date,
  timezone,
  size = 200,
  showSeconds = true,
  showNumbers = true,
}) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    ...(timezone ? { timeZone: timezone } : {}),
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false,
  }).formatToParts(date);

  const hours = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 12;
  const minutes = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  const seconds = Number(parts.find((p) => p.type === 'second')?.value ?? 0);

  const secDeg = seconds * 6;
  const minDeg = minutes * 6 + seconds * 0.1;
  const hourDeg = hours * 30 + minutes * 0.5;

  const ticks = Array.from({ length: 12 }, (_, i) => i * 30);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      className="select-none shrink-0"
      aria-label="Analog clock"
    >
      <circle
        cx="100"
        cy="100"
        r="92"
        className="fill-white/40 dark:fill-slate-900/50 stroke-slate-900/10 dark:stroke-white/15"
        strokeWidth="2"
      />
      <circle
        cx="100"
        cy="100"
        r="86"
        fill="none"
        className="stroke-slate-900/5 dark:stroke-white/5"
        strokeWidth="1"
      />

      {ticks.map((deg) => {
        const isMajor = deg % 90 === 0;
        return (
          <line
            key={deg}
            x1="100"
            y1={isMajor ? '15' : '17'}
            x2="100"
            y2={isMajor ? '25' : '22'}
            transform={`rotate(${deg} 100 100)`}
            strokeLinecap="round"
            className={
              isMajor
                ? 'stroke-slate-700 dark:stroke-slate-200'
                : 'stroke-slate-400 dark:stroke-slate-500'
            }
            strokeWidth={isMajor ? '2.5' : '1.5'}
          />
        );
      })}

      {showNumbers &&
        [12, 3, 6, 9].map((num, idx) => {
          const coords = [
            { x: 100, y: 40 },
            { x: 162, y: 104 },
            { x: 100, y: 169 },
            { x: 38, y: 104 },
          ][idx];
          return (
            <text
              key={num}
              x={coords.x}
              y={coords.y}
              textAnchor="middle"
              className="fill-slate-700 dark:fill-slate-200 font-clock text-[13px] font-semibold"
            >
              {num}
            </text>
          );
        })}

      {/* Hour hand */}
      <line
        x1="100"
        y1="100"
        x2="100"
        y2="52"
        transform={`rotate(${hourDeg} 100 100)`}
        strokeLinecap="round"
        className="stroke-slate-900 dark:stroke-white"
        strokeWidth="5"
      />

      {/* Minute hand */}
      <line
        x1="100"
        y1="100"
        x2="100"
        y2="34"
        transform={`rotate(${minDeg} 100 100)`}
        strokeLinecap="round"
        className="stroke-slate-800 dark:stroke-slate-100"
        strokeWidth="3.5"
      />

      {/* Second hand */}
      {showSeconds && (
        <g transform={`rotate(${secDeg} 100 100)`}>
          <line
            x1="100"
            y1="116"
            x2="100"
            y2="26"
            strokeLinecap="round"
            className="stroke-sky-600 dark:stroke-sky-400"
            strokeWidth="1.75"
          />
        </g>
      )}

      <circle cx="100" cy="100" r="5" className="fill-sky-600 dark:fill-sky-400" />
      <circle cx="100" cy="100" r="2" className="fill-white dark:fill-slate-950" />
    </svg>
  );
};
