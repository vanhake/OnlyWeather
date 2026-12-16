# Unwetter-Benachrichtigungen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Android-App benachrichtigt bei neuen DWD-Warnungen (Unwetter/Gewitter, Hagel, Nebel, Frost, Hitze) für alle Orte der Ortsliste.

**Architecture:** Reine Java-Logik (`AlertRules`) ordnet die Warnungen den Arten zu und findet neue. Ein periodischer `JobService` fragt alle 30 Minuten pro Ort WMS-GetFeatureInfo beim DWD ab und meldet neue Warnungen. Ein Capacitor-Plugin `Alerts` reicht Orte und Einstellungen aus der Web-App weiter. Die Web-App zeigt den Einstellungsbereich nur, wenn das Plugin verfügbar ist.

**Tech Stack:** Java (Android API 24–36, ohne neue Abhängigkeiten), Capacitor 8, TypeScript/Vite, Vitest; JUnit 4 für die reine Java-Logik.

**Spec:** `docs/superpowers/specs/2026-12-16-unwetter-benachrichtigungen-design.md`

## Global Constraints

- Keine neuen Gradle- oder npm-Abhängigkeiten.
- Koordinaten in Abfragen auf 2 Nachkommastellen (~1 km).
- Warn-Ebene `dwd:Warnungen_Gemeinden` über `https://maps.dwd.de/geoserver/dwd/wms`.
- Arten (IDs): `storm`, `hail`, `fog`, `frost`, `heat`. Voreinstellung: alle an; Hauptschalter aus, bis der Nutzer einschaltet.
- Alle Texte für Nutzer auf Deutsch, im Du.
- Doppelte vermeiden über den Schlüssel Ort-`key()` + `EVENT`.
- Changelog-Eintrag `id: 2` laut CLAUDE.md, danach `npx vitest run test/whats-new.test.ts`.

## Review Focus

- Erlaubnis abgelehnt (Android 13+) → Schalter wieder aus, Hinweistext, kein Job geplant.
- DWD nicht erreichbar oder liefert HTML/Fehler → alter Stand bleibt, keine Benachrichtigung, kein Absturz (Test: `parse` mit Müll wirft, Job fängt ab).
- Ortsliste leer oder Ort entfernt → Job tut nichts. Der gespeicherte Stand entfernter Orte wird verworfen (Test in `AlertRules.newKeys`).
- Dieselbe Warnung mit neuem `IDENTIFIER`, aber gleichem `EVENT` → keine zweite Benachrichtigung (Test).
- Kleinbuchstaben oder Umlaute im `EVENT` → Zuordnung über `toUpperCase(Locale.ROOT)` (Test mit „Starke Hitze“).

---

### Task 1: Reine Logik `AlertRules`

**Files:**
- Create: `android/app/src/main/java/de/onlyweather/app/alerts/AlertRules.java`
- Test: `android/app/src/test/java/de/onlyweather/app/alerts/AlertRulesTest.java`

**Interfaces:**
- Produces:
  - `final class Warning { String event, headline, description, severity; long onset, expires; }` (verschachtelt in AlertRules; Zeiten in ms, 0 = unbekannt)
  - `static Set<String> categories(String event, String severity)` → Teilmenge von `storm, hail, fog, frost, heat`
  - `static List<Warning> parse(String json) throws JSONException` (GetFeatureInfo-Antwort, `features[].properties` mit `EVENT, HEADLINE, DESCRIPTION, SEVERITY, ONSET, EXPIRES`; ISO-Zeiten)
  - `static String url(double lat, double lon)` → GetFeatureInfo, WMS 1.3.0, `crs=CRS:84`, Box ±0,001° um den Punkt, `width=height=3`, `i=j=1`, `info_format=application/json`, `feature_count=20`
  - `static Set<String> newKeys(Set<String> previous, Set<String> current)` → current minus previous
  - `static boolean wanted(Warning w, Set<String> enabledCategories)`

