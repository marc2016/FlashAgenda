import { useEffect, useState } from 'react';
import { describeWeatherCode, fetchCurrentWeather, type CurrentWeather } from '../utils/weather';

interface MeetingWeatherProps {
  lat?: number;
  lng?: number;
}

/**
 * Weather tile for the welcome step: current weather at the meeting place.
 * Without coordinates or when the weather service cannot be reached, it shows nothing.
 */
export default function MeetingWeather({ lat, lng }: MeetingWeatherProps) {
  const hasCoords = typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng);
  const [weather, setWeather] = useState<CurrentWeather | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>(hasCoords ? 'loading' : 'unavailable');

  useEffect(() => {
    if (!hasCoords) {
      setState('unavailable');
      return;
    }
    const controller = new AbortController();
    setState('loading');
    fetchCurrentWeather(lat as number, lng as number, controller.signal)
      .then((w) => {
        if (controller.signal.aborted) return;
        setWeather(w);
        setState(w ? 'ready' : 'unavailable');
      })
      .catch(() => {
        if (!controller.signal.aborted) setState('unavailable');
      });
    return () => controller.abort();
  }, [hasCoords, lat, lng]);

  if (state === 'unavailable') return null;

  if (state === 'loading' || !weather) {
    return (
      <div className="comic-panel-dark px-3 sm:px-4 py-3 flex align-items-center gap-3 min-w-0" data-testid="welcome-weather-loading">
        <i className="pi pi-spin pi-spinner text-yellow-500 text-2xl flex-shrink-0" aria-hidden="true" />
        <div className="flex flex-column min-w-0">
          <span className="text-gray-300 text-base font-bold">Wetter wird geladen…</span>
          <span className="text-xs text-gray-300 font-bold uppercase">Wetter vor Ort</span>
        </div>
      </div>
    );
  }

  const { label, icon } = describeWeatherCode(weather.weatherCode, weather.isDay);
  const details = [
    weather.apparentTemperature !== null ? `gefühlt ${Math.round(weather.apparentTemperature)}°` : '',
    weather.windSpeed !== null ? `Wind ${Math.round(weather.windSpeed)} km/h` : '',
  ].filter(Boolean).join(' · ');

  return (
    <div className="comic-panel-dark px-3 sm:px-4 py-3 flex align-items-center gap-3 min-w-0" data-testid="welcome-weather">
      <i className={`mdi ${icon} text-yellow-500 flex-shrink-0`} style={{ fontSize: '2.25rem', lineHeight: 1 }} aria-hidden="true" />
      <div className="flex flex-column min-w-0">
        <span className="text-xl sm:text-2xl font-bold line-height-2 text-yellow-400">
          {Math.round(weather.temperature)}°C <span className="text-white text-base sm:text-lg">{label}</span>
        </span>
        {details && <span className="text-xs sm:text-sm text-gray-200 font-bold">{details}</span>}
        <span className="text-xs text-gray-300 font-bold uppercase">Wetter vor Ort</span>
      </div>
    </div>
  );
}
