import { beforeEach, describe, expect, it } from 'vitest';
import { forecastUrl, NO_MODEL_DATA, parseForecast } from '../src/forecast';
import { DEFAULT_MODEL, FORECAST_MODELS, loadModel, modelInfo, saveModel } from '../src/model-settings';

describe('Modell-Einstellung', () => {
  beforeEach(() => localStorage.clear());

  it('nutzt ohne Auswahl „Automatisch“ (best_match)', () => {
    expect(loadModel()).toBe(DEFAULT_MODEL);
    expect(new URL(forecastUrl(52.52, 13.41)).searchParams.get('models')).toBe('best_match');
  });

  it('speichert die Auswahl und fragt das gewählte Modell ab', () => {
    saveModel('ecmwf_ifs');
    expect(loadModel()).toBe('ecmwf_ifs');
    const url = new URL(forecastUrl(52.52, 13.41, undefined, loadModel()));
    expect(url.searchParams.get('models')).toBe('ecmwf_ifs');
  });

  it('fällt bei unbekannten oder veralteten Werten auf „Automatisch“ zurück', () => {
    localStorage.setItem('onlyweather.model', 'kma_seamless');
    expect(loadModel()).toBe(DEFAULT_MODEL);
    expect(modelInfo('gibt_es_nicht').id).toBe(DEFAULT_MODEL);
  });

  it('hat eindeutige Kennungen, die als URL-Parameter taugen', () => {
    const ids = FORECAST_MODELS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9_]+$/);
    expect(ids[0]).toBe(DEFAULT_MODEL);
  });
});

/** Antwort im Stil von Open-Meteo für `days` Tage; `validDays` davon haben Werte, der Rest ist null. */
function response(days: number, validDays: number, missing: string[] = []) {
  const dates = Array.from({ length: days }, (_, d) => `2026-12-${String(17 + d).padStart(2, '0')}`);
  const hours = dates.flatMap((d) => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, '0')}:00`));
  const hourly = (f: (i: number) => number, name: string) =>
    hours.map((_, i) => (missing.includes(name) || i >= validDays * 24 ? null : f(i)));
  const daily = (v: number, name: string) => dates.map((_, i) => (missing.includes(name) || i >= validDays ? null : v));
  return {
    current: {
      time: '2026-12-17T10:00',
      temperature_2m: 3,
      apparent_temperature: missing.includes('apparent_temperature') ? null : 0,
      weather_code: 3,
      is_day: 1,
      precipitation: 0,
      wind_speed_10m: 10,
      wind_gusts_10m: missing.includes('wind_gusts_10m') ? null : 25,
      wind_direction_10m: 200,
    },
    hourly: {
      time: hours,
      temperature_2m: hourly((i) => i % 10, 'temperature_2m'),
      apparent_temperature: hourly(() => 0, 'apparent_temperature'),
      precipitation_probability: hourly(() => 20, 'precipitation_probability'),
      precipitation: hourly(() => 0, 'precipitation'),
      weather_code: hourly(() => 3, 'weather_code'),
      is_day: hours.map(() => 1),
      global_tilted_irradiance: hourly(() => 100, 'global_tilted_irradiance'),
      cloud_cover: hourly(() => 50, 'cloud_cover'),
    },
    daily: {
      time: dates,
      weather_code: daily(3, 'weather_code'),
      temperature_2m_max: daily(9, 'temperature_2m_max'),
      temperature_2m_min: daily(0, 'temperature_2m_min'),
      precipitation_sum: daily(0, 'precipitation_sum'),
      precipitation_probability_max: daily(20, 'precipitation_probability_max'),
      wind_speed_10m_max: daily(20, 'wind_speed_10m_max'),
      wind_gusts_10m_max: daily(40, 'wind_gusts_10m_max'),
      wind_direction_10m_dominant: daily(200, 'wind_direction_10m_dominant'),
      sunrise: dates.map((d) => `${d}T08:10`),
      sunset: dates.map((d) => `${d}T16:00`),
      daylight_duration: dates.map(() => 28000),
      sunshine_duration: daily(3600, 'sunshine_duration'),
      uv_index_max: daily(1, 'uv_index_max'),
    },
  };
}

describe('Modelle mit Lücken', () => {
  it('zeigt nur die Tage und Stunden, die das Modell noch rechnet', () => {
    const f = parseForecast(response(7, 4));
    expect(f.daily).toHaveLength(4);
    expect(f.solar).toHaveLength(4);
    // ab heute 0 Uhr, 48 h ab 10 Uhr – passt noch in die 4 Tage
    expect(f.hourlyDetail).toHaveLength(10 + 48);
    expect(f.hourlyDetail.every((h) => typeof h.temperature === 'number')).toBe(true);

    const short = parseForecast(response(7, 1));
    expect(short.daily).toHaveLength(1);
    expect(short.hourlyDetail).toHaveLength(24);
    expect(short.hourly.at(-1)?.time).toBe('2026-12-17T23:00');
  });

  it('meldet fehlende Größen als null statt als 0', () => {
    const f = parseForecast(
      response(7, 7, ['apparent_temperature', 'wind_gusts_10m', 'precipitation_probability', 'sunshine_duration', 'cloud_cover']),
    );
    expect(f.current.apparentTemperature).toBeNull();
    expect(f.current.windGusts).toBeNull();
    expect(f.hourly[0]).toMatchObject({ apparentTemperature: null, precipitationProbability: null, cloudCover: null });
    expect(f.solar[0].sunshine).toBeNull();
    // Ohne Sonnenstunden bleibt das Tagessymbol von Open-Meteo stehen
    expect(f.daily[0].weatherCode).toBe(3);
  });

  it('meldet einen Fehler, wenn das Modell für den Ort gar nichts liefert', () => {
    const r = response(7, 0);
    r.current.temperature_2m = null as unknown as number;
    expect(() => parseForecast(r)).toThrow(NO_MODEL_DATA);
  });
});
