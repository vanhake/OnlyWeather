import { DEFAULT_PLACE, OPEN_METEO_GEOCODING } from './config';
import { fetchJson } from './http';

export interface Place {
  name: string;
  detail?: string;
  lat: number;
  lon: number;
}

export const defaultPlace: Place = { ...DEFAULT_PLACE, detail: 'Standard' };

interface GeocodingResponse {
  results?: {
    name: string;
    latitude: number;
    longitude: number;
    admin1?: string;
    country_code?: string;
    country?: string;
    postcodes?: string[];
  }[];
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const params = new URLSearchParams({ name: query, count: '8', language: 'de', format: 'json' });
  const data = await fetchJson<GeocodingResponse>(`${OPEN_METEO_GEOCODING}?${params}`, signal);
  const results = data.results ?? [];
  // Orte in Deutschland zuerst – das Radar deckt nur Deutschland ab.
  results.sort((a, b) => Number(b.country_code === 'DE') - Number(a.country_code === 'DE'));
  return results.map((r) => ({
    name: r.name,
    detail: [r.admin1, r.country_code === 'DE' ? undefined : r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lon: r.longitude,
  }));
}
