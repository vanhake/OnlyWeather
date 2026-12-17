import { beforeEach, describe, expect, it } from 'vitest';
import { PlaceList } from '../src/places';

const berlin = { name: 'Berlin', lat: 52.52, lon: 13.405 };
const koeln = { name: 'Köln', lat: 50.94, lon: 6.96 };

describe('PlaceList', () => {
  beforeEach(() => localStorage.clear());

  it('fügt Orte hinzu, vermeidet Duplikate und speichert', () => {
    const list = new PlaceList();
    list.add(berlin);
    list.add(koeln);
    list.add({ ...berlin, name: 'Berlin Mitte', lat: 52.521 });
    expect(list.places.map((p) => p.name)).toEqual(['Berlin', 'Köln']);
    expect(list.current?.name).toBe('Berlin');
    const reloaded = new PlaceList();
    expect(reloaded.places).toHaveLength(2);
    expect(reloaded.index).toBe(0);
  });

  it('wechselt zyklisch und entfernt den aktuellen Ort', () => {
    const list = new PlaceList();
    list.add(berlin);
    list.add(koeln);
    list.select(list.index + 1);
    expect(list.current?.name).toBe('Berlin');
    list.select(list.index - 1);
    expect(list.current?.name).toBe('Köln');
    list.removeCurrent();
    expect(list.places.map((p) => p.name)).toEqual(['Berlin']);
    expect(list.current?.name).toBe('Berlin');
  });

  it('behält einen früheren GPS-Eintrag als normalen Ort', () => {
    localStorage.setItem(
      'onlyweather.places',
      JSON.stringify([{ name: 'Mein Standort', lat: 48.1, lon: 11.6, gps: true, detail: '48.10°, 11.60°' }, koeln]),
    );
    const list = new PlaceList();
    expect(list.places.map((p) => p.name)).toEqual(['Mein Standort', 'Köln']);
    expect(list.places[0]).not.toHaveProperty('gps');
    expect('setGps' in list).toBe(false);
  });

  it('fasst einen neuen Ort mit dem früheren GPS-Eintrag zusammen', () => {
    localStorage.setItem('onlyweather.places', JSON.stringify([{ name: 'Mein Standort', lat: 50.94, lon: 6.96, gps: true }]));
    const list = new PlaceList();
    list.add(koeln);
    expect(list.places).toHaveLength(1);
  });

  it('übernimmt den einzelnen Ort aus älteren Versionen', () => {
    localStorage.setItem('onlyweather.place', JSON.stringify(koeln));
    const list = new PlaceList();
    expect(list.places).toEqual([koeln]);
  });

  it('übernimmt den alten Einzelort „Mein Standort“ als normalen Ort', () => {
    localStorage.setItem('onlyweather.place', JSON.stringify({ name: 'Mein Standort', lat: 48.1, lon: 11.6 }));
    const list = new PlaceList();
    expect(list.places).toEqual([{ name: 'Mein Standort', lat: 48.1, lon: 11.6 }]);
  });
});
