import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const main = (path: string) => readFileSync(resolve('android/app/src/main', path), 'utf8');
const java = (path: string) => main(`java/de/onlyweather/app/${path}`);

describe('Aktualisierung des Widgets', () => {
  // Direkt nach dem Aufwachen des Handys fehlt oft noch das Netz. Ohne Nachholen bliebe das Widget
  // bis zum nächsten 30-Minuten-Takt alt.
  it('holt eine gescheiterte Abfrage nach, sobald Netz da ist', () => {
    expect(java('widget/WeatherWidgetProvider.java')).toContain('WidgetRefreshJob.retry(');
    expect(java('widget/WidgetRefreshJob.java')).toContain('setRequiredNetworkType');
  });

  // Der Takt des Systems (updatePeriodMillis) kann stundenlang ausbleiben.
  it('aktualisiert auch über einen eigenen regelmäßigen Job', () => {
    expect(java('widget/WeatherWidgetProvider.java')).toContain('WidgetRefreshJob.ensurePeriodic(');
    expect(java('widget/WidgetRefreshJob.java')).toMatch(/setPeriodic\(PERIOD_MS\)\s+\.setPersisted\(true\)/);
  });

  it('meldet den Job im Manifest an', () => {
    expect(main('AndroidManifest.xml')).toMatch(
      /android:name="\.widget\.WidgetRefreshJob"\s+android:permission="android\.permission\.BIND_JOB_SERVICE"/,
    );
  });

  it('nutzt eine eigene Job-Nummer', () => {
    const ids = [java('widget/WidgetRefreshJob.java'), java('alerts/AlertScheduler.java')]
      .flatMap((s) => [...s.matchAll(/_ID = (\d+);/g)].map((m) => m[1]));
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('aktualisiert beim Öffnen der App', () => {
    expect(java('MainActivity.java')).toMatch(/onStart\(\)[\s\S]*WeatherWidgetProvider\.requestUpdate\(this, false\)/);
  });
});
