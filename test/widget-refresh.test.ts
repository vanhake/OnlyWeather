import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const main = (path: string) => readFileSync(resolve('android/app/src/main', path), 'utf8');
const java = (path: string) => main(`java/de/onlyweather/app/${path}`);

describe('Aktualisierung des Widgets', () => {
  // Direkt nach dem Aufwachen des Handys fehlt oft noch das Netz. Ohne Nachholen bliebe das Widget
  // bis zum nächsten 30-Minuten-Takt alt.
  it('holt eine gescheiterte Abfrage nach, sobald Netz da ist', () => {
    expect(java('widget/WeatherWidgetProvider.java')).toContain('WidgetRetryJob.schedule(');
    expect(java('widget/WidgetRetryJob.java')).toContain('setRequiredNetworkType');
  });

  it('meldet den Job im Manifest an', () => {
    expect(main('AndroidManifest.xml')).toMatch(
      /android:name="\.widget\.WidgetRetryJob"\s+android:permission="android\.permission\.BIND_JOB_SERVICE"/,
    );
  });

  it('nutzt eine eigene Job-Nummer', () => {
    const ids = [java('widget/WidgetRetryJob.java'), java('alerts/AlertScheduler.java')]
      .flatMap((s) => [...s.matchAll(/_ID = (\d+);/g)].map((m) => m[1]));
    expect(ids).toHaveLength(3);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('aktualisiert beim Öffnen der App', () => {
    expect(java('MainActivity.java')).toMatch(/onStart\(\)[\s\S]*WeatherWidgetProvider\.requestUpdate\(this, false\)/);
  });
});
