import { AlarmItem, TempUnit, TimeFormat, WindUnit } from '../types/clock';

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAY_TINY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function formatTimeParts(
  date: Date,
  format: TimeFormat,
  timezone?: string
): { main: string; seconds: string; period: string } {
  const tzOpt = timezone ? { timeZone: timezone } : {};
  const parts = new Intl.DateTimeFormat('en-US', {
    ...tzOpt,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: format === '12h',
  }).formatToParts(date);

  const hour = parts.find((p) => p.type === 'hour')?.value ?? '12';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const second = parts.find((p) => p.type === 'second')?.value ?? '00';
  const period = parts.find((p) => p.type === 'dayPeriod')?.value ?? '';

  return {
    main: `${hour}:${minute}`,
    seconds: second,
    period,
  };
}

export function formatTimeString24(time24: string, format: TimeFormat): { main: string; period: string } {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (format === '24h') {
    return {
      main: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
      period: '',
    };
  }
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return {
    main: `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
    period,
  };
}

export function formatTemp(tempC: number, unit: TempUnit): string {
  const val = unit === 'F' ? (tempC * 9) / 5 + 32 : tempC;
  return `${Math.round(val)}°${unit}`;
}

export function formatWind(kmh: number, unit: WindUnit): string {
  const val = unit === 'mph' ? kmh * 0.621371 : kmh;
  return `${Math.round(val)} ${unit === 'mph' ? 'mph' : 'km/h'}`;
}

export function formatCountdownMs(ms: number): string {
  const clamped = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatStopwatchMs(ms: number): { main: string; centis: string } {
  const totalCentis = Math.floor(Math.max(0, ms) / 10);
  const centis = totalCentis % 100;
  const totalSec = Math.floor(totalCentis / 100);
  const s = totalSec % 60;
  const m = Math.floor(totalSec / 60) % 60;
  const h = Math.floor(totalSec / 3600);
  const main =
    h > 0
      ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return { main, centis: String(centis).padStart(2, '0') };
}

export function getNextAlarmOccurrence(alarm: AlarmItem, now: Date): Date | null {
  if (!alarm.enabled) return null;
  const [hh, mm] = alarm.time24.split(':').map(Number);

  for (let dayOffset = 0; dayOffset <= 7; dayOffset++) {
    const candidate = new Date(now);
    candidate.setDate(now.getDate() + dayOffset);
    candidate.setHours(hh, mm, 0, 0);
    if (candidate.getTime() <= now.getTime()) continue;
    if (alarm.days.length === 0 || alarm.days.includes(candidate.getDay())) {
      return candidate;
    }
  }
  return null;
}

export function getNextAlarmSummary(alarms: AlarmItem[], now: Date): { alarm: AlarmItem; diffText: string } | null {
  let soonest: { alarm: AlarmItem; at: Date } | null = null;
  for (const alarm of alarms) {
    const occ = getNextAlarmOccurrence(alarm, now);
    if (occ && (!soonest || occ.getTime() < soonest.at.getTime())) {
      soonest = { alarm, at: occ };
    }
  }
  if (!soonest) return null;
  const diffMins = Math.max(1, Math.round((soonest.at.getTime() - now.getTime()) / 60000));
  const days = Math.floor(diffMins / (60 * 24));
  const hours = Math.floor((diffMins % (60 * 24)) / 60);
  const mins = diffMins % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (mins > 0 || parts.length === 0) parts.push(`${mins}m`);
  return { alarm: soonest.alarm, diffText: `in ${parts.join(' ')}` };
}

export function getTimezoneOffsetLabel(targetTz: string, now: Date): { offsetLabel: string; dayLabel: string } {
  const localStr = now.toLocaleString('en-US', { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  const targetStr = now.toLocaleString('en-US', { timeZone: targetTz });
  const localDate = new Date(localStr);
  const targetDate = new Date(targetStr);
  const diffHours = Math.round((targetDate.getTime() - localDate.getTime()) / 1800000) / 2;

  const offsetLabel =
    diffHours === 0
      ? 'Same time'
      : diffHours > 0
      ? `+${Number.isInteger(diffHours) ? diffHours : diffHours.toFixed(1)}h ahead`
      : `${Number.isInteger(diffHours) ? diffHours : diffHours.toFixed(1)}h behind`;

  const dayDiff = targetDate.getDate() - localDate.getDate();
  const dayLabel = dayDiff === 0 ? 'Today' : dayDiff === 1 || dayDiff < -20 ? 'Tomorrow' : 'Yesterday';

  return { offsetLabel, dayLabel };
}

export function calculateSleepDuration(bedtime24: string, wakeTime24: string): string {
  const [bh, bm] = bedtime24.split(':').map(Number);
  const [wh, wm] = wakeTime24.split(':').map(Number);
  let totalMins = wh * 60 + wm - (bh * 60 + bm);
  if (totalMins <= 0) totalMins += 24 * 60;
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}
