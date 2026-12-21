import { describe, expect, it } from 'vitest';
import { niceTicks } from '../src/detail-charts';

describe('niceTicks', () => {
  it('liefert runde Temperaturwerte im Bereich', () => {
    expect(niceTicks(-1.3, 7.4, 4)).toEqual([0, 2, 4, 6]);
  });
  it('skaliert Einstrahlung in 200er- bzw. 500er-Schritten', () => {
    expect(niceTicks(0, 400, 3)).toEqual([0, 200, 400]);
    expect(niceTicks(0, 1000, 3)).toEqual([0, 500, 1000]);
  });
  it('gibt bei leerem Bereich nichts zurück', () => {
    expect(niceTicks(3, 3)).toEqual([]);
  });
});
