import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const manifest = readFileSync(resolve('android/app/src/main/AndroidManifest.xml'), 'utf8');
const scheduler = readFileSync(resolve('android/app/src/main/java/de/onlyweather/app/alerts/AlertScheduler.java'), 'utf8');
const permission = (name: string) => manifest.includes(`<uses-permission android:name="android.permission.${name}" />`);

describe('Android-Manifest für die Hintergrundprüfung', () => {
  // Ab Android 14 (targetSdk > 33) wirft JobScheduler.schedule() sonst eine SecurityException,
  // die über das Capacitor-Plugin die ganze App beendet.
  it('erlaubt Jobs mit Netzbedingung', () => {
    expect(scheduler).toContain('setRequiredNetworkType');
    expect(permission('ACCESS_NETWORK_STATE')).toBe(true);
  });

  it('erlaubt dauerhafte Jobs über einen Neustart hinweg', () => {
    expect(scheduler).toContain('setPersisted(true)');
    expect(permission('RECEIVE_BOOT_COMPLETED')).toBe(true);
  });

  it('darf Benachrichtigungen anzeigen', () => {
    expect(permission('POST_NOTIFICATIONS')).toBe(true);
  });
});
