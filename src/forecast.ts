import { cached } from './cache';
import { FORECAST_CACHE_MS, OPEN_METEO_FORECAST } from './config';
import { fetchJson } from './http';
import { DEFAULT_MODEL } from './model-settings';
import { DEFAULT_SOLAR, toOpenMeteoAzimuth, type SolarSettings } from './solar-settings';

export interface Hour {
  time: string;
  temperature: number;
  /** null, wenn das gewählte Modell den Wert nicht liefert (gilt ebenso für die anderen „| null“) */
  apparentTemperature: number | null;
  precipitationProbability: number | null;
  precipitation: number;
  weatherCode: number;
  isDay: boolean;
  /** Einstrahlung auf die Modulebene (W/m², Mittel der vorangegangenen Stunde) */
  gti: number;
  cloudCover: number | null;
}

export interface SolarDay {
  date: string;
  sunrise: string;
  sunset: string;
  /** Tageslänge in Sekunden */
  daylight: number;
  /** Sonnenscheindauer in Sekunden */
  sunshine: number | null;
  uvMax: number | null;
  /** Summe der Einstrahlung auf die Modulebene in kWh/m² */
  panelKwhM2: number;
}

export interface Forecast {
  current: {
    time: string;
    temperature: number;
    apparentTemperature: number | null;
    weatherCode: number;
    isDay: boolean;
    precipitation: number;
    windSpeed: number;
    windGusts: number | null;
    windDirection: number;
  };
  /** Heute ab 00:00 Uhr bis 24 h nach der aktuellen Stunde */
  hourly: Hour[];
  /** Heute ab 00:00 Uhr bis 48 h nach der aktuellen Stunde, für die Detail-Tabs */
  hourlyDetail: Hour[];
  /** Index der aktuellen Stunde in hourly und hourlyDetail (davor liegt Vergangenes) */
  nowIndex: number;
  /** Tageswerte, jeweils für den ganzen Tag */
  daily: {
    date: string;
    weatherCode: number;
    tempMax: number;
    tempMin: number;
    precipitationSum: number;
    precipitationProbability: number | null;
    windSpeedMax: number;
    windGustsMax: number | null;
    windDirection: number;
  }[];
  solar: SolarDay[];
}

/**
 * Antwort von Open-Meteo. Liefert das gewählte Modell eine Größe nicht oder endet seine Vorhersage
 * früher, stehen an diesen Stellen null-Werte.
 */
interface OpenMeteoResponse {
  current: {
    time: string;
    temperature_2m: number | null;
    apparent_temperature: number | null;
    weather_code: number | null;
    is_day: number | null;
    precipitation: number | null;
    wind_speed_10m: number | null;
    wind_gusts_10m: number | null;
    wind_direction_10m: number | null;
  };
  hourly: {
    time: string[];
    temperature_2m: (number | null)[];
    apparent_temperature: (number | null)[];
    precipitation_probability: (number | null)[];
    precipitation: (number | null)[];
    weather_code: (number | null)[];
    is_day: (number | null)[];
    global_tilted_irradiance: (number | null)[];
    cloud_cover: (number | null)[];
  };
  daily: {
    time: string[];
    weather_code: (number | null)[];
    temperature_2m_max: (number | null)[];
    temperature_2m_min: (number | null)[];
    precipitation_sum: (number | null)[];
    precipitation_probability_max: (number | null)[];
    wind_speed_10m_max: (number | null)[];
    wind_gusts_10m_max: (number | null)[];
    wind_direction_10m_dominant: (number | null)[];
    sunrise: string[];
    sunset: string[];
    daylight_duration: (number | null)[];
    sunshine_duration: (number | null)[];
    uv_index_max: (number | null)[];
  };
}

