import React, { useState } from 'react';
import { Globe, Plus, Search, Trash2, X } from 'lucide-react';
import {
  CitySearchResult,
  TempUnit,
  TimeFormat,
  WorldCity,
} from '../types/clock';
import { decodeWeatherCode, fetchQuickCityWeather, searchCities } from '../services/weather';
import { formatTemp, formatTimeParts, getTimezoneOffsetLabel } from '../utils/time';
import { AnalogClockFace } from './AnalogClockFace';
import { WeatherIcon } from './WeatherIcon';

interface Props {
  now: Date;
  cities: WorldCity[];
  timeFormat: TimeFormat;
  showSeconds: boolean;
  clockFace: 'digital' | 'analog';
  tempUnit: TempUnit;
  onChangeClockFace: (face: 'digital' | 'analog') => void;
  onToggleTimeFormat: () => void;
  onToggleSeconds: () => void;
  onAddCity: (city: WorldCity) => void;
  onRemoveCity: (id: string) => void;
}

export const WorldClockView: React.FC<Props> = ({
  now,
  cities,
  timeFormat,
  showSeconds,
  clockFace,
  tempUnit,
  onChangeClockFace,
  onToggleTimeFormat,
  onToggleSeconds,
  onAddCity,
  onRemoveCity,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CitySearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const localParts = formatTimeParts(now, timeFormat);
  const localDateText = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(now);
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const handleCityQuery = async (val: string) => {
    setQuery(val);
    if (val.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const found = await searchCities(val);
      setResults(found);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const pickCity = async (c: CitySearchResult) => {
    const base: WorldCity = {
      id: `${c.id}_${c.timezone}`,
      name: c.name,
      country: c.country,
      timezone: c.timezone,
      latitude: c.latitude,
      longitude: c.longitude,
    };
    onAddCity(base);
    setModalOpen(false);
    setQuery('');
    setResults([]);
    try {
      const wx = await fetchQuickCityWeather(c.latitude, c.longitude);
      onAddCity({ ...base, ...wx });
    } catch {
      // City still added cleanly without weather
    }
  };

  return (
    <div className="space-y-4">
      {/* Primary Glass Clock Face */}
      <section className="glass-panel rounded-3xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Local Time · {localTz}
            </div>
            <div className="text-sm font-medium text-slate-700 dark:text-slate-200 mt-0.5">
              {localDateText}
            </div>
          </div>

          {/* Interactive Segmented Control + Format Toggles */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center p-1 rounded-xl bg-slate-900/5 dark:bg-white/10">
              <button
                type="button"
                onClick={() => onChangeClockFace('digital')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  clockFace === 'digital'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Digital
              </button>
              <button
                type="button"
                onClick={() => onChangeClockFace('analog')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  clockFace === 'analog'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Analog
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleTimeFormat}
              className="min-h-[44px] px-3 rounded-xl bg-slate-900/5 dark:bg-white/10 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {timeFormat.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={onToggleSeconds}
              className="min-h-[44px] px-3 rounded-xl bg-slate-900/5 dark:bg-white/10 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {showSeconds ? 'Sec On' : 'Sec Off'}
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
          {clockFace === 'analog' && (
            <AnalogClockFace date={now} size={196} showSeconds={showSeconds} />
          )}

          <div className="text-center sm:text-left">
            <div className="flex items-baseline justify-center sm:justify-start gap-2">
              <span className="font-clock text-5xl sm:text-7xl font-bold tracking-tight text-slate-900 dark:text-white">
                {localParts.main}
              </span>
              {showSeconds && (
                <span className="font-clock text-2xl sm:text-3xl font-semibold text-sky-600 dark:text-sky-400">
                  :{localParts.seconds}
                </span>
              )}
              {localParts.period && (
                <span className="text-lg sm:text-2xl font-semibold text-slate-500 dark:text-slate-400 ml-1">
                  {localParts.period}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* World Clocks Header */}
      <div className="flex items-center justify-between px-1">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <Globe className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          World Clock
        </h3>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[44px] px-4 rounded-2xl bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add City
        </button>
      </div>

      {/* World Cities Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {cities.map((city) => {
          const parts = formatTimeParts(now, timeFormat, city.timezone);
          const { offsetLabel, dayLabel } = getTimezoneOffsetLabel(city.timezone, now);
          const wx =
            city.weatherCode !== undefined
              ? decodeWeatherCode(city.weatherCode, city.isDay ?? true)
              : null;

          return (
            <div
              key={city.id}
              className="glass-panel rounded-3xl p-5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {dayLabel} · {offsetLabel}
                </div>
                <div className="text-lg font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                  {city.name}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                  <span>{city.country}</span>
                  {wx && city.tempC !== undefined && (
                    <>
                      <span aria-hidden="true">·</span>
                      <WeatherIcon kind={wx.kind} className="w-3.5 h-3.5 inline" />
                      <span className="tabular-nums font-medium">
                        {formatTemp(city.tempC, tempUnit)}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  <span className="font-clock text-2xl font-bold text-slate-900 dark:text-white">
                    {parts.main}
                  </span>
                  {parts.period && (
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-1">
                      {parts.period}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveCity(city.id)}
                  aria-label={`Remove ${city.name}`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add City Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4">
          <div className="glass-panel-strong w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Add World City
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close city picker"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl hover:bg-slate-900/5 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => handleCityQuery(e.target.value)}
                placeholder="Search city or country..."
                className="w-full min-h-[48px] pl-10 pr-4 rounded-2xl bg-white/75 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/15 text-sm text-slate-900 dark:text-white"
              />
            </div>

            {searching && (
              <p className="text-xs text-slate-500 dark:text-slate-400">Searching...</p>
            )}

            <div className="max-h-64 overflow-y-auto divide-y divide-slate-900/5 dark:divide-white/10">
              {results.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => pickCity(r)}
                  className="w-full min-h-[48px] px-2 py-2.5 flex items-center justify-between text-left hover:bg-sky-500/10 rounded-xl transition-colors"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {r.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {r.admin1 ? `${r.admin1}, ` : ''}{r.country} · {r.timezone}
                    </div>
                  </div>
                  <Plus className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                </button>
              ))}
              {!searching && query.trim().length >= 2 && results.length === 0 && (
                <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  No matching cities found.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
