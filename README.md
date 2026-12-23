# OnlyWeather

Das Wetter für Deutschland auf einen Blick: aktuelle Lage, Verlauf der nächsten Stunden,
7-Tage-Vorhersage, animiertes Regenradar des Deutschen Wetterdienstes mit 2-Stunden-Prognose,
Blitze und amtliche Unwetterwarnungen. Ohne Konto, ohne Werbung, ohne Tracking.

**Download:** Die aktuelle APK liegt unter [Releases](../../releases/latest).

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/uebersicht.png" width="240" alt="Aktuelles Wetter mit 24-h-Verlauf"></td>
    <td align="center"><img src="docs/screenshots/radar.jpg" width="240" alt="DWD-Regenradar mit Zeitleiste"></td>
    <td align="center"><img src="docs/screenshots/7-tage.png" width="240" alt="7-Tage-Vorhersage"></td>
  </tr>
  <tr>
    <td align="center"><b>Übersicht</b><br>aktuelles Wetter, Sonnenzeiten,<br>24-h-Temperatur und Regenwahrscheinlichkeit</td>
    <td align="center"><b>Radar</b><br>DWD-Radar mit Zeitleiste: Beobachtung<br>(durchgezogen) und Prognose (gestrichelt)</td>
    <td align="center"><b>7 Tage</b><br>Tiefst-/Höchstwert, Sonnenstunden,<br>Niederschlag, Wind</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/temperatur.png" width="240" alt="Tab Temperatur"></td>
    <td align="center"><img src="docs/screenshots/regen.png" width="240" alt="Tab Regen"></td>
    <td align="center"><img src="docs/screenshots/sonne.png" width="240" alt="Tab Sonne mit Solarertrag"></td>
  </tr>
  <tr>
    <td align="center"><b>Temperatur</b><br>48 h Temperatur und gefühlte<br>Temperatur mit Stundenwerten</td>
    <td align="center"><b>Regen</b><br>Aussicht, Mengen und<br>Wahrscheinlichkeit pro Stunde</td>
    <td align="center"><b>Sonne</b><br>Sonnenzeiten, UV-Index, Einstrahlung<br>auf die Module und Ertragsschätzung</td>
  </tr>
</table>

## Funktionen

### Orte

Über **+** einen Ort suchen und zur Liste hinzufügen; beim ersten Start öffnet sich die Suche von
selbst. Zwischen den Orten wechselt man durch Wischen nach links oder rechts oder über die Punkte
unter dem Ortsnamen. Die Liste und der zuletzt gewählte Ort bleiben gespeichert. Den eigenen
Standort ermittelt die App nicht.

### Einstellungen

Das Zahnrad ⚙ oben öffnet die Einstellungen: die Solaranlage für den Tab „Sonne“ und in der
Android-App die Benachrichtigungen bei Unwetter.

### Aktuelles Wetter und Vorhersage

- Temperatur und gefühlte Temperatur, Wetterzustand, Wind und Böen, Niederschlag.
- Stundendiagramm von heute 0 Uhr bis 24 Stunden nach jetzt: Temperatur und
  Regenwahrscheinlichkeit auf gemeinsamer Zeitachse, vergangene Stunden grau hinterlegt.
  Antippen zeigt die Werte einer Stunde.
- 7-Tage-Liste mit Tiefst- und Höchstwert, Sonnenstunden, Niederschlag und Wind. Das Tagessymbol
  richtet sich nach dem Anteil der Sonnenstunden, sodass eine einzelne bewölkte Stunde nicht den
  ganzen Tag „bedeckt“ aussehen lässt.
- Die Daten liefert Open-Meteo. Standard ist „Automatisch“: Open-Meteo wählt je Ort das passende
  Modell, in Deutschland DWD ICON. In den Einstellungen lässt sich ein festes Modell wählen (DWD ICON,
  ECMWF IFS, Météo-France, UK Met Office, KNMI, DMI, MET Norway, NOAA GFS). Das Widget nutzt dasselbe
  Modell. Rechnet ein Modell weniger als 7 Tage voraus, zeigt die Liste nur diese Tage; Werte, die ein
  Modell nicht liefert, erscheinen als „–“.
