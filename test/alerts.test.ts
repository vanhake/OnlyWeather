import { beforeEach, describe, expect, it } from 'vitest';
import { ALERT_CATEGORIES, loadDeselected, placeKey, placesPayload, pruneDeselected, saveDeselected } from '../src/alerts';

const koeln = { name: 'Köln', lat: 50.94, lon: 6.96 };
const berlin = { name: 'Berlin', lat: 52.52, lon: 13.405, detail: 'Deutschland' };
const gps = { name: 'Mein Standort', lat: 48.137, lon: 11.575, gps: true, detail: '48.14°, 11.58°' };

describe('Unwetter-Benachrichtigungen', () => {
  beforeEach(() => localStorage.clear());

  it('kennt die sechs Arten in fester Reihenfolge', () => {
    expect(ALERT_CATEGORIES.map((c) => c.id)).toEqual(['storm', 'hail', 'fog', 'frost', 'ice', 'heat']);
    expect(ALERT_CATEGORIES.map((c) => c.label)).toEqual([
      'Unwetter und Gewitter',
      'Hagel',
      'Nebel',
      'Frost',
      'Glätte',
      'Extreme Hitze',
    ]);
  });

  it('reicht nur Name und Koordinaten weiter und fasst gleiche Orte zusammen', () => {
    const payload = placesPayload([koeln, { ...koeln, name: 'Köln Dom', lat: 50.941 }, berlin], new Set());
    expect(payload).toEqual([
      { name: 'Köln', lat: 50.94, lon: 6.96 },
      { name: 'Berlin', lat: 52.52, lon: 13.405 },
    ]);
  });

  it('lässt den GPS-Standort immer weg', () => {
    expect(placesPayload([gps, koeln], new Set())).toEqual([{ name: 'Köln', lat: 50.94, lon: 6.96 }]);
  });

  it('lässt abgewählte Orte weg', () => {
    expect(placesPayload([koeln, berlin], new Set([placeKey(berlin)]))).toEqual([
      { name: 'Köln', lat: 50.94, lon: 6.96 },
    ]);
  });

  it('liefert für eine leere Liste nichts', () => {
    expect(placesPayload([], new Set())).toEqual([]);
  });

  it('Schlüssel ist auf ca. 1 km gerundet', () => {
    expect(placeKey({ name: 'X', lat: 50.9412, lon: 6.9588 })).toBe('50.94,6.96');
  });

  it('speichert die abgewählten Orte, neue Orte sind angehakt', () => {
    expect(loadDeselected().size).toBe(0);
    saveDeselected(new Set([placeKey(berlin)]));
    expect([...loadDeselected()]).toEqual([placeKey(berlin)]);
  });

  it('übersteht kaputte gespeicherte Daten', () => {
    localStorage.setItem('onlyweather.alertPlacesOff', '{kaputt');
    expect(loadDeselected().size).toBe(0);
  });

  it('vergisst die Abwahl entfernter Orte, damit sie beim erneuten Hinzufügen ausgewählt sind', () => {
    const kept = pruneDeselected([koeln], new Set([placeKey(koeln), placeKey(berlin)]));
    expect([...kept]).toEqual([placeKey(koeln)]);
  });
});
