/**
 * Wählbare Vorhersagemodelle. Die Werte sind die `models`-Kennungen der Open-Meteo-Forecast-API
 * (Liste: https://open-meteo.com/en/docs, Abschnitt „Weather models“). Alle Einträge sind
 * „seamless“-Modelle oder decken die ganze Welt ab, liefern also für jeden Ort Werte; die regionalen
 * Modelle werden außerhalb ihres Gebiets mit ECMWF ergänzt.
 */
export interface ForecastModel {
  id: string;
  /** Name in der Auswahl */
  label: string;
  /** Kurze Erklärung unter der Auswahl */
  note: string;
}

export const DEFAULT_MODEL = 'best_match';

export const FORECAST_MODELS: readonly ForecastModel[] = [
  {
    id: DEFAULT_MODEL,
    label: 'Automatisch',
    note: 'Open-Meteo wählt je Ort das passende Modell, in Deutschland DWD ICON.',
  },
  { id: 'dwd_icon_seamless', label: 'DWD ICON', note: 'Deutscher Wetterdienst, für Deutschland bis 2 km genau.' },
  {
    id: 'ecmwf_ifs',
    label: 'ECMWF IFS',
    note: 'Europäisches Zentrum für mittelfristige Wettervorhersage, weltweit 9 km.',
  },
  { id: 'meteofrance_seamless', label: 'Météo-France', note: 'Französischer Wetterdienst, rechnet nur etwa 4 Tage voraus.' },
  { id: 'ukmo_seamless', label: 'UK Met Office', note: 'Britischer Wetterdienst, weltweit 10 km.' },
  { id: 'knmi_seamless', label: 'KNMI', note: 'Niederländischer Wetterdienst, für West- und Mitteleuropa, sonst ECMWF.' },
  { id: 'dmi_seamless', label: 'DMI', note: 'Dänischer Wetterdienst, für Nord- und Mitteleuropa, sonst ECMWF.' },
  { id: 'metno_seamless', label: 'MET Norway', note: 'Norwegischer Wetterdienst, für Nordeuropa, sonst ECMWF.' },
  { id: 'ncep_gfs_seamless', label: 'NOAA GFS', note: 'US-Wetterdienst, weltweit.' },
];

const KEY = 'onlyweather.model';

export function isModel(id: unknown): id is string {
  return typeof id === 'string' && FORECAST_MODELS.some((m) => m.id === id);
}

export function modelInfo(id: string): ForecastModel {
  return FORECAST_MODELS.find((m) => m.id === id) ?? FORECAST_MODELS[0];
}

/** Gespeichertes Modell; ein unbekannter oder veralteter Wert fällt auf „Automatisch“ zurück. */
export function loadModel(): string {
  try {
    const raw = localStorage.getItem(KEY);
    return isModel(raw) ? raw : DEFAULT_MODEL;
  } catch {
    return DEFAULT_MODEL;
  }
}

export function saveModel(id: string): void {
  try {
    if (id === DEFAULT_MODEL) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, id);
  } catch {
    // ohne Speicher gilt die Auswahl nur für diese Sitzung
  }
}