- Modellvergleich: Nach der Vorhersage lädt die App im Hintergrund fünf unabhängige Modelle (DWD ICON,
  ECMWF IFS, Météo-France, UK Met Office, NOAA GFS). Die 7-Tage-Liste stuft jeden Tag als „sicher“,
  „eher sicher“ oder „unsicher“ ein: Spanne der Höchst- und Tiefstwerte unter 2 °C, bis 4 °C oder
  darüber; sind sich die Modelle beim Regen (ab 1 mm) uneins, eine Stufe vorsichtiger. Im Tab
  „Temperatur“ zeigt ein Band die Spanne je Stunde. Fällt die Abfrage aus, fehlen nur diese Angaben.

### Widget (Android)

Ein Widget für den Startbildschirm zeigt den Ort, der zuletzt in der App angezeigt wurde:

- oben aktuelle Temperatur, Wetterlage mit Symbol, Ortsname sowie Höchst- und Tiefstwert des Tages,
- darunter im 2-Stunden-Takt Uhrzeit, Wettersymbol und Regenwahrscheinlichkeit,
- und eine Temperaturkurve, auf der Höchst- und Tiefstwert farbig markiert sind.

Der Hintergrund ist ein gemaltes Wetterbild (Sonne mit Lichtstrahlen, Haufen- und Schichtwolken,
Nebelschwaden, Niesel, Regen, Schnee, Gewitter mit Blitz, nachts Mond und Sterne). Es entsteht im Code
(`WidgetBackground.java`), ohne Bilddateien, und passt sich der Widget-Größe an. Das
Widget lässt sich in Breite und Höhe anpassen, je nach Breite erscheinen 3 bis 8 Spalten. Es
aktualisiert sich etwa alle 30 Minuten und beim Öffnen der App. Weil der Widget-Takt von Android ausbleiben
kann, läuft dafür zusätzlich `WidgetRefreshJob`, der auch gescheiterte Abfragen nachholt. ⟳ oben rechts lädt sofort neu, ein
Tippen auf das Widget öffnet die App.

### Benachrichtigungen bei Unwetter (Android)

Auf Wunsch meldet sich die App, wenn der Deutsche Wetterdienst für einen der gespeicherten Orte
eine neue amtliche Warnung herausgibt, auch wenn die App geschlossen ist:

- einschalten über das Zahnrad ⚙ oben unter **Einstellungen → Benachrichtigungen**; Android fragt
  dabei einmal nach der Erlaubnis,
- auswählbar sind Unwetter und Gewitter, Hagel, Nebel, Frost, Glätte und extreme Hitze,
- ebenso, für welche gespeicherten Orte benachrichtigt wird; neu hinzugefügte Orte sind
  ausgewählt,
- geprüft wird etwa alle 30 Minuten, für jede neue Warnung kommt genau eine Benachrichtigung mit
  Ort, Zeitraum und Warntext. Wird eine Warnung nur verlängert, gibt es keine zweite.

### Detail-Tabs: Temperatur, Regen, Sonne

Stundenwerte von heute 0 Uhr bis 48 Stunden nach jetzt. Beim Öffnen steht „Jetzt“ am linken Rand,
nach links gescrollt erscheint der bisherige Tagesverlauf.

- **Temperatur**: Höchst- und Tiefstwert mit Uhrzeit, Spanne der gefühlten Temperatur, Verlauf
  beider Werte und pro Stunde Wetter-Icon und Werte.
- **Regen**: Aussicht in Worten („trocken“, „Regen ab …“, „trocken ab …“), Mengen für die nächsten
  24 Stunden und danach, höchste Wahrscheinlichkeit mit Uhrzeit, dazu Balkendiagramme für
  Wahrscheinlichkeit und Menge.
- **Sonne**: Sonnenauf- und -untergang, Tageslänge, UV-Index und Sonnenstunden. Wer eine
  Solaranlage hat, hinterlegt in den Einstellungen (⚙ oder „Solaranlage einstellen“ im Tab)
  Himmelsrichtung, Neigung und optional die Leistung in kWp. Die App zeigt dann die Einstrahlung
  genau auf diese Modulebene und schätzt den Ertrag pro Stunde und für die nächsten 7 Tage.

