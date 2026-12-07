import React from 'react';
import { AlarmClock, BellOff } from 'lucide-react';
import { AlarmItem, TimeFormat } from '../types/clock';
import { formatTimeParts } from '../utils/time';

interface Props {
  alarm: AlarmItem | null;
  now: Date;
  timeFormat: TimeFormat;
  onSnooze: () => void;
  onDismiss: () => void;
}

export const AlarmRingingOverlay: React.FC<Props> = ({
  alarm,
  now,
  timeFormat,
  onSnooze,
  onDismiss,
}) => {
  if (!alarm) return null;
  const parts = formatTimeParts(now, timeFormat);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Active alarm ringing"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center backdrop-blur-2xl ${
        alarm.flashVisual
          ? 'bg-sky-950/90 animate-pulse'
          : 'bg-slate-950/90'
      }`}
    >
      <div className="glass-panel-strong max-w-md w-full rounded-3xl p-8 space-y-6">
        <div className="w-16 h-16 mx-auto rounded-full bg-sky-500/20 flex items-center justify-center">
          <AlarmClock className="w-8 h-8 text-sky-400" />
        </div>

        <div>
          <div className="text-xs text-sky-300 font-semibold">
            Alarm Ringing
          </div>
          <div className="font-clock text-6xl font-bold text-white mt-2">
            {parts.main}
            {parts.period && (
              <span className="text-2xl ml-2 text-slate-300">{parts.period}</span>
            )}
          </div>
          <div className="text-lg font-medium text-slate-200 mt-2">
            {alarm.label || 'Alarm'}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={onSnooze}
            className="min-h-[52px] rounded-2xl bg-white/15 hover:bg-white/20 text-white font-semibold text-sm transition-colors"
          >
            Snooze {alarm.snoozeMinutes}m
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[52px] rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <BellOff className="w-4 h-4" />
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
};
