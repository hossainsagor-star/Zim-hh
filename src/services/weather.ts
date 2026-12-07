import { CitySearchResult, EnvironmentData } from '../types/clock';

const ENV_CACHE_KEY = 'auraclock_env_cache';

export interface DecodedWeather {
  label: string;
  kind: 'sun' | 'moon' | 'partly-cloudy' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';
}

export function decodeWeatherCode(code: number, isDay = true): DecodedWeather {
  if (code === 0) return { label: isDay ? 'Clear Sky' : 'Clear Night', kind: isDay ? 'sun' : 'moon' };
  if (code === 1 || code === 2) {
    return { label: code === 1 ? 'Mainly Clear' : 'Partly Cloudy', kind: 'partly-cloudy' };
  }
  if (code === 3) return { label: 'Overcast', kind: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Foggy', kind: 'fog' };
  if (code >= 51 && code <= 67) return { label: code >= 61 ? 'Rain' : 'Drizzle', kind: 'rain' };
  if (code >= 71 && code <= 77) return { label: 'Snow', kind: 'snow' };
  if (code >= 80 && code <= 82) return { label: 'Rain Showers', kind: 'rain' };
  if (code === 85 || code === 86) return { label: 'Snow Showers', kind: 'snow' };
  if (code >= 95) return { label: 'Thunderstorm', kind: 'storm' };
  return { label: 'Clear', kind: isDay ? 'sun' : 'moon' };
}

export interface DecodedAqi {
  label: string;
  toneClass: string;
}

export function decodeAqi(usAqi: number): DecodedAqi {
  if (usAqi <= 50) return { label: 'Good', toneClass: 'text-emerald-600 dark:text-emerald-400' };
  if (usAqi <= 100) return { label: 'Moderate', toneClass: 'text-amber-600 dark:text-amber-400' };
  if (usAqi <= 150) return { label: 'Sensitive', toneClass: 'text-orange-600 dark:text-orange-400' };
  return { label: 'Unhealthy', toneClass: 'text-rose-600 dark:text-rose-400' };
}

export function getCachedEnvironment(): EnvironmentData | null {
  try {
    const raw = localStorage.getItem(ENV_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as EnvironmentData;
  } catch {
    return null;
  }
}

export function saveCachedEnvironment(data: EnvironmentData) {
  try {
    localStorage.setItem(ENV_CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

export async function searchCities(query: string): Promise<CitySearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=8&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('City search failed');
  const json = await res.json();
  const results = Array.isArray(json.results) ? json.results : [];
  return results.map((item: Record<string, unknown>) => ({
    id: Number(item.id),
    name: String(item.name || ''),
    country: String(item.country || ''),
    admin1: item.admin1 ? String(item.admin1) : undefined,
    latitude: Number(item.latitude),
    longitude: Number(item.longitude),
    timezone: String(item.timezone || 'UTC'),
  }));
}

async function resolvePlaceName(lat: number, lon: number, fallbackLabel: string): Promise<{ name: string; region: string }> {
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`
    );
    if (res.ok) {
      const data = await res.json();
      const city = data.city || data.locality || data.principalSubdivision;
      const country = data.countryName || '';
      if (city) {
        return { name: String(city), region: String(country || fallbackLabel) };
      }
    }
  } catch {
    // Graceful fallback if reverse geocode fails
  }
  return { name: fallbackLabel, region: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°` };
}

export async function fetchEnvironment(params: {
  latitude: number;
  longitude: number;
  locationName?: string;
  regionLabel?: string;
  source: 'gps' | 'city';
}): Promise<EnvironmentData> {
  const { latitude, longitude, source } = params;

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure` +
    `&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&timezone=auto&forecast_days=2`;

  const aqiUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}` +
    `&current=pm10,pm2_5,us_aqi,european_aqi,ozone,nitrogen_dioxide&timezone=auto`;

  const [forecastRes, aqiRes, resolvedPlace] = await Promise.all([
    fetch(forecastUrl),
    fetch(aqiUrl),
    params.locationName
      ? Promise.resolve({ name: params.locationName, region: params.regionLabel || '' })
      : resolvePlaceName(latitude, longitude, 'Current Location'),
  ]);

  if (!forecastRes.ok) {
    throw new Error('Unable to fetch weather forecast');
  }

  const forecast = await forecastRes.json();
  const aqiJson = aqiRes.ok ? await aqiRes.json() : { current: {} };

  const cur = forecast.current || {};
  const daily = forecast.daily || {};
  const hourlyRaw = forecast.hourly || {};
  const aq = aqiJson.current || {};

  const nowIso = cur.time ? String(cur.time).slice(0, 13) : '';
  const hourlyTimes: string[] = Array.isArray(hourlyRaw.time) ? hourlyRaw.time : [];
  const hourlyTemps: number[] = Array.isArray(hourlyRaw.temperature_2m) ? hourlyRaw.temperature_2m : [];
  const hourlyCodes: number[] = Array.isArray(hourlyRaw.weather_code) ? hourlyRaw.weather_code : [];

  let startIdx = hourlyTimes.findIndex((t) => t.startsWith(nowIso));
  if (startIdx < 0) startIdx = 0;

  const hourly = hourlyTimes.slice(startIdx, startIdx + 12).map((time, idx) => ({
    time,
    tempC: Number(hourlyTemps[startIdx + idx] ?? cur.temperature_2m ?? 0),
    weatherCode: Number(hourlyCodes[startIdx + idx] ?? cur.weather_code ?? 0),
  }));

  const env: EnvironmentData = {
    locationName: resolvedPlace.name,
    regionLabel: resolvedPlace.region || String(forecast.timezone || ''),
    latitude,
    longitude,
    source,
    updatedAt: Date.now(),
    timezone: String(forecast.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone),
    current: {
      tempC: Number(cur.temperature_2m ?? 0),
      feelsLikeC: Number(cur.apparent_temperature ?? cur.temperature_2m ?? 0),
      humidity: Number(cur.relative_humidity_2m ?? 0),
      weatherCode: Number(cur.weather_code ?? 0),
      isDay: Number(cur.is_day ?? 1) === 1,
      windKmh: Number(cur.wind_speed_10m ?? 0),
      windDirection: Number(cur.wind_direction_10m ?? 0),
      pressureHpa: Math.round(Number(cur.surface_pressure ?? 1013)),
      precipitationMm: Number(cur.precipitation ?? 0),
    },
    daily: {
      highC: Number(daily.temperature_2m_max?.[0] ?? cur.temperature_2m ?? 0),
      lowC: Number(daily.temperature_2m_min?.[0] ?? cur.temperature_2m ?? 0),
      sunrise: String(daily.sunrise?.[0] ?? ''),
      sunset: String(daily.sunset?.[0] ?? ''),
      uvMax: Number(daily.uv_index_max?.[0] ?? 0),
    },
    hourly,
    airQuality: {
      usAqi: Math.round(Number(aq.us_aqi ?? 28)),
      euAqi: Math.round(Number(aq.european_aqi ?? 22)),
      pm25: Number(aq.pm2_5 ?? 0),
      pm10: Number(aq.pm10 ?? 0),
      ozone: Number(aq.ozone ?? 0),
      no2: Number(aq.nitrogen_dioxide ?? 0),
    },
  };

  saveCachedEnvironment(env);
  return env;
}

export async function fetchQuickCityWeather(lat: number, lon: number): Promise<{
  tempC: number;
  weatherCode: number;
  isDay: boolean;
}> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,is_day&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('City weather failed');
  const json = await res.json();
  const cur = json.current || {};
  return {
    tempC: Number(cur.temperature_2m ?? 0),
    weatherCode: Number(cur.weather_code ?? 0),
    isDay: Number(cur.is_day ?? 1) === 1,
  };
}
