# Unwetter-Benachrichtigungen – Entwurf

## Zweck
Nutzer der Android-App sollen benachrichtigt werden, wenn der DWD für einen ihrer Orte vor
Unwetter/Gewitter, Hagel, Nebel, Frost oder Hitze warnt, auch wenn die App geschlossen ist.
So erfahren sie rechtzeitig davon, statt vom Wetter überrascht zu werden.

## Ziele
- Hintergrundprüfung etwa alle 30 Minuten für **alle Orte der Ortsliste** (Entscheidung des Nutzers).
- Ein Hauptschalter „Unwetter-Benachrichtigungen“ und je ein Häkchen für Unwetter/Gewitter,
  Hagel, Nebel, Frost und Hitze. Am Anfang ist alles an.
- Für jede neu auftretende Warnung gibt es genau eine Benachrichtigung mit Ort, Ereignis und
  Zeitraum. Ausgeklappt zeigt sie den Warntext, ein Tippen öffnet die App.

## Nicht-Ziele
- Keine Benachrichtigungen in der Web-Version, weil es keinen Server gibt.
- Kein Standort-Tracking im Hintergrund: Der GPS-Eintrag zählt mit den Koordinaten, die er zuletzt hatte.
- Keine eigenen Schwellenwerte aus der Vorhersage, nur amtliche DWD-Warnungen.

## Anti-Ziele
- Keine Mehrfach-Benachrichtigung für dieselbe Warnung, auch dann nicht, wenn der DWD sie verlängert oder neu ausgibt.
- Kein Absturz, kein Akkufresser, keine Daten an Dritte über die bekannten Dienste hinaus.

## Ansätze
1. **Amtliche DWD-Warnungen, nativ im Hintergrund abgefragt (gewählt).** Die App nutzt den
   DWD-Geodienst bereits für die Karte. Die Warnungen sind amtlich und decken alle fünf Arten ab.
2. Eigene Schwellenwerte aus der Open-Meteo-Vorhersage, z. B. „Tmin < 0 °C“. Verworfen: weicht
   von amtlichen Warnungen ab, Hagel und Nebel lassen sich kaum zuverlässig ableiten.
3. Push über einen eigenen Server. Verworfen: Die App hat bewusst kein Backend.

Technik (Entscheidung von Claude): Der Android-`JobScheduler` mit einem periodischen Job (30 min,
nur mit Netz, übersteht Neustarts) kommt ohne neue Abhängigkeit aus. Für die Abfrage pro Ort nutzt der Job
WMS-`GetFeatureInfo` auf `dwd:Warnungen_Gemeinden` mit einer winzigen Box um den Punkt, wie
die Karte beim Antippen.

## Zuordnung der Warnungen (Entscheidung von Claude)
Nach dem DWD-Feld `EVENT` (Großschreibung) und `SEVERITY`:
- Hagel: `EVENT` enthält „HAGEL“.
- Unwetter/Gewitter: `EVENT` enthält „GEWITTER“, oder `SEVERITY` ist `Severe` bzw. `Extreme`.
- Nebel: „NEBEL“. Frost: „FROST“. Hitze: „HITZE“.
Eine Warnung kann mehreren Arten angehören. Sie löst aus, sobald eine davon angehakt ist.
Glätte, Wind, Schnee und Regen unterhalb der Unwetterstufe lösen keine Benachrichtigung aus.

## Doppelte vermeiden (Entscheidung von Claude)
Schlüssel ist Ort + `EVENT`. Benachrichtigt wird nur für Schlüssel, die bei der letzten erfolgreichen
Prüfung für diesen Ort nicht aktiv waren. Schlägt eine Abfrage fehl, bleibt der alte Stand erhalten.

## Datenfluss
- Web → nativ: Das Plugin bekommt `setPlaces([{name, lat, lon}])` bei jeder Änderung der Ortsliste,
  dazu `setAlertSettings({enabled, categories})`, `getAlertSettings()` und
  `requestPermission()` für POST_NOTIFICATIONS ab Android 13.
- Die Einstellungen liegen nativ (SharedPreferences), damit der Job sie ohne WebView lesen kann.
- Die Koordinaten werden wie bisher auf ca. 1 km gerundet.

## Oberfläche
Ein aufklappbarer Bereich „Benachrichtigungen“ (wie die Solar-Einstellungen), nur in der
Android-App sichtbar. Wird der Schalter eingeschaltet, fragt Android nach der Erlaubnis. Wird sie
abgelehnt, springt der Schalter zurück und ein Hinweis erklärt das.

## Sonstiges
README (Funktionen und Datenschutz-Tabelle) und `src/changelog.json` werden aktualisiert.

## Offen für die Umsetzung
Genaue Platzierung des Einstellungsbereichs, Benachrichtigungskanal und Icon.
