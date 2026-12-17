import { Capacitor, registerPlugin } from '@capacitor/core';
import type { Place } from './location';

interface WidgetPlugin {
  setPlace(options: { name: string; lat: number; lon: number; model: string }): Promise<void>;
}

const Widget = registerPlugin<WidgetPlugin>('Widget');

/**
 * Teilt dem Android-Widget den angezeigten Ort und das gewählte Vorhersagemodell mit. Im Browser
 * gibt es kein Widget, dann passiert nichts.
 */
export function syncWidgetPlace(place: Place, model: string): void {
  if (!Capacitor.isPluginAvailable('Widget')) return;
  Widget.setPlace({ name: place.name, lat: place.lat, lon: place.lon, model }).catch(() => {
    // Widget ist optional; ein Fehler hier darf die App nicht stören.
  });
}
