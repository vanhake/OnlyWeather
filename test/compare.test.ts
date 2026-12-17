import { describe, expect, it } from 'vitest';
import { classify, COMPARE_MODELS, compareUrl, describeDay, parseComparison } from '../src/compare';

/** Antwort im Open-Meteo-Format für mehrere Modelle (Felder mit Modell-Suffix). */
function response(perModel: Record<string, { temp: (number | null)[]; hi: (number | null)[]; lo: (number | null)[]; rain: (number | null)[] }>) {
  const hourly: Record<string, unknown> = { time: ['2026-12-17T00:00', '2026-12-17T01:00', '2026-12-17T02:00'] };
  const daily: Record<string, unknown> = { time: ['2026-12-17', '2026-12-18'] };
  for (const [m, v] of Object.entries(perModel)) {
    hourly[`temperature_2m_${m}`] = v.temp;
    daily[`temperature_2m_max_${m}`] = v.hi;
    daily[`temperature_2m_min_${m}`] = v.lo;
    daily[`precipitation_sum_${m}`] = v.rain;
  }
  return { hourly, daily } as Parameters<typeof parseComparison>[0];
}

describe('Modellvergleich', () => {
  it('fragt die fünf unabhängigen Modelle in einer Abfrage ab', () => {
    const url = new URL(compareUrl(52.521, 13.409));
    expect(url.searchParams.get('models')).toBe(COMPARE_MODELS.join(','));
    expect(url.searchParams.get('latitude')).toBe('52.52');
    expect(url.searchParams.get('daily')).toContain('precipitation_sum');
  });

  it('stuft nach der Temperaturspanne ein', () => {
    expect(classify(1.9, 5, 0)).toBe('sicher');
    expect(classify(2, 5, 0)).toBe('eher sicher');
    expect(classify(4, 5, 5)).toBe('eher sicher');
    expect(classify(4.1, 5, 0)).toBe('unsicher');
  });

  it('wird vorsichtiger, wenn sich die Modelle beim Regen uneins sind', () => {
    expect(classify(1, 5, 4)).toBe('sicher'); // 4 von 5 einig
    expect(classify(1, 5, 3)).toBe('eher sicher'); // 3 zu 2
    expect(classify(3, 4, 2)).toBe('unsicher');
    expect(classify(6, 5, 2)).toBe('unsicher');
  });

  it('liest Spannen je Stunde und Einstufung je Tag aus den Modell-Feldern', () => {
    const c = parseComparison(
      response({
        dwd_icon_seamless: { temp: [1, 2, 3], hi: [5, 8], lo: [0, 1], rain: [0, 2] },
        ecmwf_ifs: { temp: [2, 2.5, null], hi: [6, 12], lo: [0.5, 2], rain: [0, 0] },
        ncep_gfs_seamless: { temp: [0, 3, null], hi: [5.5, 9], lo: [1, 1], rain: [0.2, 5] },
      }),
    );
    expect(c.hours.get('2026-12-17T00:00')).toEqual({ min: 0, max: 2 });
    // Um 02:00 liefert nur ein Modell: kein Vergleich möglich
    expect(c.hours.has('2026-12-17T02:00')).toBe(false);

    const today = c.days.get('2026-12-17')!;
    expect(today).toMatchObject({ range: 1, models: 3, rainy: 0, confidence: 'sicher' });
    const tomorrow = c.days.get('2026-12-18')!;
    expect(tomorrow).toMatchObject({ range: 4, models: 3, rainy: 2 });
    // Spanne 4° = eher sicher, Regen 2 zu 1 uneins → unsicher
    expect(tomorrow.confidence).toBe('unsicher');
    expect(describeDay(tomorrow)).toBe('Modelle liegen bis 4° auseinander · 2 von 3 Modellen rechnen mit Regen');
  });

  it('lässt Modelle weg, die früher enden oder fehlen, und bewertet Tage mit nur einem Modell nicht', () => {
    const c = parseComparison(
      response({
        dwd_icon_seamless: { temp: [1, 1, 1], hi: [5, 5], lo: [0, 0], rain: [0, 0] },
        meteofrance_seamless: { temp: [1, 1, 1], hi: [5.5, null], lo: [0, null], rain: [0, null] },
      }),
    );
    expect(c.days.get('2026-12-17')).toMatchObject({ models: 2, confidence: 'sicher' });
    expect(c.days.has('2026-12-18')).toBe(false);
    expect(describeDay(c.days.get('2026-12-17')!)).toContain('keines von 2 Modellen');
  });

  it('kommt mit einer leeren Antwort zurecht', () => {
    const c = parseComparison({});
    expect(c.hours.size).toBe(0);
    expect(c.days.size).toBe(0);
  });
});