export function forecastUrl(
  lat: number,
  lon: number,
  solar: SolarSettings = DEFAULT_SOLAR,
  model: string = DEFAULT_MODEL,
): string {
  const params = new URLSearchParams({
    // Zwei Nachkommastellen (~1 km) genügen für die Vorhersage und verraten Open-Meteo
    // nicht den genauen Standort.
    latitude: lat.toFixed(2),
    longitude: lon.toFixed(2),
    // Neigung und Ausrichtung der Module für global_tilted_irradiance
    tilt: String(solar.tilt),
    azimuth: String(toOpenMeteoAzimuth(solar.bearing)),
    models: model,
    timezone: 'auto',
    forecast_days: '7',
    wind_speed_unit: 'kmh',
    current: [
      'temperature_2m',
      'apparent_temperature',
      'weather_code',
      'is_day',
      'precipitation',
      'wind_speed_10m',
      'wind_gusts_10m',
      'wind_direction_10m',
    ].join(','),
    hourly: [
      'temperature_2m',
      'apparent_temperature',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'is_day',
      'global_tilted_irradiance',
      'cloud_cover',
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_sum',
      'precipitation_probability_max',
      'wind_speed_10m_max',
      'wind_gusts_10m_max',
      'wind_direction_10m_dominant',
      'sunrise',
      'sunset',
      'daylight_duration',
      'sunshine_duration',
      'uv_index_max',
    ].join(','),
  });
  return `${OPEN_METEO_FORECAST}?${params}`;
}

/**
 * Wettersymbol für einen ganzen Tag.
 *
 * Open-Meteo liefert als Tages-weather_code den „schwersten“ Code des Tages: Eine einzige bedeckte
 * Stunde macht den ganzen Tag zu „Bedeckt“, eine Stunde Frühnebel zu „Nebel“ – auch bei 8 h Sonne.
 * Niederschlag und Gewitter (Code ≥ 51) bleiben deshalb erhalten; für trockene Tage richtet sich das
 * Symbol nach dem Anteil der Sonnenstunden an der Tageslänge, damit es zur angezeigten Sonnenscheindauer
 * passt. Nebel nur, wenn er den überwiegenden Teil der hellen Stunden anhält.
 */
export function dailyWeatherCode(
  apiCode: number,
  sunshine: number | null,
  daylight: number | null,
  dayCodes: number[],
): number {
  if (apiCode >= 51 || sunshine == null || daylight == null || !(daylight > 0)) return apiCode;
  const ratio = sunshine / daylight;
  if (ratio >= 0.75) return 0;
  if (ratio >= 0.5) return 1;
  if (ratio >= 0.25) return 2;
  const fog = dayCodes.filter((c) => c === 45 || c === 48).length;
  if (dayCodes.length > 0 && fog > dayCodes.length / 2) return dayCodes.includes(48) ? 48 : 45;
  return 3;
}

/** Meldung, wenn das gewählte Modell für den Ort gar keine aktuellen Werte liefert. */
export const NO_MODEL_DATA = 'Das gewählte Vorhersagemodell liefert für diesen Ort keine Daten.';

