import { describe, expect, it } from 'vitest';
import { ALERT_CATEGORIES, placesPayload } from '../src/alerts';

describe('Unwetter-Benachrichtigungen', () => {
  it('kennt die fünf Arten in fester Reihenfolge', () => {
    expect(ALERT_CATEGORIES.map((c) => c.id)).toEqual(['storm', 'hail', 'fog', 'frost', 'heat']);
    expect(ALERT_CATEGORIES.map((c) => c.label)).toEqual([
      'Unwetter und Gewitter',
      'Hagel',
      'Nebel',
      'Frost',
      'Extreme Hitze',
    ]);
  });

  it('reicht nur Name und Koordinaten weiter und fasst gleiche Orte zusammen', () => {
    const payload = placesPayload([
      { name: 'Mein Standort', lat: 50.9401, lon: 6.9601, gps: true, detail: '50.94°, 6.96°' },
      { name: 'Köln', lat: 50.94, lon: 6.96 },
      { name: 'Berlin', lat: 52.52, lon: 13.405, detail: 'Deutschland' },
    ]);
    expect(payload).toEqual([
      { name: 'Mein Standort', lat: 50.9401, lon: 6.9601 },
      { name: 'Berlin', lat: 52.52, lon: 13.405 },
    ]);
  });

  it('liefert für eine leere Liste nichts', () => {
    expect(placesPayload([])).toEqual([]);
  });
});
