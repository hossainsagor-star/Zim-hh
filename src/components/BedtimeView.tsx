import React, { useState } from 'react';
import { MoonStar, Sun, Volume2 } from 'lucide-react';
import { BedtimeConfig, TimeFormat } from '../types/clock';
import { SOUND_OPTIONS, playSoundOnce } from '../services/audio';
import {
  WEEKDAY_TINY,
  calculateSleepDuration,
  formatTimeString24,
} from '../utils/time';

interface Props {
  config: BedtimeConfig;
  timeFormat: TimeFormat;
  onChange: (next: BedtimeConfig) => void;
}

export const BedtimeView: React.FC<Props> = ({ config, timeFormat, onChange }) => {
  const [windDownPreview, setWindDownPreview] = useState(false);

  const sleepDuration = calculateSleepDuration(config.bedtime24, config.wakeTime24);
  const bedDisplay = formatTimeString24(config.bedtime24, timeFormat);
  const wakeDisplay = formatTimeString24(config.wakeTime24, timeFormat);

  const toggleDay = (dayIdx: number) => {
    const exists = config.days.includes(dayIdx);
    const next = exists
      ? config.days.filter((d) => d !== dayIdx)
      : [...config.days, dayIdx].sort((a, b) => a - b);
    onChange({ ...config, days: next });
  };

  return (
    <div className="space-y-4">
      {/* Bedtime Schedule Summary */}
      <section className="glass-panel rounded-3xl p-6 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Google Clock Sleep Schedule
            </div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white mt-0.5">
              Bedtime &amp; Wake-Up
            </h2>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={config.enabled}
            aria-label="Toggle bedtime schedule"
            onClick={() => onChange({ ...config, enabled: !config.enabled })}
            className="min-h-[44px] min-w-[56px] flex items-center justify-center shrink-0"
          >
            <span
              className={`w-13 h-7 rounded-full p-1 transition-colors flex items-center ${
                config.enabled
                  ? 'bg-indigo-600 dark:bg-indigo-400 justify-end'
                  : 'bg-slate-900/15 dark:bg-white/15 justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
            </span>
          </button>
        </div>

        {/* Sleep Duration Visual Band */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
          <div className="p-4 rounded-2xl bg-slate-900/5 dark:bg-white/5">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
              <MoonStar className="w-4 h-4 text-indigo-500 dark:text-indigo-300" />
              Bedtime
            </div>
            <div className="font-clock text-2xl font-bold text-slate-900 dark:text-white mb-2">
              {bedDisplay.main} {bedDisplay.period}
            </div>
            <input
              type="time"
              value={config.bedtime24}
              onChange={(e) => onChange({ ...config, bedtime24: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-xl bg-white/80 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 font-clock text-sm"
            />
          </div>

          <div className="text-center py-2">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Sleep Goal
            </div>
            <div className="font-clock text-4xl font-bold text-indigo-600 dark:text-indigo-300 mt-1">
              {sleepDuration}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Wind-down {config.windDownMinutes}m prior
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900/5 dark:bg-white/5">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
              <Sun className="w-4 h-4 text-amber-500 dark:text-amber-300" />
              Wake Up
            </div>
            <div className="font-clock text-2xl font-bold text-slate-900 dark:text-white mb-2">
              {wakeDisplay.main} {wakeDisplay.period}
            </div>
            <input
              type="time"
              value={config.wakeTime24}
              onChange={(e) => onChange({ ...config, wakeTime24: e.target.value })}
              className="w-full min-h-[44px] px-3 rounded-xl bg-white/80 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 font-clock text-sm"
            />
          </div>
        </div>

        {/* Active Days */}
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mb-2">
            Active Nights
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAY_TINY.map((label, idx) => {
              const active = config.days.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleDay(idx)}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-indigo-600 dark:bg-indigo-400 text-white dark:text-slate-950'
                      : 'bg-slate-900/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Wind-Down & Wake Sound */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-900/10 dark:border-white/10">
          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              Wind-Down Reminder
            </label>
            <select
              value={config.windDownMinutes}
              onChange={(e) =>
                onChange({ ...config, windDownMinutes: Number(e.target.value) })
              }
              className="w-full min-h-[44px] px-3 rounded-2xl bg-white/75 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 text-sm"
            >
              <option value={15}>15 minutes before bed</option>
              <option value={30}>30 minutes before bed</option>
              <option value={45}>45 minutes before bed</option>
              <option value={60}>1 hour before bed</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              Wake-Up Sound
            </label>
            <div className="flex items-center gap-2">
              <select
                value={config.soundId}
                onChange={(e) =>
                  onChange({
                    ...config,
                    soundId: e.target.value as BedtimeConfig['soundId'],
                  })
                }
                className="flex-1 min-h-[44px] px-3 rounded-2xl bg-white/75 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 text-sm"
              >
                {SOUND_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => playSoundOnce(config.soundId, 0.75)}
                aria-label="Preview bedtime sound"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-slate-900/5 dark:bg-white/10"
              >
                <Volume2 className="w-4 h-4 text-indigo-500 dark:text-indigo-300" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => setWindDownPreview((v) => !v)}
            className="min-h-[44px] px-4 rounded-2xl bg-indigo-600/15 dark:bg-indigo-400/15 text-indigo-700 dark:text-indigo-200 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {windDownPreview ? 'Exit Wind-Down Dimmer' : 'Preview Wind-Down Dimmer'}
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {config.enabled ? 'Bedtime alarm armed' : 'Bedtime schedule paused'}
          </span>
        </div>
      </section>

      {/* Calming Wind-Down Overlay Preview */}
      {windDownPreview && (
        <div
          onClick={() => setWindDownPreview(false)}
          className="fixed inset-0 z-50 bg-slate-950/95 text-slate-200 flex flex-col items-center justify-center p-6 text-center cursor-pointer"
        >
          <MoonStar className="w-10 h-10 text-indigo-300 mb-4" />
          <div className="text-sm text-indigo-200/80 mb-2">
            Wind-Down Mode · {sleepDuration} sleep target
          </div>
          <div className="font-clock text-6xl font-bold text-white mb-4">
            {bedDisplay.main} {bedDisplay.period}
          </div>
          <p className="text-sm text-slate-400 max-w-sm">
            Gentle dimmed screen to reduce blue light before sleep. Tap anywhere to close preview.
          </p>
        </div>
      )}
    </div>
  );
};