- [ ] **Step 1: Failing tests schreiben.** Asserts: `categories("UNWETTER mit HAGEL","Severe")` = {storm, hail}; `categories("Starke Hitze","Moderate")` = {heat}; `categories("NEBEL","Minor")` = {fog}; `categories("STRENGER FROST","Moderate")` = {frost}; `categories("GLÄTTE","Minor")` leer; `categories("ORKANBÖEN","Extreme")` = {storm}; `newKeys({a,b},{b,c})` = {c}; `parse` mit zwei Features liefert zwei Warnungen mit Event und Onset; `parse("<html>")` wirft; `url(50.1234, 8.6789)` enthält `8.68` und `50.12`, aber nicht `50.1234`.
- [ ] **Step 2: Lokal ausführen, Fehlschlag sehen.** Ohne Android-SDK: Jars `junit 4.13.2`, `hamcrest-core 1.3` und `org.json:json:20240303` von Maven Central ins Scratchpad laden, dann `javac -cp … -d out` mit `java org.junit.runner.JUnitCore de.onlyweather.app.alerts.AlertRulesTest`. Erwartet: Kompilierfehler/FAIL.
- [ ] **Step 3: `AlertRules` umsetzen.** Zuordnung laut Spec mit `event.toUpperCase(Locale.ROOT)`. Keine `android.*`-Imports, nur `org.json`.
- [ ] **Step 4: Tests grün.**
- [ ] **Step 5: Commit.**

### Task 2: Native Hintergrundprüfung und Plugin

