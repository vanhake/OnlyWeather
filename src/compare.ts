import { cached } from './cache';
import { FORECAST_CACHE_MS, OPEN_METEO_FORECAST } from './config';
import { fetchJson } from './http';

/**
 * Modellvergleich: Wie weit liegen unabhängige Vorhersagemodelle auseinander? Liegen sie nah
 * beieinander, ist die Vorhersage sicher; streuen sie stark, ist sie unsicher.
 *
 * Verglichen werden Modelle verschiedener Wetterdienste. KNMI, DMI und MET Norway fehlen bewusst:
 * Sie füllen außerhalb ihres Gebiets mit ECMWF auf und würden die Streuung künstlich verkleinern.
 */
export const COMPARE_MODELS = [
  'dwd_icon_seamless',
  'ecmwf_ifs',
  'meteofrance_seamless',
  'ukmo_seamless',
  'ncep_gfs_seamless',
] as const;

/** Ab dieser Tagesmenge zählt ein Modell als „rechnet mit Regen“ (mm) */
export const RAIN_DAY_MM = 1;
/** Spanne der Tageswerte in °C: darunter „sicher“, bis einschließlich RANGE_UNSURE „eher sicher“ */
export const RANGE_SURE = 2;
export const RANGE_UNSURE = 4;

export type Confidence = 'sicher' | 'eher sicher' | 'unsicher';

/** Spanne der Temperatur aller Modelle in einer Stunde */
export interface HourSpread {
  min: number;
  max: number;
}

export interface DayAgreement {
  date: string;
  /** Größte Spanne von Höchst- und Tiefstwert zwischen den Modellen in °C */
  range: number;
  /** Modelle mit Werten für diesen Tag */
  models: number;
  /** davon mit mindestens RAIN_DAY_MM Regen */
  rainy: number;
  confidence: Confidence;
}

export interface Comparison {
  /** Ortszeit "2026-12-17T13:00" → Spanne; nur Stunden mit mindestens zwei Modellen */
  hours: Map<string, HourSpread>;
  /** Datum "2026-12-17" → Einstufung; nur Tage mit mindestens zwei Modellen */
  days: Map<string, DayAgreement>;
}

export function compareUrl(lat: number, lon: number): string {
  const params = new URLSearchParams({
    latitude: lat.toFixed(2),
    longitude: lon.toFixed(2),
    models: COMPARE_MODELS.join(','),
    timezone: 'auto',
    forecast_days: '7',
    hourly: 'temperature_2m',
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
  });
  return `${OPEN_METEO_FORECAST}?${params}`;
}

type Series = (number | null)[];
interface CompareResponse {
  hourly?: { time: string[] } & Record<string, Series | string[]>;
  daily?: { time: string[] } & Record<string, Series | string[]>;
}

const stepUp: Record<Confidence, Confidence> = { sicher: 'eher sicher', 'eher sicher': 'unsicher', unsicher: 'unsicher' };

/**
 * Einstufung eines Tages. Grundlage ist die Temperaturspanne; sind sich die Modelle beim Regen
 * uneins (weniger als drei Viertel einer Meinung), wird die Einstufung um eine Stufe vorsichtiger.
 */
export function classify(range: number, models: number, rainy: number): Confidence {
  let c: Confidence = range < RANGE_SURE ? 'sicher' : range <= RANGE_UNSURE ? 'eher sicher' : 'unsicher';
  const agree = Math.max(rainy, models - rainy) / models;
  if (agree < 0.75) c = stepUp[c];
  return c;
}

/** Werte aller Modelle für eine Größe; Modelle ohne diese Größe in der Antwort fehlen. */
function perModel(block: Record<string, Series | string[]>, variable: string): Series[] {
  return COMPARE_MODELS.map((m) => block[`${variable}_${m}`] as Series | undefined).filter((s): s is Series => !!s);
}

const values = (series: Series[], i: number) => series.map((s) => s[i]).filter((v): v is number => v != null);
const spread = (v: number[]) => Math.max(...v) - Math.min(...v);

export function parseComparison(r: CompareResponse): Comparison {
  const hours = new Map<string, HourSpread>();
  if (r.hourly) {
    const temps = perModel(r.hourly, 'temperature_2m');
    r.hourly.time.forEach((t, i) => {
      const v = values(temps, i);
      if (v.length >= 2) hours.set(t, { min: Math.min(...v), max: Math.max(...v) });
    });
  }
  const days = new Map<string, DayAgreement>();
  if (r.daily) {
    const daily = r.daily;
    daily.time.forEach((date, i) => {
      // Je Modell: Höchst- und Tiefstwert müssen da sein, sonst zählt das Modell an diesem Tag nicht
      const per = COMPARE_MODELS.map((m) => ({
        hi: (daily[`temperature_2m_max_${m}`] as Series | undefined)?.[i],
        lo: (daily[`temperature_2m_min_${m}`] as Series | undefined)?.[i],
        rain: (daily[`precipitation_sum_${m}`] as Series | undefined)?.[i],
      })).filter((x): x is { hi: number; lo: number; rain: number | null | undefined } => x.hi != null && x.lo != null);
      if (per.length < 2) return;
      const range = Math.max(spread(per.map((x) => x.hi)), spread(per.map((x) => x.lo)));
      const rainy = per.filter((x) => (x.rain ?? 0) >= RAIN_DAY_MM).length;
      days.set(date, { date, range, models: per.length, rainy, confidence: classify(range, per.length, rainy) });
    });
  }
  return { hours, days };
}

export async function loadComparison(lat: number, lon: number): Promise<Comparison> {
  const url = compareUrl(lat, lon);
  const raw = await cached(url, FORECAST_CACHE_MS, () => fetchJson<CompareResponse>(url));
  return parseComparison(raw);
}

const fmt1 = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });

/** Erklärung zur Einstufung, z. B. „Modelle liegen bis 1,5° auseinander · 3 von 5 Modellen rechnen mit Regen“ */
export function describeDay(d: DayAgreement): string {
  const rain =
    d.rainy === 0
      ? `keines von ${d.models} Modellen rechnet mit Regen`
      : d.rainy === d.models
        ? `alle ${d.models} Modelle rechnen mit Regen`
        : `${d.rainy} von ${d.models} Modellen rechnen mit Regen`;
  return `Modelle liegen bis ${fmt1(d.range)}° auseinander · ${rain}`;
}
