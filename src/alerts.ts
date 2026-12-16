import { Capacitor, registerPlugin } from '@capacitor/core';
import type { Place } from './location';
import { samePlace } from './places';

/** Arten von Warnungen, für die die App benachrichtigen kann (IDs wie im Android-Code). */
export const ALERT_CATEGORIES: { id: string; label: string }[] = [
  { id: 'storm', label: 'Unwetter und Gewitter' },
  { id: 'hail', label: 'Hagel' },
  { id: 'fog', label: 'Nebel' },
  { id: 'frost', label: 'Frost' },
  { id: 'heat', label: 'Extreme Hitze' },
];

interface AlertSettings {
  enabled: boolean;
  categories: string[];
  /** true, wenn Android die Benachrichtigungen nicht erlaubt */
  denied?: boolean;
}

interface AlertsPlugin {
  setPlaces(options: { places: { name: string; lat: number; lon: number }[] }): Promise<void>;
  getSettings(): Promise<AlertSettings>;
  setSettings(options: { enabled: boolean; categories: string[] }): Promise<AlertSettings>;
}

const Alerts = registerPlugin<AlertsPlugin>('Alerts');

const available = () => Capacitor.isPluginAvailable('Alerts');

/** Orte für die Hintergrundprüfung: nur Name und Koordinaten, ohne doppelte Einträge. */
export function placesPayload(list: Place[]): { name: string; lat: number; lon: number }[] {
  const out: Place[] = [];
  for (const p of list) if (!out.some((q) => samePlace(p, q))) out.push(p);
  return out.map(({ name, lat, lon }) => ({ name, lat, lon }));
}

/** Teilt der Android-App die Ortsliste mit. Im Browser passiert nichts. */
export function syncAlertPlaces(list: Place[]): void {
  if (!available()) return;
  Alerts.setPlaces({ places: placesPayload(list) }).catch(() => {
    // Benachrichtigungen sind optional; ein Fehler darf die App nicht stören.
  });
}

const DENIED_HINT = 'Benachrichtigungen sind in den Android-Einstellungen für OnlyWeather ausgeschaltet.';

/** Zeigt den Einstellungsbereich (nur in der Android-App) und verbindet ihn mit dem Plugin. */
export function initAlertSettings(): void {
  if (!available()) return;
  const card = document.querySelector<HTMLElement>('#alerts-card');
  const toggle = document.querySelector<HTMLInputElement>('#alerts-enabled');
  const list = document.querySelector<HTMLElement>('#alerts-categories');
  const hint = document.querySelector<HTMLElement>('#alerts-hint');
  if (!card || !toggle || !list || !hint) return;

  const boxes = ALERT_CATEGORIES.map((c) => {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = c.id;
    label.append(box, ` ${c.label}`);
    list.append(label);
    return box;
  });

  const show = (s: AlertSettings) => {
    toggle.checked = s.enabled;
    for (const b of boxes) {
      b.checked = s.categories.includes(b.value);
      b.disabled = !s.enabled;
    }
    hint.textContent = s.denied ? DENIED_HINT : '';
    hint.hidden = !s.denied;
  };

  const save = () => {
    const categories = boxes.filter((b) => b.checked).map((b) => b.value);
    toggle.disabled = true;
    Alerts.setSettings({ enabled: toggle.checked, categories })
      .then(show)
      .catch(() => {
        toggle.checked = false;
        hint.textContent = 'Die Einstellung konnte nicht gespeichert werden.';
        hint.hidden = false;
      })
      .finally(() => (toggle.disabled = false));
  };

  toggle.addEventListener('change', save);
  for (const b of boxes) b.addEventListener('change', save);

  Alerts.getSettings()
    .then((s) => {
      show(s);
      card.hidden = false;
    })
    .catch(() => {
      // ohne Plugin-Antwort bleibt der Bereich verborgen
    });
}