### Regenradar

- Radarbild des Deutschen Wetterdienstes von 2 Stunden vor bis 2 Stunden nach jetzt im
  5-Minuten-Takt.
- Zeitleiste mit Play/Pause und Schieberegler. Gemessene Werte sind durchgezogen, die Prognose ist
  gestrichelt und beschriftet.
- Die Bilder werden vorab geladen, die Animation läuft danach flüssig.
- Ausklappbare Legende für Radar, Blitze und Warnungen.
- Auf dem Handy scrollt ein Finger die Seite, mit zwei Fingern wird die Karte verschoben und
  gezoomt.

### Blitze

Die Blitzdichte der letzten 60 Minuten, nach Alter eingefärbt: gelb für frische Blitze, über
orange und rot bis violett für ältere.

### Unwetterwarnungen

Die amtlichen Warnungen des Deutschen Wetterdienstes auf Gemeindeebene direkt auf der Karte.
Antippen zeigt den Warntext für diesen Ort.

### Sonstiges

- Helles und dunkles Design nach Systemeinstellung.
- Ist ein Dienst nicht erreichbar, erscheint eine verständliche Meldung statt einer leeren Fläche,
  das Radar versucht es nach 5 Minuten erneut.
- Alle Datenquellen sind kostenlos und frei nutzbar.
- Nach einem Update zeigt die App einmal eine Karte „Neu in Version …“.

### Neuigkeiten pflegen

Die Texte der Karte stehen in [`src/changelog.json`](src/changelog.json). Weil jeder Push auf
`main` ein Release ist, gehört zu jeder Änderung, die Nutzer bemerken, oben ein neuer Eintrag:

```json
{ "id": 2, "date": "2026-12-01", "changes": ["Was sich für Nutzer ändert, in einem Satz."] }
```

`id` ist eine laufende Nummer, unabhängig von der Versionsnummer. Die App merkt sich die höchste
gesehene `id` und zeigt beim nächsten Start alle neueren Einträge. Ohne neuen Eintrag erscheint
keine Karte, beim allerersten Start auch nicht. `test/whats-new.test.ts` prüft die Datei.

## Datenschutz

OnlyWeather hat kein eigenes Backend, kein Konto, kein Tracking und keine Werbung. Für Vorhersage,
Ortssuche und Karte ruft die App direkt die Dienste der Datenquellen auf. Diese sehen dabei die
IP-Adresse des Geräts:

| Dienst | Was übertragen wird |
|---|---|
| Open-Meteo (Vorhersage) | Koordinaten des gewählten Orts, auf ca. 1 km gerundet, und die Modulausrichtung aus den Einstellungen |
| Open-Meteo (Ortssuche) | der eingegebene Suchbegriff |
| OpenStreetMap | die Kartenkacheln für den angezeigten Ausschnitt |
| Deutscher Wetterdienst | der Kartenausschnitt für Radar, Blitze und Warnungen, beim Antippen der angetippte Punkt; bei eingeschalteten Benachrichtigungen im Hintergrund die Koordinaten der dafür ausgewählten gespeicherten Orte, auf ca. 1 km gerundet |

Die App fragt den Standort des Geräts nicht ab. Orte, Einstellungen und zwischengespeicherte
Vorhersagen bleiben auf dem Gerät.

## Datenquellen

| Quelle | Verwendung | Lizenz |
|---|---|---|
| [Open-Meteo.com](https://open-meteo.com/) | Vorhersage, Ortssuche | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), [Nutzungsbedingungen](https://open-meteo.com/en/terms) |
| [Deutscher Wetterdienst](https://maps.dwd.de/) | Regenradar und Prognose, Blitzdichte, Unwetterwarnungen | [Nutzungsbedingungen der DWD-Geodienste](https://www.dwd.de/DE/service/copyright/copyright_node.html). Verändert: Einfärbung der Blitzebene nach Alter. |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Basiskarte | [ODbL](https://opendatacommons.org/licenses/odbl/), © OpenStreetMap-Mitwirkende |

Die Blitzebene zeigt eine Blitzdichte, keine einzelnen Einschläge.
