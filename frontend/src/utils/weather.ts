// Current weather at the meeting place for the welcome step of the presentation.
// Source: Open-Meteo (no key, no account). Only the rounded coordinates of the agenda's
// location are sent, never names or other agenda data.

export interface CurrentWeather {
  temperature: number;
  apparentTemperature: number | null;
  weatherCode: number;
  windSpeed: number | null;
  isDay: boolean;
}

export interface WeatherDescription {
  label: string;
  /** Material Design Icons class (mdi-*) */
  icon: string;
}

/** WMO weather interpretation codes, as used by Open-Meteo. */
export function describeWeatherCode(code: number, isDay = true): WeatherDescription {
  if (code === 0) return { label: 'Klar', icon: isDay ? 'mdi-weather-sunny' : 'mdi-weather-night' };
  if (code === 1) return { label: 'Überwiegend klar', icon: isDay ? 'mdi-weather-partly-cloudy' : 'mdi-weather-night-partly-cloudy' };
  if (code === 2) return { label: 'Teilweise bewölkt', icon: isDay ? 'mdi-weather-partly-cloudy' : 'mdi-weather-night-partly-cloudy' };
  if (code === 3) return { label: 'Bedeckt', icon: 'mdi-weather-cloudy' };
  if (code === 45 || code === 48) return { label: 'Nebel', icon: 'mdi-weather-fog' };
  if (code >= 51 && code <= 57) return { label: 'Nieselregen', icon: 'mdi-weather-rainy' };
  if (code >= 61 && code <= 65) return { label: code === 65 ? 'Starker Regen' : 'Regen', icon: code === 65 ? 'mdi-weather-pouring' : 'mdi-weather-rainy' };
  if (code === 66 || code === 67) return { label: 'Gefrierender Regen', icon: 'mdi-weather-snowy-rainy' };
  if (code >= 71 && code <= 77) return { label: 'Schnee', icon: 'mdi-weather-snowy' };
  if (code >= 80 && code <= 82) return { label: 'Regenschauer', icon: 'mdi-weather-pouring' };
  if (code === 85 || code === 86) return { label: 'Schneeschauer', icon: 'mdi-weather-snowy-heavy' };
  if (code >= 95) return { label: 'Gewitter', icon: 'mdi-weather-lightning-rainy' };
  return { label: 'Wetter', icon: 'mdi-weather-cloudy' };
}

/** About 1 km precision: enough for the weather, less revealing than the exact address. */
export function roundCoordinate(value: number): number {
  return Math.round(value * 100) / 100;
}

export function weatherUrl(lat: number, lng: number): string {
  const params = new URLSearchParams({
    latitude: String(roundCoordinate(lat)),
    longitude: String(roundCoordinate(lng)),
    current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day',
    wind_speed_unit: 'kmh',
    timezone: 'auto',
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

/** Reads Open-Meteo's answer; null if it does not contain usable current weather. */
export function parseWeather(data: any): CurrentWeather | null {
  const c = data?.current;
  if (!c || typeof c.temperature_2m !== 'number' || typeof c.weather_code !== 'number') return null;
  return {
    temperature: c.temperature_2m,
    apparentTemperature: typeof c.apparent_temperature === 'number' ? c.apparent_temperature : null,
    weatherCode: c.weather_code,
    windSpeed: typeof c.wind_speed_10m === 'number' ? c.wind_speed_10m : null,
    isDay: c.is_day !== 0,
  };
}

export async function fetchCurrentWeather(lat: number, lng: number, signal?: AbortSignal): Promise<CurrentWeather | null> {
  const res = await fetch(weatherUrl(lat, lng), { signal });
  if (!res.ok) return null;
  return parseWeather(await res.json());
}
