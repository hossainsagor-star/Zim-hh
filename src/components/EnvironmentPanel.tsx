import React, { useState } from 'react';
import {
  Compass,
  Droplets,
  Gauge,
  LocateFixed,
  RefreshCw,
  Search,
  Sunrise,
  Sunset,
  Wind,
  X,
} from 'lucide-react';
import {
  CitySearchResult,
  EnvironmentData,
  TempUnit,
  TimeFormat,
  WindUnit,
} from '../types/clock';
import { decodeAqi, decodeWeatherCode, searchCities } from '../services/weather';
import { formatTemp, formatTimeString24, formatWind } from '../utils/time';
import { WeatherIcon } from './WeatherIcon';

interface Props {
  env: EnvironmentData | null;
  loading: boolean;
  error: string | null;
  tempUnit: TempUnit;
  windUnit: WindUnit;
  timeFormat: TimeFormat;
  onRefresh: () => void;
  onUseGps: () => void;
  onSelectCity: (city: CitySearchResult) => void;
  onToggleTempUnit: () => void;
  onToggleWindUnit: () => void;
}

export const EnvironmentPanel: React.FC<Props> = ({
  env,
  loading,
  error,
  tempUnit,
  windUnit,
  timeFormat,
  onRefresh,
  onUseGps,
  onSelectCity,
  onToggleTempUnit,
  onToggleWindUnit,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CitySearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const handleSearch = async (value: string) => {
    setQuery(value);
    if (value.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const found = await searchCities(value);
      setResults(found);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const weatherInfo = env
    ? decodeWeatherCode(env.current.weatherCode, env.current.isDay)
    : null;
  const aqiInfo = env ? decodeAqi(env.airQuality.usAqi) : null;

  const formatIsoClock = (iso: string) => {
    if (!iso || iso.length < 16) return '--:--';
    const hm = iso.slice(11, 16);
    const formatted = formatTimeString24(hm, timeFormat);
    return formatted.period ? `${formatted.main} ${formatted.period}` : formatted.main;
  };

  return (
    <section
      className="glass-panel rounded-3xl p-5 sm:p-6 transition-all"
      aria-label="Real-time environment and weather"
    >
      {/* Top location + controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>{env?.source === 'gps' ? 'Current Location' : 'Saved Location'}</span>
            <span aria-hidden="true">·</span>
            <span>Open-Meteo Live</span>
          </div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white truncate">
            {env ? `${env.locationName}${env.regionLabel ? `, ${env.regionLabel}` : ''}` : 'Detecting Location...'}
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onUseGps}
            title="Use GPS location"
            aria-label="Use GPS location"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-slate-900/5 dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/15 transition-colors"
          >
            <LocateFixed className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            title="Search city"
            aria-label="Search city"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-slate-900/5 dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/15 transition-colors"
          >
            {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh environment"
            aria-label="Refresh environment"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-slate-900/5 dark:bg-white/10 hover:bg-slate-900/10 dark:hover:bg-white/15 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* City Search Bar */}
      {searchOpen && (
        <div className="mb-4 space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search any city (e.g. Dhaka, Tokyo, London)..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl bg-white/70 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          {searching && (
            <p className="text-xs text-slate-500 dark:text-slate-400 px-1">Searching cities...</p>
          )}
          {results.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded-2xl bg-white/80 dark:bg-slate-950/80 border border-slate-900/10 dark:border-white/10 divide-y divide-slate-900/5 dark:divide-white/10">
              {results.map((city) => (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => {
                    onSelectCity(city);
                    setSearchOpen(false);
                    setQuery('');
                    setResults([]);
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 text-left flex items-center justify-between hover:bg-sky-500/10 transition-colors"
                >
                  <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {city.name}
                    {city.admin1 ? `, ${city.admin1}` : ''}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0 ml-2">
                    {city.country}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {error && !env && (
        <div className="py-4 text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      {!env && loading && (
        <div className="py-6 flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>Syncing live weather &amp; air quality...</span>
        </div>
      )}

      {env && weatherInfo && aqiInfo && (
        <>
          {/* Hero Temp + Condition + AQI summary */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-slate-900/5 dark:bg-white/10 flex items-center justify-center shrink-0">
                <WeatherIcon kind={weatherInfo.kind} className="w-8 h-8" />
              </div>
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="font-clock text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {formatTemp(env.current.tempC, tempUnit)}
                  </span>
                  <button
                    type="button"
                    onClick={onToggleTempUnit}
                    className="min-h-[44px] px-2.5 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
                    title="Switch Celsius / Fahrenheit"
                  >
                    Switch to °{tempUnit === 'C' ? 'F' : 'C'}
                  </button>
                </div>
                <div className="text-sm text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-1.5">
                  <span className="font-medium">{weatherInfo.label}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    Feels {formatTemp(env.current.feelsLikeC, tempUnit)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    H {formatTemp(env.daily.highC, tempUnit)} / L {formatTemp(env.daily.lowC, tempUnit)}
                  </span>
                </div>
              </div>
            </div>

            {/* Air Quality Summary */}
            <div className="text-left sm:text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Air Quality · US AQI
              </div>
              <div className={`font-clock text-2xl font-bold ${aqiInfo.toneClass}`}>
                {env.airQuality.usAqi}{' '}
                <span className="font-sans text-sm font-semibold">{aqiInfo.label}</span>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                PM2.5 {env.airQuality.pm25.toFixed(1)} µg/m³ · PM10 {env.airQuality.pm10.toFixed(1)}
              </div>
            </div>
          </div>

          {/* Core Environment Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-900/10 dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <Droplets className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Humidity</div>
                <div className="text-sm font-semibold tabular-nums">{env.current.humidity}%</div>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleWindUnit}
              className="flex items-center gap-2.5 text-left min-h-[44px]"
              title="Toggle km/h and mph"
            >
              <Wind className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Wind</div>
                <div className="text-sm font-semibold tabular-nums">
                  {formatWind(env.current.windKmh, windUnit)}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-2.5">
              <Sunrise className="w-4 h-4 text-amber-500 dark:text-amber-300 shrink-0" />
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Sunrise</div>
                <div className="text-sm font-semibold tabular-nums">
                  {formatIsoClock(env.daily.sunrise)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Sunset className="w-4 h-4 text-orange-500 dark:text-orange-300 shrink-0" />
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Sunset</div>
                <div className="text-sm font-semibold tabular-nums">
                  {formatIsoClock(env.daily.sunset)}
                </div>
              </div>
            </div>
          </div>

          {/* Expand / Collapse 12h Forecast & Atmospheric Telemetry */}
          <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">
              Updated {new Date(env.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="min-h-[44px] px-2 font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
            >
              {expanded ? 'Hide 12h & Air Details' : 'View 12h & Air Details'}
            </button>
          </div>

          {expanded && (
            <div className="mt-3 pt-4 border-t border-slate-900/10 dark:border-white/10 space-y-4">
              {/* 12h Hourly Strip */}
              <div className="flex gap-3 overflow-x-auto pb-1">
                {env.hourly.map((pt) => {
                  const ptWeather = decodeWeatherCode(pt.weatherCode, true);
                  const hm = pt.time.slice(11, 16);
                  const fTime = formatTimeString24(hm, timeFormat);
                  return (
                    <div
                      key={pt.time}
                      className="min-w-[68px] py-2.5 px-2 rounded-2xl bg-slate-900/5 dark:bg-white/5 flex flex-col items-center gap-1.5 shrink-0"
                    >
                      <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {fTime.main}
                        {fTime.period ? ` ${fTime.period}` : ''}
                      </span>
                      <WeatherIcon kind={ptWeather.kind} className="w-5 h-5" />
                      <span className="text-sm font-semibold tabular-nums">
                        {formatTemp(pt.tempC, tempUnit)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Extra Atmospheric Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="flex items-center gap-2">
                  <Gauge className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">Pressure</div>
                    <div className="text-sm font-semibold tabular-nums">{env.current.pressureHpa} hPa</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">UV Max / EU AQI</div>
                    <div className="text-sm font-semibold tabular-nums">
                      UV {env.daily.uvMax.toFixed(1)} · {env.airQuality.euAqi}
                    </div>
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Ozone (O₃)</div>
                  <div className="text-sm font-semibold tabular-nums">{env.airQuality.ozone.toFixed(1)} µg/m³</div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Nitrogen Dioxide</div>
                  <div className="text-sm font-semibold tabular-nums">{env.airQuality.no2.toFixed(1)} µg/m³</div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
