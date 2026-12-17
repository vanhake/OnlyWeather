import { Capacitor, registerPlugin } from '@capacitor/core';
import type { Place } from './location';
import { samePlace } from './places';

/** Arten von Warnungen, für die die App benachrichtigen kann (IDs wie im Android-Code). */
export const ALERT_CATEGORIES: { id: string; label: string }[] = [
  { id: 'storm', label: 'Unwetter und Gewitter' },
  { id: 'hail', label: 'Hagel' },
  { id: 'fog', label: 'Nebel' },
  { id: 'frost', label: 'Frost' },
  { id: 'ice', label: 'Glätte' },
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

/** Benachrichtigungen gibt es nur in der Android-App. */
export const alertsAvailable = (): boolean => Capacitor.isPluginAvailable('Alerts');

/** Abgewählte Orte; neue Orte sind damit automatisch ausgewählt. */
const DESELECTED_KEY = 'onlyweather.alertPlacesOff';

/** Ort auf ca. 1 km gerundet, wie in der Abfrage. */
export function placeKey(p: Place): string {
  return `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;
}

export function loadDeselected(): Set<string> {
  try {
    const list = JSON.parse(localStorage.getItem(DESELECTED_KEY) ?? '[]');
    return new Set(Array.isArray(list) ? list.filter((k): k is string => typeof k === 'string') : []);
  } catch {
    return new Set();
  }
}

export function saveDeselected(keys: Set<string>): void {
  try {
    localStorage.setItem(DESELECTED_KEY, JSON.stringify([...keys]));
  } catch {
    // ohne Speicher gilt die Auswahl nur für diese Sitzung
  }
}

/** Behält nur Abwahlen von Orten, die noch in der Liste stehen. */
export function pruneDeselected(list: Place[], deselected: Set<string>): Set<string> {
  const present = new Set(list.map(placeKey));
  return new Set([...deselected].filter((k) => present.has(k)));
}

/** Gespeicherte Orte, für die benachrichtigt werden kann: nie der GPS-Standort. */
const savedPlaces = (list: Place[]) => list.filter((p) => !p.gps);

/**
 * Orte für die Hintergrundprüfung: nur ausgewählte gespeicherte Orte, nie der GPS-Standort, ohne
 * doppelte Einträge, nur Name und Koordinaten.
 */
export function placesPayload(list: Place[], deselected: Set<string>): { name: string; lat: number; lon: number }[] {
  const out: Place[] = [];
  for (const p of savedPlaces(list)) {
    if (deselected.has(placeKey(p)) || out.some((q) => samePlace(p, q))) continue;
    out.push(p);
  }
  return out.map(({ name, lat, lon }) => ({ name, lat, lon }));
}

/** Teilt der Android-App die ausgewählten Orte mit. Im Browser passiert nichts. */
export function syncAlertPlaces(list: Place[]): void {
  if (!alertsAvailable()) return;
  const deselected = loadDeselected();
  const pruned = pruneDeselected(list, deselected);
  if (pruned.size !== deselected.size) saveDeselected(pruned);
  Alerts.setPlaces({ places: placesPayload(list, pruned) }).catch(() => {
    // Benachrichtigungen sind optional; ein Fehler darf die App nicht stören.
  });
}

const DENIED_HINT = 'Benachrichtigungen sind in den Android-Einstellungen für OnlyWeather ausgeschaltet.';

function checkbox(label: string, value: string): { label: HTMLLabelElement; box: HTMLInputElement } {
  const el = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.value = value;
  el.append(box, ` ${label}`);
  return { label: el, box };
}

/**
 * Verbindet den Abschnitt „Benachrichtigungen“ der Einstellungsseite mit dem Plugin.
 * @returns Funktion, die die Ortsliste neu zeichnet (beim Öffnen der Seite), oder null ohne Plugin
 */
export function initAlertSettings(getPlaces: () => Place[]): (() => void) | null {
  if (!alertsAvailable()) return null;
  const section = document.querySelector<HTMLElement>('#alerts-section');
  const toggle = document.querySelector<HTMLInputElement>('#alerts-enabled');
  const catBox = document.querySelector<HTMLElement>('#alerts-categories');
  const placeBox = document.querySelector<HTMLElement>('#alerts-places');
  const placeHint = document.querySelector<HTMLElement>('#alerts-places-hint');
  const hint = document.querySelector<HTMLElement>('#alerts-hint');
  if (!section || !toggle || !catBox || !placeBox || !placeHint || !hint) return null;

  let enabled = false;
  let placeBoxes: HTMLInputElement[] = [];

  const catBoxes = ALERT_CATEGORIES.map((c) => {
    const { label, box } = checkbox(c.label, c.id);
    catBox.append(label);
    return box;
  });

  const updatePlaceHint = () => {
    const saved = savedPlaces(getPlaces());
    if (!saved.length) placeHint.textContent = 'Noch keine Orte gespeichert. Füge über + einen Ort hinzu.';
    else if (enabled && !placeBoxes.some((b) => b.checked))
      placeHint.textContent = 'Kein Ort ausgewählt, es kommen keine Benachrichtigungen.';
    else placeHint.textContent = '';
    placeHint.hidden = !placeHint.textContent;
  };

  const renderPlaces = () => {
    const deselected = loadDeselected();
    placeBoxes = savedPlaces(getPlaces()).map((p) => {
      const { label, box } = checkbox(p.name, placeKey(p));
      box.checked = !deselected.has(box.value);
      box.disabled = !enabled;
      box.addEventListener('change', () => {
        const keys = loadDeselected();
        if (box.checked) keys.delete(box.value);
        else keys.add(box.value);
        saveDeselected(keys);
        syncAlertPlaces(getPlaces());
        updatePlaceHint();
      });
      placeBox.append(label);
      return box;
    });
    updatePlaceHint();
  };

  const show = (s: AlertSettings) => {
    enabled = s.enabled;
    toggle.checked = s.enabled;
    for (const b of [...catBoxes, ...placeBoxes]) b.disabled = !s.enabled;
    for (const b of catBoxes) b.checked = s.categories.includes(b.value);
    hint.textContent = s.denied ? DENIED_HINT : '';
    hint.hidden = !s.denied;
    updatePlaceHint();
  };

  const save = () => {
    const categories = catBoxes.filter((b) => b.checked).map((b) => b.value);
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
  for (const b of catBoxes) b.addEventListener('change', save);

  const refresh = () => {
    placeBox.replaceChildren();
    renderPlaces();
    Alerts.getSettings()
      .then(show)
      .catch(() => {
        // Stand bleibt wie angezeigt
      });
  };
  section.hidden = false;
  refresh();
  return refresh;
}