export function parseForecast(r: OpenMeteoResponse): Forecast {
  const c = r.current;
  if (c.temperature_2m == null || c.weather_code == null) throw new Error(NO_MODEL_DATA);
  // Open-Meteo liefert Ortszeit ohne Offset; die aktuelle Stunde ist der Präfix von current.time.
  const currentHour = c.time.slice(0, 13);
  const h = r.hourly;
  // Endet die Vorhersage des Modells früher, folgen nur noch null-Werte: dort abschneiden.
  let hourCount = h.time.findIndex((_, i) => h.temperature_2m[i] == null || h.weather_code[i] == null);
  if (hourCount < 0) hourCount = h.time.length;
  let now = h.time.findIndex((t) => t.slice(0, 13) === currentHour);
  if (now < 0 || now >= hourCount) now = 0;
  // Ab Mitternacht des aktuellen Tages, damit auch der bisherige Tagesverlauf sichtbar bleibt.
  const today = c.time.slice(0, 10);
  let start = h.time.findIndex((t) => t.slice(0, 10) === today);
  if (start < 0 || start > now) start = now;
  const toHour = (i: number): Hour => ({
    time: h.time[i],
    temperature: h.temperature_2m[i]!,
    apparentTemperature: h.apparent_temperature[i] ?? null,
    precipitationProbability: h.precipitation_probability[i] ?? null,
    precipitation: h.precipitation[i] ?? 0,
    weatherCode: h.weather_code[i]!,
    isDay: h.is_day[i] === 1,
    // Vereinzelt liefert die API leicht negative Werte; physikalisch ist das 0.
    gti: Math.max(0, h.global_tilted_irradiance[i] ?? 0),
    cloudCover: h.cloud_cover[i] ?? null,
  });
  const range = (from: number, to: number) =>
    Array.from({ length: Math.max(0, Math.min(to, hourCount) - from) }, (_, k) => toHour(from + k));
  const hourlyDetail = range(start, now + 48);
  const d = r.daily;
  // Nur Tage, für die das Modell noch rechnet
  const days = d.time
    .map((_, i) => i)
    .filter((i) => d.temperature_2m_max[i] != null && d.temperature_2m_min[i] != null && d.weather_code[i] != null);
  // Tagessumme der Modul-Einstrahlung aus den Stundenwerten (W/m² × 1 h → Wh/m²)
  const panelWh = new Map<string, number>();
  h.time.forEach((t, i) => {
    const day = t.slice(0, 10);
    panelWh.set(day, (panelWh.get(day) ?? 0) + Math.max(0, h.global_tilted_irradiance[i] ?? 0));
  });
  return {
    current: {
      time: c.time,
      temperature: c.temperature_2m,
      apparentTemperature: c.apparent_temperature ?? null,
      weatherCode: c.weather_code,
      isDay: c.is_day === 1,
      precipitation: c.precipitation ?? 0,
      windSpeed: c.wind_speed_10m ?? 0,
      windGusts: c.wind_gusts_10m ?? null,
      windDirection: c.wind_direction_10m ?? 0,
    },
    hourly: range(start, now + 24),
    hourlyDetail,
    nowIndex: now - start,
    daily: days.map((i) => {
      const date = d.time[i];
      return {
        date,
        weatherCode: dailyWeatherCode(
          d.weather_code[i]!,
          d.sunshine_duration[i] ?? null,
          d.daylight_duration[i] ?? null,
          h.weather_code.filter(
            (code, k): code is number => code != null && h.time[k].slice(0, 10) === date && h.is_day[k] === 1,
          ),
        ),
        tempMax: d.temperature_2m_max[i]!,
        tempMin: d.temperature_2m_min[i]!,
        precipitationSum: d.precipitation_sum[i] ?? 0,
        precipitationProbability: d.precipitation_probability_max[i] ?? null,
        windSpeedMax: d.wind_speed_10m_max[i] ?? 0,
        windGustsMax: d.wind_gusts_10m_max[i] ?? null,
        windDirection: d.wind_direction_10m_dominant[i] ?? 0,
      };
    }),
    solar: days.map((i) => {
      const date = d.time[i];
      return {
        date,
        sunrise: d.sunrise[i],
        sunset: d.sunset[i],
        daylight: d.daylight_duration[i] ?? 0,
        sunshine: d.sunshine_duration[i] ?? null,
        uvMax: d.uv_index_max[i] ?? null,
        panelKwhM2: (panelWh.get(date) ?? 0) / 1000,
      };
    }),
  };
}

export async function loadForecast(
  lat: number,
  lon: number,
  solar?: SolarSettings,
  model?: string,
): Promise<Forecast> {
  const url = forecastUrl(lat, lon, solar, model);
  const raw = await cached(url, FORECAST_CACHE_MS, () => fetchJson<OpenMeteoResponse>(url));
  return parseForecast(raw);
}
