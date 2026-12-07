import React from 'react';
import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
} from 'lucide-react';
import { DecodedWeather } from '../services/weather';

interface Props {
  kind: DecodedWeather['kind'];
  className?: string;
}

export const WeatherIcon: React.FC<Props> = ({ kind, className = 'w-6 h-6' }) => {
  switch (kind) {
    case 'sun':
      return <Sun className={`${className} text-amber-500 dark:text-amber-300`} />;
    case 'moon':
      return <Moon className={`${className} text-indigo-500 dark:text-sky-300`} />;
    case 'partly-cloudy':
      return <CloudSun className={`${className} text-amber-500 dark:text-amber-200`} />;
    case 'cloud':
      return <Cloud className={`${className} text-slate-500 dark:text-slate-300`} />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-500 dark:text-slate-300`} />;
    case 'rain':
      return <CloudRain className={`${className} text-sky-600 dark:text-sky-300`} />;
    case 'snow':
      return <CloudSnow className={`${className} text-cyan-600 dark:text-cyan-200`} />;
    case 'storm':
      return <CloudLightning className={`${className} text-violet-600 dark:text-violet-300`} />;
  }
};
