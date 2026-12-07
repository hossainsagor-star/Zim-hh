import React, { useEffect, useRef, useState } from 'react';
import {
  AlarmClock,
  BedDouble,
  Clock,
  Code2,
  Globe,
  Hourglass,
  LayoutGrid,
  Moon,
  Sun,
  Timer as TimerIcon,
} from 'lucide-react';
import {
  ActiveTab,
  AlarmItem,
  AppSettings,
  BedtimeConfig,
  CitySearchResult,
  EnvironmentData,
  LapItem,
  SoundProfileId,
  TimerItem,
  WidgetKind,
  WorldCity,
} from './types/clock';
import {
  fetchEnvironment,
  fetchQuickCityWeather,
  getCachedEnvironment,
} from './services/weather';
import { startLoopingAlert, stopLoopingAlert } from './services/audio';
import { EnvironmentPanel } from './components/EnvironmentPanel';
import { AlarmView } from './components/AlarmView';
import { WorldClockView } from './components/WorldClockView';
import { TimerView } from './components/TimerView';
import { StopwatchView } from './components/StopwatchView';
import { BedtimeView } from './components/BedtimeView';
import { LiveWidgetCard, WidgetStudioView } from './components/WidgetStudioView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { FlutterExportModal } from './components/FlutterExportModal';
import { AlarmRingingOverlay } from './components/AlarmRingingOverlay';

const STORAGE_KEYS = {
  settings: 'auraclock_settings',
  alarms: 'auraclock_alarms',
  cities: 'auraclock_cities',
  bedtime: 'auraclock_bedtime',
  theme: 'auraclock_theme',
};

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  tempUnit: 'C',
  windUnit: 'kmh',
  timeFormat: '12h',
  showSeconds: true,
  clockFace: 'digital',
  defaultSound: 'dawn_breeze',
  pinnedWidgets: ['analog_glass', 'stacked_weather'],
};

const DEFAULT_ALARMS: AlarmItem[] = [
  {
    id: 'al_default_1',
    time24: '06:30',
    label: 'Morning Sunrise',
    enabled: true,
    days: [1, 2, 3, 4, 5],
    soundId: 'dawn_breeze',
    vibrate: true,
    flashVisual: true,
    snoozeMinutes: 10,
    gradualVolume: true,
  },
  {
    id: 'al_default_2',
    time24: '08:00',
    label: 'Weekend Brunch',
    enabled: false,
    days: [0, 6],
    soundId: 'crystal_glass',
    vibrate: true,
    flashVisual: false,
    snoozeMinutes: 15,
    gradualVolume: true,
  },
];

const DEFAULT_CITIES: WorldCity[] = [
  {
    id: 'city_dhaka',
    name: 'Dhaka',
    country: 'Bangladesh',
    timezone: 'Asia/Dhaka',
    latitude: 23.8103,
    longitude: 90.4125,
  },
  {
    id: 'city_tokyo',
    name: 'Tokyo',
    country: 'Japan',
    timezone: 'Asia/Tokyo',
    latitude: 35.6762,
    longitude: 139.6503,
  },
  {
    id: 'city_london',
    name: 'London',
    country: 'United Kingdom',
    timezone: 'Europe/London',
    latitude: 51.5072,
    longitude: -0.1276,
  },
];

