import React from 'react';
import { Flag, Pause, Play, RotateCcw } from 'lucide-react';
import { LapItem } from '../types/clock';
import { formatStopwatchMs } from '../utils/time';

interface Props {
  elapsedMs: number;
  isRunning: boolean;
  laps: LapItem[];
  onToggle: () => void;
  onLap: () => void;
  onReset: () => void;
}

export const StopwatchView: React.FC<Props> = ({
  elapsedMs,
  isRunning,
  laps,
  onToggle,
  onLap,
  onReset,
}) => {
  const formatted = formatStopwatchMs(elapsedMs);

  let fastestId: number | null = null;
  let slowestId: number | null = null;
  if (laps.length >= 2) {
    let minVal = Infinity;
    let maxVal = -1;
    for (const lap of laps) {
      if (lap.lapMs < minVal) {
        minVal = lap.lapMs;
        fastestId = lap.id;
      }
      if (lap.lapMs > maxVal) {
        maxVal = lap.lapMs;
        slowestId = lap.id;
      }
    }
  }

  return (
    <div className="space-y-4">
      <section className="glass-panel rounded-3xl p-7 text-center space-y-6">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Precision Stopwatch
        </div>

        <div className="flex items-baseline justify-center gap-1 py-2">
          <span className="font-clock text-6xl sm:text-7xl font-bold tracking-tight text-slate-900 dark:text-white">
            {formatted.main}
          </span>
          <span className="font-clock text-3xl sm:text-4xl font-semibold text-sky-600 dark:text-sky-400">
            .{formatted.centis}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={isRunning ? onLap : onReset}
            disabled={!isRunning && elapsedMs === 0}
            className="min-h-[48px] px-6 rounded-2xl bg-slate-900/5 dark:bg-white/10 text-sm font-semibold flex items-center gap-2 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            {isRunning ? (
              <>
                <Flag className="w-4 h-4" /> Lap
              </>
            ) : (
              <>
                <RotateCcw className="w-4 h-4" /> Reset
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onToggle}
            className="min-h-[48px] px-8 rounded-2xl bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            {isRunning ? (
              <>
                <Pause className="w-4 h-4" /> Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4" /> {elapsedMs > 0 ? 'Resume' : 'Start'}
              </>
            )}
          </button>
        </div>
      </section>

      {/* Lap Splits Table */}
      {laps.length > 0 && (
        <section className="glass-panel rounded-3xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-900/10 dark:border-white/10">
            <span>Lap</span>
            <div className="flex gap-8 sm:gap-12">
              <span>Split</span>
              <span>Total</span>
            </div>
          </div>
          <div className="divide-y divide-slate-900/5 dark:divide-white/10 max-h-72 overflow-y-auto">
            {laps.map((lap) => {
              const splitFmt = formatStopwatchMs(lap.lapMs);
              const totalFmt = formatStopwatchMs(lap.totalMs);
              const isFastest = lap.id === fastestId;
              const isSlowest = lap.id === slowestId;

              return (
                <div
                  key={lap.id}
                  className="py-3 flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-clock font-semibold text-slate-700 dark:text-slate-200">
                      #{String(lap.id).padStart(2, '0')}
                    </span>
                    {isFastest && (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        Fastest
                      </span>
                    )}
                    {isSlowest && (
                      <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                        Slowest
                      </span>
                    )}
                  </div>

                  <div className="flex gap-6 sm:gap-10 font-clock tabular-nums">
                    <span
                      className={
                        isFastest
                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                          : isSlowest
                          ? 'text-rose-600 dark:text-rose-400 font-semibold'
                          : 'text-slate-900 dark:text-white'
                      }
                    >
                      {splitFmt.main}.{splitFmt.centis}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {totalFmt.main}.{totalFmt.centis}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
