import React, { useState } from 'react';
import { Bell, BellRing, Plus, Trash2, Volume2, Vibrate, Zap, X } from 'lucide-react';
import { AlarmItem, SoundProfileId, TimeFormat } from '../types/clock';
import { SOUND_OPTIONS, playSoundOnce } from '../services/audio';
import {
  WEEKDAY_SHORT,
  WEEKDAY_TINY,
  formatTimeString24,
  getNextAlarmSummary,
} from '../utils/time';

interface Props {
  alarms: AlarmItem[];
  now: Date;
  timeFormat: TimeFormat;
  defaultSound: SoundProfileId;
  onToggleAlarm: (id: string) => void;
  onSaveAlarm: (alarm: AlarmItem) => void;
  onDeleteAlarm: (id: string) => void;
  onTestRing: (alarm: AlarmItem) => void;
}

export const AlarmView: React.FC<Props> = ({
  alarms,
  now,
  timeFormat,
  defaultSound,
  onToggleAlarm,
  onSaveAlarm,
  onDeleteAlarm,
  onTestRing,
}) => {
  const [editing, setEditing] = useState<AlarmItem | null>(null);
  const nextSummary = getNextAlarmSummary(alarms, now);

  const openNew = () => {
    setEditing({
      id: `al_${Date.now()}`,
      time24: '07:00',
      label: 'Morning Wake',
      enabled: true,
      days: [1, 2, 3, 4, 5],
      soundId: defaultSound,
      vibrate: true,
      flashVisual: true,
      snoozeMinutes: 10,
      gradualVolume: true,
    });
  };

  const toggleDay = (dayIdx: number) => {
    if (!editing) return;
    const exists = editing.days.includes(dayIdx);
    const nextDays = exists
      ? editing.days.filter((d) => d !== dayIdx)
      : [...editing.days, dayIdx].sort((a, b) => a - b);
    setEditing({ ...editing, days: nextDays });
  };

  const formatRepeatText = (days: number[]) => {
    if (days.length === 0) return 'Once';
    if (days.length === 7) return 'Every day';
    if (days.join(',') === '1,2,3,4,5') return 'Weekdays';
    if (days.join(',') === '0,6') return 'Weekends';
    return days.map((d) => WEEKDAY_SHORT[d]).join(', ');
  };

  return (
    <div className="space-y-4">
      {/* Header + Next Alarm Banner */}
      <div className="glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500 dark:text-slate-400">Alarms</div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            {nextSummary
              ? `Next alarm ${nextSummary.diffText}`
              : 'All alarms are off'}
          </h2>
          {nextSummary && (
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {nextSummary.alarm.label || 'Alarm'} ·{' '}
              {(() => {
                const f = formatTimeString24(nextSummary.alarm.time24, timeFormat);
                return f.period ? `${f.main} ${f.period}` : f.main;
              })()}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={openNew}
          className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 font-semibold text-sm flex items-center gap-2 hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Alarm
        </button>
      </div>

      {/* Alarm List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {alarms.map((alarm) => {
          const formatted = formatTimeString24(alarm.time24, timeFormat);
          const soundLabel =
            SOUND_OPTIONS.find((s) => s.id === alarm.soundId)?.name || 'Chime';

          return (
            <div
              key={alarm.id}
              className={`glass-panel rounded-3xl p-5 transition-opacity ${
                alarm.enabled ? 'opacity-100' : 'opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setEditing({ ...alarm })}
                  className="text-left min-w-0 flex-1"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="font-clock text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                      {formatted.main}
                    </span>
                    {formatted.period && (
                      <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                        {formatted.period}
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-medium text-slate-800 dark:text-slate-100 mt-1 truncate">
                    {alarm.label || 'Alarm'}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-1.5">
                    <span>{formatRepeatText(alarm.days)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{soundLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>Snooze {alarm.snoozeMinutes}m</span>
                  </div>
                </button>

                {/* iOS-style Glass Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={alarm.enabled}
                  aria-label={`Toggle ${alarm.label || 'alarm'}`}
                  onClick={() => onToggleAlarm(alarm.id)}
                  className={`min-h-[44px] min-w-[56px] flex items-center justify-center shrink-0`}
                >
                  <span
                    className={`w-13 h-7 rounded-full p-1 transition-colors flex items-center ${
                      alarm.enabled
                        ? 'bg-sky-600 dark:bg-sky-400 justify-end'
                        : 'bg-slate-900/15 dark:bg-white/15 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                  </span>
                </button>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onTestRing(alarm)}
                  className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  Test Ring
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditing({ ...alarm })}
                    className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteAlarm(alarm.id)}
                    aria-label="Delete alarm"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {alarms.length === 0 && (
        <div className="glass-panel rounded-3xl p-8 text-center">
          <Bell className="w-8 h-8 mx-auto text-slate-400 mb-2" />
          <p className="text-sm text-slate-600 dark:text-slate-300">
            No alarms configured yet. Tap Add Alarm to schedule your first wake-up alert.
          </p>
        </div>
      )}

      {/* Create / Edit Alarm Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
          <div className="glass-panel-strong w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Configure Alarm
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                aria-label="Close alarm editor"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl hover:bg-slate-900/5 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                  Time
                </label>
                <input
                  type="time"
                  value={editing.time24}
                  onChange={(e) => setEditing({ ...editing, time24: e.target.value })}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-white/75 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 font-clock text-xl font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                  Label
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={editing.label}
                  onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                  placeholder="Alarm label"
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-white/75 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Repeat Weekdays */}
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-2">
                Repeat Schedule
              </label>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAY_TINY.map((label, idx) => {
                  const active = editing.days.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleDay(idx)}
                      className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950'
                          : 'bg-slate-900/5 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sound & Experience Options */}
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-2">
                Sound &amp; Alert Style
              </label>
              <div className="space-y-2">
                {SOUND_OPTIONS.map((opt) => {
                  const selected = editing.soundId === opt.id;
                  return (
                    <div
                      key={opt.id}
                      className={`flex items-center justify-between gap-2 p-3 rounded-2xl border transition-colors ${
                        selected
                          ? 'border-sky-500 bg-sky-500/10'
                          : 'border-slate-900/10 dark:border-white/10 bg-white/40 dark:bg-white/5'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setEditing({ ...editing, soundId: opt.id });
                          playSoundOnce(opt.id, 0.85);
                        }}
                        className="flex-1 text-left min-h-[44px]"
                      >
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {opt.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {opt.description}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => playSoundOnce(opt.id, 0.85)}
                        aria-label={`Preview ${opt.name}`}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-900/5 dark:hover:bg-white/10"
                      >
                        <Volume2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Toggles: Vibration, Visual Flash, Gradual Volume, Snooze */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setEditing({ ...editing, vibrate: !editing.vibrate })}
                className={`min-h-[44px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between text-sm ${
                  editing.vibrate
                    ? 'border-sky-500 bg-sky-500/10'
                    : 'border-slate-900/10 dark:border-white/10'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Vibrate className="w-4 h-4" />
                  Vibration Alert
                </span>
                <span className="text-xs font-semibold">
                  {editing.vibrate ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setEditing({ ...editing, flashVisual: !editing.flashVisual })
                }
                className={`min-h-[44px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between text-sm ${
                  editing.flashVisual
                    ? 'border-sky-500 bg-sky-500/10'
                    : 'border-slate-900/10 dark:border-white/10'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Zap className="w-4 h-4" />
                  Visual Pulse
                </span>
                <span className="text-xs font-semibold">
                  {editing.flashVisual ? 'On' : 'Off'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                  Snooze Length
                </label>
                <select
                  value={editing.snoozeMinutes}
                  onChange={(e) =>
                    setEditing({ ...editing, snoozeMinutes: Number(e.target.value) })
                  }
                  className="w-full min-h-[44px] px-3 rounded-2xl bg-white/75 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 text-sm text-slate-900 dark:text-white"
                >
                  <option value={5}>5 minutes</option>
                  <option value={10}>10 minutes</option>
                  <option value={15}>15 minutes</option>
                  <option value={20}>20 minutes</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() =>
                    setEditing({ ...editing, gradualVolume: !editing.gradualVolume })
                  }
                  className={`w-full min-h-[44px] px-3 rounded-2xl border text-sm font-medium ${
                    editing.gradualVolume
                      ? 'border-sky-500 bg-sky-500/10'
                      : 'border-slate-900/10 dark:border-white/10'
                  }`}
                >
                  Gradual Ramp: {editing.gradualVolume ? 'On' : 'Off'}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[44px] px-5 rounded-2xl bg-slate-900/5 dark:bg-white/10 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveAlarm(editing);
                  setEditing(null);
                }}
                className="min-h-[44px] px-6 rounded-2xl bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 text-sm font-semibold"
              >
                Save Alarm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