**Files:**
- Create: `android/app/src/main/java/de/onlyweather/app/alerts/AlertStore.java` (SharedPreferences `onlyweather.alerts`: `enabled`, `categories` als StringSet, `places` als JSON-Array, `active.<placeKey>` als StringSet der Schlüssel aus Ort-Key + EVENT)
- Create: `.../alerts/AlertJobService.java` (JobService. In `onStartJob` startet er einen Thread und prüft für jeden Ort: `url` abrufen (Timeout 10 s, User-Agent wie im Widget), `parse`, auf gewünschte Warnungen filtern, `newKeys` gegen `active` bilden, für jeden neuen Schlüssel `notify`. `active` wird nur bei Erfolg ersetzt, Schlüssel entfernter Orte werden gelöscht.)
- Create: `.../alerts/AlertScheduler.java` (`static void apply(Context)`: plant Job-ID 4711 mit 30 min, `NETWORK_TYPE_ANY`, `setPersisted(true)`, wenn enabled und Orte vorhanden sind, sonst `cancel`)
- Create: `.../alerts/AlertNotifier.java` (Kanal `warnings` mit dem Namen „Unwetterwarnungen“, Wichtigkeit HIGH. Titel `"<Headline> – <Ort>"`, Text `"<Wochentag HH:mm> bis <Wochentag HH:mm>"`, BigText mit Beschreibung und „Quelle: Deutscher Wetterdienst“. Ein Tippen öffnet MainActivity über `PendingIntent.FLAG_IMMUTABLE`. Die Notification-ID ist der Hash des Schlüssels.)
- Create: `.../alerts/AlertPlugin.java` (`@CapacitorPlugin(name="Alerts", permissions=@Permission(alias="notifications", strings=POST_NOTIFICATIONS))`. Methoden: `setPlaces({places:[{name,lat,lon}]})`, `getSettings()` → `{enabled, categories[]}`, `setSettings({enabled, categories})` → `{enabled}`. Beim Einschalten ab API 33 erst die Erlaubnis anfragen. Bei Ablehnung `enabled=false` speichern und `{enabled:false, denied:true}` zurückgeben. Nach jeder Änderung `AlertScheduler.apply`.)
- Modify: `MainActivity.java` (`registerPlugin(AlertPlugin.class)`), `AndroidManifest.xml` (`POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `<service android:name=".alerts.AlertJobService" android:permission="android.permission.BIND_JOB_SERVICE" android:exported="false"/>`)
- Small icon: vorhandenes `@mipmap/ic_launcher`-Monochrom gibt es nicht. Neues Vektor-Drawable `res/drawable/ic_stat_warning.xml` (Warndreieck).

- [ ] **Step 1: Umsetzen.**
- [ ] **Step 2: Typprüfung gegen die Android-API.** `org.robolectric:android-all-instrumented` bzw. `android-all` (API 34) von Maven Central laden, Store/JobService/Scheduler/Notifier mit `javac` dagegen kompilieren. Erwartet: keine Fehler. Das Plugin wird im CI-Build geprüft.
- [ ] **Step 3: Commit.**

### Task 3: Web-Seite: Einstellungen und Orte weiterreichen

**Files:**
- Create: `src/alerts.ts`
- Modify: `src/main.ts` (bei jeder Änderung der Liste `syncAlertPlaces(places.places)`, `initAlertSettings()` beim Start), `index.html` (`<section class="card" id="alerts-card" hidden>` mit `<details class="legend-box"><summary>Benachrichtigungen bei Unwetter</summary>`, Schalter `#alerts-enabled`, fünf Checkboxen `data-cat="storm|hail|fog|frost|heat"` mit den Beschriftungen „Unwetter und Gewitter“, „Hagel“, „Nebel“, „Frost“, „Extreme Hitze“, dazu ein Hinweis `#alerts-hint`; nach der 7-Tage-Karte), `src/style.css` (minimal)
- Test: `test/alerts.test.ts`

**Interfaces:**
- Consumes: Plugin `Alerts` aus Task 2.
- Produces: `export const ALERT_CATEGORIES: {id: string; label: string}[]`, `export function placesPayload(list: Place[]): {name:string; lat:number; lon:number}[]` (dedupliziert mit `samePlace`, GPS-Eintrag heißt „Mein Standort“), `export function syncAlertPlaces(list: Place[]): void`, `export function initAlertSettings(): void` (bricht ohne Plugin ab, sodass die Karte verborgen bleibt)

- [ ] **Step 1: Failing test.** `placesPayload` mit zwei fast gleichen Orten liefert 1 Eintrag. Felder sind nur `name/lat/lon`, kein `gps`. Leere Liste ergibt `[]`. `ALERT_CATEGORIES.map(c=>c.id)` = `['storm','hail','fog','frost','heat']`.
- [ ] **Step 2: `npx vitest run test/alerts.test.ts`, FAIL.**
- [ ] **Step 3: Umsetzen.** UI-Verhalten: Häkchen sind deaktiviert, solange der Schalter aus ist. Bei `denied` wird der Schalter zurückgesetzt und der Hinweis lautet „Benachrichtigungen sind in den Android-Einstellungen für OnlyWeather ausgeschaltet.“
- [ ] **Step 4: `npm test` und `npm run build` grün.**
- [ ] **Step 5: Commit.**

### Task 4: Doku, Changelog, CI

**Files:** `README.md` (neuer Abschnitt „Benachrichtigungen (Android)“; Datenschutz-Zeile DWD ergänzt: „im Hintergrund die Koordinaten aller gespeicherten Orte, auf ca. 1 km gerundet, wenn Benachrichtigungen eingeschaltet sind“), `src/changelog.json` (id 2, 2026-12-16)

- [ ] **Step 1: Texte schreiben.** Changelog: „Auf Wunsch benachrichtigt dich die App bei amtlichen Warnungen vor Unwetter, Hagel, Nebel, Frost oder Hitze für deine Orte.“
- [ ] **Step 2: `npx vitest run test/whats-new.test.ts` grün.**
- [ ] **Step 3: Commit, Branch pushen, Ergebnis des CI-Workflows „Android APK“ prüfen (`gh api repos/vanhake/OnlyWeather/actions/runs?branch=…`).** Erwartet: success.