const DEFAULT_BEDTIME: BedtimeConfig = {
  enabled: true,
  bedtime24: '23:00',
  wakeTime24: '06:45',
  days: [0, 1, 2, 3, 4],
  windDownMinutes: 30,
  soundId: 'warm_piano',
  vibrate: true,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'clock', label: 'Clock', icon: Clock },
  { id: 'alarm', label: 'Alarm', icon: AlarmClock },
  { id: 'timer', label: 'Timer', icon: Hourglass },
  { id: 'stopwatch', label: 'Stopwatch', icon: TimerIcon },
  { id: 'bedtime', label: 'Bedtime', icon: BedDouble },
  { id: 'widgets', label: 'Widgets', icon: LayoutGrid },
];

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('clock');
  const [now, setNow] = useState<Date>(() => new Date());

  const [settings, setSettings] = useState<AppSettings>(() =>
    loadJson(STORAGE_KEYS.settings, DEFAULT_SETTINGS)
  );
  const [alarms, setAlarms] = useState<AlarmItem[]>(() =>
    loadJson(STORAGE_KEYS.alarms, DEFAULT_ALARMS)
  );
  const [cities, setCities] = useState<WorldCity[]>(() =>
    loadJson(STORAGE_KEYS.cities, DEFAULT_CITIES)
  );
  const [bedtime, setBedtime] = useState<BedtimeConfig>(() =>
    loadJson(STORAGE_KEYS.bedtime, DEFAULT_BEDTIME)
  );

  const [timers, setTimers] = useState<TimerItem[]>([
    {
      id: 'tm_default',
      label: 'Deep Focus',
      durationMs: 15 * 60_000,
      remainingMs: 15 * 60_000,
      status: 'idle',
      endTimestamp: null,
      soundId: 'crystal_glass',
      vibrate: true,
    },
  ]);

  // Stopwatch state
  const [swRunning, setSwRunning] = useState(false);
  const [swAccumulatedMs, setSwAccumulatedMs] = useState(0);
  const [swStartTime, setSwStartTime] = useState<number | null>(null);
  const [swElapsedMs, setSwElapsedMs] = useState(0);
  const [laps, setLaps] = useState<LapItem[]>([]);

  // Environment state
  const [env, setEnv] = useState<EnvironmentData | null>(() => getCachedEnvironment());
  const [envLoading, setEnvLoading] = useState(false);
  const [envError, setEnvError] = useState<string | null>(null);

  // Overlays
  const [ringingAlarm, setRingingAlarm] = useState<AlarmItem | null>(null);
  const [flutterModalOpen, setFlutterModalOpen] = useState(false);

  const lastTriggeredMinuteRef = useRef<string>('');

  // Sync dark/light class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    try {
      localStorage.setItem(STORAGE_KEYS.theme, settings.theme);
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.alarms, JSON.stringify(alarms));
    } catch {
      // Ignore
    }
  }, [alarms]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.cities, JSON.stringify(cities));
    } catch {
      // Ignore
    }
  }, [cities]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.bedtime, JSON.stringify(bedtime));
    } catch {
      // Ignore
    }
  }, [bedtime]);

  // Master 1-second clock & alarm trigger loop
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = new Date();
      setNow(current);

      const hhmm = `${String(current.getHours()).padStart(2, '0')}:${String(
        current.getMinutes()
      ).padStart(2, '0')}`;
      const minuteStamp = `${current.getFullYear()}-${current.getMonth()}-${current.getDate()}-${hhmm}`;

      if (current.getSeconds() === 0 && lastTriggeredMinuteRef.current !== minuteStamp) {
        const day = current.getDay();
        const match = alarms.find(
          (a) => a.enabled && a.time24 === hhmm && (a.days.length === 0 || a.days.includes(day))
        );
        if (match) {
          lastTriggeredMinuteRef.current = minuteStamp;
          setRingingAlarm(match);
          startLoopingAlert(match.soundId, match.vibrate, match.gradualVolume);
          if (match.days.length === 0) {
            setAlarms((prev) =>
              prev.map((item) => (item.id === match.id ? { ...item, enabled: false } : item))
            );
          }
        }
      }
    }, 1000);
    return () => clearInterval(id);
  }, [alarms]);

  // Concurrent timers loop
  useEffect(() => {
    const hasRunning = timers.some((t) => t.status === 'running');
    if (!hasRunning) return;

    const id = window.setInterval(() => {
      const tickNow = Date.now();
      setTimers((prev) =>
        prev.map((t) => {
          if (t.status !== 'running' || !t.endTimestamp) return t;
          const rem = t.endTimestamp - tickNow;
          if (rem <= 0) {
            startLoopingAlert(t.soundId, t.vibrate, false);
            return { ...t, remainingMs: 0, status: 'completed', endTimestamp: null };
          }
          return { ...t, remainingMs: rem };
        })
      );
    }, 200);
    return () => clearInterval(id);
  }, [timers]);

  // Stopwatch high-precision loop
  useEffect(() => {
    if (!swRunning || swStartTime === null) return;
    let rafId = 0;
    const step = () => {
      setSwElapsedMs(swAccumulatedMs + (Date.now() - swStartTime));
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [swRunning, swStartTime, swAccumulatedMs]);

  // Initial environment load + city weather hydration
  const loadDefaultOrGpsEnvironment = async (forceGps = false) => {
    setEnvLoading(true);
    setEnvError(null);

    const loadCoords = async (
      lat: number,
      lon: number,
      source: 'gps' | 'city',
      name?: string,
      region?: string
    ) => {
      try {
        const data = await fetchEnvironment({
          latitude: lat,
          longitude: lon,
          locationName: name,
          regionLabel: region,
          source,
        });
        setEnv(data);
      } catch (err) {
        setEnvError(err instanceof Error ? err.message : 'Unable to fetch environment data');
      } finally {
        setEnvLoading(false);
      }
    };

    if (!forceGps && env && env.source === 'city') {
      await loadCoords(env.latitude, env.longitude, 'city', env.locationName, env.regionLabel);
      return;
    }

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          loadCoords(pos.coords.latitude, pos.coords.longitude, 'gps');
        },
        () => {
          // Graceful fallback to Dhaka if GPS is unavailable or denied
          loadCoords(23.8103, 90.4125, 'city', 'Dhaka', 'Bangladesh');
        },
        { timeout: 6000 }
      );
    } else {
      await loadCoords(23.8103, 90.4125, 'city', 'Dhaka', 'Bangladesh');
    }
  };

  useEffect(() => {
    loadDefaultOrGpsEnvironment(false);
    // Hydrate weather for saved world cities
    cities.forEach(async (city) => {
      try {
        const wx = await fetchQuickCityWeather(city.latitude, city.longitude);
        setCities((prev) =>
          prev.map((c) => (c.id === city.id ? { ...c, ...wx } : c))
        );
      } catch {
        // Ignore offline city weather errors
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectEnvCity = async (city: CitySearchResult) => {
    setEnvLoading(true);
    setEnvError(null);
    try {
      const data = await fetchEnvironment({
        latitude: city.latitude,
        longitude: city.longitude,
        locationName: city.name,
        regionLabel: city.country,
        source: 'city',
      });
      setEnv(data);
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : 'Failed to load city weather');
    } finally {
      setEnvLoading(false);
    }
  };

  // Alarm handlers
  const handleToggleAlarm = (id: string) => {
    setAlarms((prev) => prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)));
  };
  const handleSaveAlarm = (alarm: AlarmItem) => {
    setAlarms((prev) => {
      const exists = prev.some((a) => a.id === alarm.id);
      return exists ? prev.map((a) => (a.id === alarm.id ? alarm : a)) : [alarm, ...prev];
    });
  };
  const handleDeleteAlarm = (id: string) => {
    setAlarms((prev) => prev.filter((a) => a.id !== id));
  };
  const handleTestRing = (alarm: AlarmItem) => {
    setRingingAlarm(alarm);
    startLoopingAlert(alarm.soundId, alarm.vibrate, alarm.gradualVolume);
  };
  const handleDismissAlarm = () => {
    stopLoopingAlert();
    setRingingAlarm(null);
  };
  const handleSnoozeAlarm = () => {
    if (!ringingAlarm) return;
    stopLoopingAlert();
    const snoozeDate = new Date(Date.now() + ringingAlarm.snoozeMinutes * 60_000);
    const snoozeTime24 = `${String(snoozeDate.getHours()).padStart(2, '0')}:${String(
      snoozeDate.getMinutes()
    ).padStart(2, '0')}`;
    const snoozedAlarm: AlarmItem = {
      ...ringingAlarm,
      id: `snooze_${Date.now()}`,
      time24: snoozeTime24,
      label: `${ringingAlarm.label || 'Alarm'} (Snoozed)`,
      days: [],
      enabled: true,
    };
    setAlarms((prev) => [snoozedAlarm, ...prev]);
    setRingingAlarm(null);
  };

  // Timer handlers
  const handleAddTimer = (label: string, durationMs: number, soundId: SoundProfileId) => {
    const newTimer: TimerItem = {
      id: `tm_${Date.now()}`,
      label,
      durationMs,
      remainingMs: durationMs,
      status: 'running',
      endTimestamp: Date.now() + durationMs,
      soundId,
      vibrate: true,
    };
    setTimers((prev) => [newTimer, ...prev]);
  };
  const handleToggleTimer = (id: string) => {
    setTimers((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        if (t.status === 'running') {
          const rem = t.endTimestamp ? Math.max(0, t.endTimestamp - Date.now()) : t.remainingMs;
          return { ...t, status: 'paused', remainingMs: rem, endTimestamp: null };
        }
        return {
          ...t,
          status: 'running',
          endTimestamp: Date.now() + t.remainingMs,
        };
      })
    );
  };
  const handleResetTimer = (id: string) => {
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, status: 'idle', remainingMs: t.durationMs, endTimestamp: null }
          : t
      )
    );
  };
  const handleAddMinute = (id: string) => {
    setTimers((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const extra = 60_000;
        return {
          ...t,
          durationMs: t.durationMs + extra,
          remainingMs: t.remainingMs + extra,
          endTimestamp: t.endTimestamp ? t.endTimestamp + extra : null,
        };
      })
    );
  };
  const handleDeleteTimer = (id: string) => {
    stopLoopingAlert();
    setTimers((prev) => prev.filter((t) => t.id !== id));
  };
  const handleStopCompletedTimer = (id: string) => {
    stopLoopingAlert();
    handleResetTimer(id);
  };

  // Stopwatch handlers
  const handleToggleStopwatch = () => {
    if (swRunning) {
      const total = swStartTime ? swAccumulatedMs + (Date.now() - swStartTime) : swElapsedMs;
      setSwAccumulatedMs(total);
      setSwElapsedMs(total);
      setSwStartTime(null);
      setSwRunning(false);
    } else {
      setSwStartTime(Date.now());
      setSwRunning(true);
    }
  };
  const handleLapStopwatch = () => {
    const prevTotal = laps.length > 0 ? laps[0].totalMs : 0;
    const newLap: LapItem = {
      id: laps.length + 1,
      lapMs: Math.max(0, swElapsedMs - prevTotal),
      totalMs: swElapsedMs,
    };
    setLaps((prev) => [newLap, ...prev]);
  };
  const handleResetStopwatch = () => {
    setSwRunning(false);
    setSwAccumulatedMs(0);
    setSwStartTime(null);
    setSwElapsedMs(0);
    setLaps([]);
  };

  // World city handlers
  const handleAddCity = (city: WorldCity) => {
    setCities((prev) => {
      const exists = prev.some((c) => c.id === city.id);
      return exists ? prev.map((c) => (c.id === city.id ? city : c)) : [...prev, city];
    });
  };
  const handleRemoveCity = (id: string) => {
    setCities((prev) => prev.filter((c) => c.id !== id));
  };

  // Widget pin toggle
  const handleTogglePinWidget = (kind: WidgetKind) => {
    setSettings((prev) => {
      const exists = prev.pinnedWidgets.includes(kind);
      return {
        ...prev,
        pinnedWidgets: exists
          ? prev.pinnedWidgets.filter((w) => w !== kind)
          : [...prev.pinnedWidgets, kind],
      };
    });
  };

  return (
    <div className="ambient-backdrop min-h-screen flex flex-col pb-20 md:pb-8">
      {/* Top Bar Contract: 3 zones — Brand wordmark | Single-line Nav Links | Primary Action */}
      <header className="sticky top-0 z-30 glass-panel border-x-0 border-t-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('clock');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <Globe className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            AuraClock
          </a>

          <nav
            aria-label="Primary clock navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[44px] whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'border-sky-600 dark:border-sky-400 text-slate-900 dark:text-white font-semibold'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <PWAInstallButton />
          </div>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* Workspace Utility Toolbar: Theme Toggle + Unit Switches + Flutter Code Export */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-600 dark:text-slate-300">
            iOS Liquid Glass · Google Clock Suite · Open-Meteo Real-Time Environment
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))
              }
              aria-label="Toggle Dark and Light glass theme"
              className="min-h-[44px] px-4 rounded-2xl glass-panel text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              {settings.theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-amber-300" /> Light Glass
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-slate-700" /> Dark Glass
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setFlutterModalOpen(true)}
              className="min-h-[44px] px-4 rounded-2xl glass-panel text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 text-sky-700 dark:text-sky-300"
            >
              <Code2 className="w-4 h-4" />
              Flutter / Dart APK Code
            </button>
          </div>
        </div>

        {/* Two-Column Desktop Architecture / Single-Column Mobile Stack */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Primary Active Google Clock Module */}
          <div className="lg:col-span-7 space-y-5">
            {activeTab === 'clock' && (
              <WorldClockView
                now={now}
                cities={cities}
                timeFormat={settings.timeFormat}
                showSeconds={settings.showSeconds}
                clockFace={settings.clockFace}
                tempUnit={settings.tempUnit}
                onChangeClockFace={(face) => setSettings((s) => ({ ...s, clockFace: face }))}
                onToggleTimeFormat={() =>
                  setSettings((s) => ({
                    ...s,
                    timeFormat: s.timeFormat === '12h' ? '24h' : '12h',
                  }))
                }
                onToggleSeconds={() =>
                  setSettings((s) => ({ ...s, showSeconds: !s.showSeconds }))
                }
                onAddCity={handleAddCity}
                onRemoveCity={handleRemoveCity}
              />
            )}

            {activeTab === 'alarm' && (
              <AlarmView
                alarms={alarms}
                now={now}
                timeFormat={settings.timeFormat}
                defaultSound={settings.defaultSound}
                onToggleAlarm={handleToggleAlarm}
                onSaveAlarm={handleSaveAlarm}
                onDeleteAlarm={handleDeleteAlarm}
                onTestRing={handleTestRing}
              />
            )}

            {activeTab === 'timer' && (
              <TimerView
                timers={timers}
                defaultSound={settings.defaultSound}
                onAddTimer={handleAddTimer}
                onToggleTimer={handleToggleTimer}
                onResetTimer={handleResetTimer}
                onAddMinute={handleAddMinute}
                onDeleteTimer={handleDeleteTimer}
                onStopCompleted={handleStopCompletedTimer}
              />
            )}

            {activeTab === 'stopwatch' && (
              <StopwatchView
                elapsedMs={swElapsedMs}
                isRunning={swRunning}
                laps={laps}
                onToggle={handleToggleStopwatch}
                onLap={handleLapStopwatch}
                onReset={handleResetStopwatch}
              />
            )}

            {activeTab === 'bedtime' && (
              <BedtimeView
                config={bedtime}
                timeFormat={settings.timeFormat}
                onChange={setBedtime}
              />
            )}

            {activeTab === 'widgets' && (
              <WidgetStudioView
                now={now}
                env={env}
                alarms={alarms}
                cities={cities}
                timeFormat={settings.timeFormat}
                tempUnit={settings.tempUnit}
                pinnedWidgets={settings.pinnedWidgets}
                onTogglePin={handleTogglePinWidget}
              />
            )}
          </div>

          {/* Right Column: Live Environment + Pinned Home-Screen Widgets */}
          <aside className="lg:col-span-5 space-y-5">
            <EnvironmentPanel
              env={env}
              loading={envLoading}
              error={envError}
              tempUnit={settings.tempUnit}
              windUnit={settings.windUnit}
              timeFormat={settings.timeFormat}
              onRefresh={() => loadDefaultOrGpsEnvironment(false)}
              onUseGps={() => loadDefaultOrGpsEnvironment(true)}
              onSelectCity={handleSelectEnvCity}
              onToggleTempUnit={() =>
                setSettings((s) => ({ ...s, tempUnit: s.tempUnit === 'C' ? 'F' : 'C' }))
              }
              onToggleWindUnit={() =>
                setSettings((s) => ({ ...s, windUnit: s.windUnit === 'kmh' ? 'mph' : 'kmh' }))
              }
            />

            {settings.pinnedWidgets.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Pinned Glass Widgets
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('widgets')}
                    className="min-h-[44px] px-2 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
                  >
                    Customize
                  </button>
                </div>
                {settings.pinnedWidgets.map((kind) => (
                  <LiveWidgetCard
                    key={kind}
                    kind={kind}
                    now={now}
                    env={env}
                    alarms={alarms}
                    cities={cities}
                    timeFormat={settings.timeFormat}
                    tempUnit={settings.tempUnit}
                  />
                ))}
              </div>
            )}
          </aside>
        </div>
      </main>

      {/* Mobile Fixed Thumb-Zone Bottom Navigation Bar (<= 15% height) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 glass-panel-strong border-x-0 border-b-0"
      >
        <div className="grid grid-cols-6 items-center h-16 px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
      <FlutterExportModal
        open={flutterModalOpen}
        onClose={() => setFlutterModalOpen(false)}
      />
      <AlarmRingingOverlay
        alarm={ringingAlarm}
        now={now}
        timeFormat={settings.timeFormat}
        onSnooze={handleSnoozeAlarm}
        onDismiss={handleDismissAlarm}
      />
    </div>
  );
};

export default App;
