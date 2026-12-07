import React, { useState } from 'react';
import { Pause, Play, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { SoundProfileId, TimerItem } from '../types/clock';
import { SOUND_OPTIONS, playSoundOnce } from '../services/audio';
import { formatCountdownMs } from '../utils/time';

interface Props {
  timers: TimerItem[];
  defaultSound: SoundProfileId;
  onAddTimer: (label: string, durationMs: number, soundId: SoundProfileId) => void;
  onToggleTimer: (id: string) => void;
  onResetTimer: (id: string) => void;
  onAddMinute: (id: string) => void;
  onDeleteTimer: (id: string) => void;
  onStopCompleted: (id: string) => void;
}

const PRESETS = [
  { label: '1 min', ms: 60_000 },
  { label: '5 min', ms: 300_000 },
  { label: '10 min', ms: 600_000 },
  { label: '15 min', ms: 900_000 },
  { label: '30 min', ms: 1_800_000 },
];

export const TimerView: React.FC<Props> = ({
  timers,
  defaultSound,
  onAddTimer,
  onToggleTimer,
  onResetTimer,
  onAddMinute,
  onDeleteTimer,
  onStopCompleted,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [label, setLabel] = useState('Focus Timer');
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(5);
  const [seconds, setSeconds] = useState(0);
  const [soundId, setSoundId] = useState<SoundProfileId>(defaultSound);

  const createCustom = () => {
    const totalMs = (hours * 3600 + minutes * 60 + seconds) * 1000;
    if (totalMs <= 0) return;
    onAddTimer(label.trim() || 'Timer', totalMs, soundId);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Header & Quick Presets */}
      <section className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Multi-Timer</div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
              Concurrent Countdowns
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="min-h-[44px] px-4 rounded-2xl bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Custom Timer
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => onAddTimer(p.label, p.ms, defaultSound)}
              className="min-h-[44px] px-4 rounded-2xl bg-slate-900/5 dark:bg-white/10 hover:bg-sky-500/15 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 transition-colors"
            >
              + {p.label}
            </button>
          ))}
        </div>
      </section>

      {/* Active Timers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {timers.map((timer) => {
          const pct =
            timer.durationMs > 0
              ? Math.max(0, Math.min(1, timer.remainingMs / timer.durationMs))
              : 0;
          const radius = 54;
          const circ = 2 * Math.PI * radius;
          const dashOffset = circ * (1 - pct);
          const isCompleted = timer.status === 'completed';

          return (
            <div
              key={timer.id}
              className={`glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4 ${
                isCompleted ? 'ring-2 ring-amber-500 dark:ring-amber-400' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {timer.label}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {isCompleted
                      ? 'Time is up'
                      : timer.status === 'running'
                      ? 'Running'
                      : timer.status === 'paused'
                      ? 'Paused'
                      : 'Ready'}
                    {' · '}
                    {formatCountdownMs(timer.durationMs)} total
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteTimer(timer.id)}
                  aria-label={`Delete ${timer.label}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Circular SVG Progress + Time */}
              <div className="flex items-center justify-center py-1">
                <div className="relative w-36 h-36 flex items-center justify-center">
                  <svg className="w-36 h-36 -rotate-90" viewBox="0 0 128 128">
                    <circle
                      cx="64"
                      cy="64"
                      r={radius}
                      fill="none"
                      className="stroke-slate-900/10 dark:stroke-white/10"
                      strokeWidth="8"
                    />
                    <circle
                      cx="64"
                      cy="64"
                      r={radius}
                      fill="none"
                      strokeLinecap="round"
                      strokeWidth="8"
                      strokeDasharray={circ}
                      strokeDashoffset={dashOffset}
                      className={
                        isCompleted
                          ? 'stroke-amber-500 dark:stroke-amber-400'
                          : 'stroke-sky-600 dark:stroke-sky-400'
                      }
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-clock text-2xl font-bold text-slate-900 dark:text-white">
                      {formatCountdownMs(timer.remainingMs)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center justify-between gap-2">
                {isCompleted ? (
                  <button
                    type="button"
                    onClick={() => onStopCompleted(timer.id)}
                    className="flex-1 min-h-[44px] rounded-2xl bg-amber-500 text-slate-950 font-semibold text-sm"
                  >
                    Stop Alert
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onAddMinute(timer.id)}
                      className="min-h-[44px] px-3.5 rounded-2xl bg-slate-900/5 dark:bg-white/10 text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      +1:00
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleTimer(timer.id)}
                      className="flex-1 min-h-[44px] rounded-2xl bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 font-semibold text-sm flex items-center justify-center gap-2"
                    >
                      {timer.status === 'running' ? (
                        <>
                          <Pause className="w-4 h-4" /> Pause
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" /> Start
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onResetTimer(timer.id)}
                      aria-label="Reset timer"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-slate-900/5 dark:bg-white/10"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Custom Timer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
          <div className="glass-panel-strong w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                New Timer
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close timer dialog"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl hover:bg-slate-900/5 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Timer Label
              </label>
              <input
                type="text"
                maxLength={28}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-2xl bg-white/75 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Hours
                </label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={hours}
                  onChange={(e) => setHours(Math.max(0, Math.min(23, Number(e.target.value))))}
                  className="w-full min-h-[48px] px-3 rounded-2xl bg-white/75 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 font-clock text-lg text-center"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Minutes
                </label>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={minutes}
                  onChange={(e) => setMinutes(Math.max(0, Math.min(59, Number(e.target.value))))}
                  className="w-full min-h-[48px] px-3 rounded-2xl bg-white/75 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 font-clock text-lg text-center"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Seconds
                </label>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={seconds}
                  onChange={(e) => setSeconds(Math.max(0, Math.min(59, Number(e.target.value))))}
                  className="w-full min-h-[48px] px-3 rounded-2xl bg-white/75 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 font-clock text-lg text-center"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Completion Sound
              </label>
              <select
                value={soundId}
                onChange={(e) => {
                  const next = e.target.value as SoundProfileId;
                  setSoundId(next);
                  playSoundOnce(next, 0.8);
                }}
                className="w-full min-h-[44px] px-3 rounded-2xl bg-white/75 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 text-sm"
              >
                {SOUND_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] px-5 rounded-2xl bg-slate-900/5 dark:bg-white/10 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={createCustom}
                className="min-h-[44px] px-6 rounded-2xl bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 text-sm font-semibold"
              >
                Start Timer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
