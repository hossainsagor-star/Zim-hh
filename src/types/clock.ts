export type ThemeMode = 'dark' | 'light';
export type TempUnit = 'C' | 'F';
export type WindUnit = 'kmh' | 'mph';
export type TimeFormat = '12h' | '24h';

export type SoundProfileId =
  | 'dawn_breeze'
  | 'crystal_glass'
  | 'warm_piano'
  | 'digital_beep'
  | 'silent_visual';

export type ActiveTab =
  | 'clock'
  | 'alarm'
  | 'timer'
  | 'stopwatch'
  | 'bedtime'
  | 'widgets';

export type WidgetKind =
  | 'analog_glass'
  | 'stacked_weather'
  | 'dual_world'
  | 'environment_compact';

export interface AlarmItem {
  id: string;
  time24: string; // HH:MM
  label: string;
  enabled: boolean;
  days: number[]; // 0 = Sun ... 6 = Sat; empty = one-shot
  soundId: SoundProfileId;
  vibrate: boolean;
  flashVisual: boolean;
  snoozeMinutes: number;
  gradualVolume: boolean;
}

export interface WorldCity {
  id: string;
  name: string;
  country: string;
  timezone: string;
  latitude: number;
  longitude: number;
  tempC?: number;
  weatherCode?: number;
  isDay?: boolean;
}

export interface TimerItem {
  id: string;
  label: string;
  durationMs: number;
  remainingMs: number;
  status: 'idle' | 'running' | 'paused' | 'completed';
  endTimestamp: number | null;
  soundId: SoundProfileId;
  vibrate: boolean;
}

export interface LapItem {
  id: number;
  lapMs: number;
  totalMs: number;
}

export interface BedtimeConfig {
  enabled: boolean;
  bedtime24: string;
  wakeTime24: string;
  days: number[];
  windDownMinutes: number;
  soundId: SoundProfileId;
  vibrate: boolean;
}

export interface AppSettings {
  theme: ThemeMode;
  tempUnit: TempUnit;
  windUnit: WindUnit;
  timeFormat: TimeFormat;
  showSeconds: boolean;
  clockFace: 'digital' | 'analog';
  defaultSound: SoundProfileId;
  pinnedWidgets: WidgetKind[];
}

export interface CitySearchResult {
  id: number;
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

export interface HourlyPoint {
  time: string;
  tempC: number;
  weatherCode: number;
}

export interface EnvironmentData {
  locationName: string;
  regionLabel: string;
  latitude: number;
  longitude: number;
  source: 'gps' | 'city';
  updatedAt: number;
  timezone: string;
  current: {
    tempC: number;
    feelsLikeC: number;
    humidity: number;
    weatherCode: number;
    isDay: boolean;
    windKmh: number;
    windDirection: number;
    pressureHpa: number;
    precipitationMm: number;
  };
  daily: {
    highC: number;
    lowC: number;
    sunrise: string;
    sunset: string;
    uvMax: number;
  };
  hourly: HourlyPoint[];
  airQuality: {
    usAqi: number;
    euAqi: number;
    pm25: number;
    pm10: number;
    ozone: number;
    no2: number;
  };
}
