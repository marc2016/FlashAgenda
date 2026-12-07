import { describe, it, expect, vi, afterEach } from 'vitest';
import { describeWeatherCode, fetchCurrentWeather, parseWeather, roundCoordinate, weatherUrl } from '../../src/utils/weather';

describe('weather', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('describes WMO codes in German, with night icons for clear skies', () => {
    expect(describeWeatherCode(0)).toEqual({ label: 'Klar', icon: 'mdi-weather-sunny' });
    expect(describeWeatherCode(0, false).icon).toBe('mdi-weather-night');
    expect(describeWeatherCode(2).label).toBe('Teilweise bewölkt');
    expect(describeWeatherCode(3).label).toBe('Bedeckt');
    expect(describeWeatherCode(45).label).toBe('Nebel');
    expect(describeWeatherCode(53).label).toBe('Nieselregen');
    expect(describeWeatherCode(61).label).toBe('Regen');
    expect(describeWeatherCode(65).label).toBe('Starker Regen');
    expect(describeWeatherCode(66).label).toBe('Gefrierender Regen');
    expect(describeWeatherCode(73).label).toBe('Schnee');
    expect(describeWeatherCode(81).label).toBe('Regenschauer');
    expect(describeWeatherCode(86).label).toBe('Schneeschauer');
    expect(describeWeatherCode(95).label).toBe('Gewitter');
    expect(describeWeatherCode(42).label).toBe('Wetter');
  });

  it('rounds coordinates to two decimals and sends nothing else about the place', () => {
    expect(roundCoordinate(50.938412)).toBe(50.94);
    expect(roundCoordinate(-6.955)).toBe(-6.95);
    const url = new URL(weatherUrl(50.938412, 6.959912));
    expect(url.origin).toBe('https://api.open-meteo.com');
    expect(url.searchParams.get('latitude')).toBe('50.94');
    expect(url.searchParams.get('longitude')).toBe('6.96');
    expect(url.searchParams.get('current')).toContain('weather_code');
  });

  it('parses the current weather and rejects incomplete answers', () => {
    expect(parseWeather({ current: { temperature_2m: 3.2, apparent_temperature: 0.1, weather_code: 71, wind_speed_10m: 20, is_day: 0 } }))
      .toEqual({ temperature: 3.2, apparentTemperature: 0.1, weatherCode: 71, windSpeed: 20, isDay: false });
    expect(parseWeather({ current: { temperature_2m: 3, weather_code: 1 } }))
      .toEqual({ temperature: 3, apparentTemperature: null, weatherCode: 1, windSpeed: null, isDay: true });
    expect(parseWeather({})).toBeNull();
    expect(parseWeather(null)).toBeNull();
    expect(parseWeather({ current: { temperature_2m: 'warm', weather_code: 1 } })).toBeNull();
  });

  it('fetches the weather and returns null on server errors', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ current: { temperature_2m: 10, weather_code: 0 } }) })
      .mockResolvedValueOnce({ ok: false, json: async () => ({}) });
    vi.stubGlobal('fetch', fetchMock);
    expect((await fetchCurrentWeather(50, 7))?.temperature).toBe(10);
    expect(await fetchCurrentWeather(50, 7)).toBeNull();
    expect(fetchMock.mock.calls[0][0]).toContain('latitude=50');
  });
});
