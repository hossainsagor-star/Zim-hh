import React from 'react';
import { Pin, PinOff } from 'lucide-react';
import {
  AlarmItem,
  EnvironmentData,
  TempUnit,
  TimeFormat,
  WidgetKind,
  WorldCity,
} from '../types/clock';
import { decodeAqi, decodeWeatherCode } from '../services/weather';
import {
  formatTemp,
  formatTimeParts,
  formatTimeString24,
  getNextAlarmSummary,
} from '../utils/time';
import { AnalogClockFace } from './AnalogClockFace';
import { WeatherIcon } from './WeatherIcon';

interface Props {
  now: Date;
  env: EnvironmentData | null;
  alarms: AlarmItem[];
  cities: WorldCity[];
  timeFormat: TimeFormat;
  tempUnit: TempUnit;
  pinnedWidgets: WidgetKind[];
  onTogglePin: (kind: WidgetKind) => void;
}

interface WidgetMeta {
  kind: WidgetKind;
  title: string;
  subtitle: string;
}

const WIDGET_CATALOG: WidgetMeta[] = [
  {
    kind: 'analog_glass',
    title: 'Google Clock Analog Glass',
    subtitle: '2×2 translucent dial with sweeping second hand',
  },
  {
    kind: 'stacked_weather',
    title: 'Stacked Clock + Weather',
    subtitle: '4×2 iOS glass time, next alarm & live weather',
  },
  {
    kind: 'dual_world',
    title: 'Dual City World Widget',
    subtitle: 'Compare local time against two pinned cities',
  },
  {
    kind: 'environment_compact',
    title: 'Environment & AQI Tile',
    subtitle: 'Live temperature, humidity, wind & US AQI',
  },
];

export const LiveWidgetCard: React.FC<{
  kind: WidgetKind;
  now: Date;
  env: EnvironmentData | null;
  alarms: AlarmItem[];
  cities: WorldCity[];
  timeFormat: TimeFormat;
  tempUnit: TempUnit;
}> = ({ kind, now, env, alarms, cities, timeFormat, tempUnit }) => {
  const localParts = formatTimeParts(now, timeFormat);
  const nextAlarm = getNextAlarmSummary(alarms, now);
  const wx = env ? decodeWeatherCode(env.current.weatherCode, env.current.isDay) : null;
  const aqi = env ? decodeAqi(env.airQuality.usAqi) : null;

  if (kind === 'analog_glass') {
    return (
      <div className="glass-panel rounded-3xl p-5 flex items-center justify-between gap-4">
        <AnalogClockFace date={now} size={136} showSeconds />
        <div className="min-w-0 flex-1 text-right">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(now)}
          </div>
          <div className="font-clock text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {localParts.main} {localParts.period}
          </div>
          {nextAlarm && (
            <div className="text-xs text-sky-600 dark:text-sky-400 mt-1 truncate">
              Alarm {nextAlarm.diffText}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (kind === 'stacked_weather') {
    return (
      <div className="glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-clock text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              {localParts.main}
              {localParts.period && (
                <span className="text-base ml-1.5 text-slate-500 dark:text-slate-400">
                  {localParts.period}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric' }).format(now)}
              {nextAlarm
                ? ` · Next ${formatTimeString24(nextAlarm.alarm.time24, timeFormat).main}`
                : ''}
            </div>
          </div>

          {env && wx && (
            <div className="flex items-center gap-2 shrink-0">
              <WeatherIcon kind={wx.kind} className="w-7 h-7" />
              <div className="text-right">
                <div className="font-clock text-lg font-bold">
                  {formatTemp(env.current.tempC, tempUnit)}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[110px]">
                  {env.locationName}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (kind === 'dual_world') {
    const pair = cities.slice(0, 2);
    return (
      <div className="glass-panel rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Local · {localParts.main} {localParts.period}</span>
          <span>World Pair</span>
        </div>
        {pair.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Add cities in World Clock to populate this widget.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {pair.map((c) => {
              const p = formatTimeParts(now, timeFormat, c.timezone);
              return (
                <div key={c.id} className="p-3 rounded-2xl bg-slate-900/5 dark:bg-white/5">
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{c.name}</div>
                  <div className="font-clock text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                    {p.main} <span className="text-xs font-normal">{p.period}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="glass-panel rounded-3xl p-5 flex items-center justify-between gap-4">
      {env && wx && aqi ? (
        <>
          <div className="flex items-center gap-3 min-w-0">
            <WeatherIcon kind={wx.kind} className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {env.locationName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {wx.label} · Humidity {env.current.humidity}%
              </div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-clock text-2xl font-bold">
              {formatTemp(env.current.tempC, tempUnit)}
            </div>
            <div className={`text-xs font-semibold ${aqi.toneClass}`}>
              AQI {env.airQuality.usAqi} · {aqi.label}
            </div>
          </div>
        </>
      ) : (
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Syncing live environment metrics...
        </div>
      )}
    </div>
  );
};

export const WidgetStudioView: React.FC<Props> = ({
  now,
  env,
  alarms,
  cities,
  timeFormat,
  tempUnit,
  pinnedWidgets,
  onTogglePin,
}) => {
  return (
    <div className="space-y-4">
      <section className="glass-panel rounded-3xl p-5">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Home-Screen Widgets
        </div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white mt-0.5">
          Google Clock &amp; iOS Glass Widget Studio
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
          Pin any live widget below to mirror it onto your main Clock dashboard, or copy the Flutter HomeWidget export in Settings.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {WIDGET_CATALOG.map((meta) => {
          const isPinned = pinnedWidgets.includes(meta.kind);
          return (
            <div key={meta.kind} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {meta.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {meta.subtitle}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onTogglePin(meta.kind)}
                  className={`min-h-[44px] px-3.5 rounded-2xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    isPinned
                      ? 'bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950'
                      : 'bg-slate-900/5 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {isPinned ? (
                    <>
                      <PinOff className="w-3.5 h-3.5" /> Pinned
                    </>
                  ) : (
                    <>
                      <Pin className="w-3.5 h-3.5" /> Pin
                    </>
                  )}
                </button>
              </div>

              <LiveWidgetCard
                kind={meta.kind}
                now={now}
                env={env}
                alarms={alarms}
                cities={cities}
                timeFormat={timeFormat}
                tempUnit={tempUnit}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
