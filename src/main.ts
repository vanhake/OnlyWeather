import './style.css';
import { renderHourlyChart } from './chart';
import { describeDay, loadComparison, type Comparison } from './compare';
import { renderRainDetail, renderTemperatureDetail, scrollToNow } from './detail-charts';
import { loadForecast, NO_MODEL_DATA, type Forecast } from './forecast';
import { defaultPlace, searchPlaces, type Place } from './location';
import { WeatherMap } from './map';
import { PlaceList } from './places';
import { FORECAST_MODELS, isModel, loadModel, modelInfo, saveModel } from './model-settings';
import { DIRECTIONS, loadSolar, normalizeSolar, saveSolar } from './solar-settings';
import { renderSolar } from './solar-view';
import { compass, describeWeather } from './weathercodes';
import { syncWidgetPlace } from './widget';
import { initAlertSettings, syncAlertPlaces } from './alerts';
import { setupSettingsPage } from './settings';
import { pendingWhatsNew, showWhatsNew } from './whats-new';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

const weekdayFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'short' });
const dayFmt = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit' });

const places = new PlaceList();
let solar = loadSolar();
let model = loadModel();
let place: Place = places.current ?? defaultPlace;
let weatherMap: WeatherMap | null = null;
let loadToken = 0;
let lastForecast: Forecast | null = null;
/** Modellvergleich für den Ort mit diesem Schlüssel (lat,lon); kommt nach der Vorhersage */
let comparison: { key: string; data: Comparison } | null = null;
const placeKey = () => `${place.lat.toFixed(2)},${place.lon.toFixed(2)}`;
const currentComparison = () => (comparison?.key === placeKey() ? comparison.data : null);

const CONFIDENCE_CLASS = { sicher: 'conf-sure', 'eher sicher': 'conf-likely', unsicher: 'conf-unsure' } as const;

const round = (n: number) => Math.round(n);
const fmt1 = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });

function renderCurrent(f: Forecast): void {
  const c = f.current;
  const w = describeWeather(c.weatherCode, c.isDay);
  $('#current-body').innerHTML = `
    <div class="now">
      <span class="now-icon" role="img" aria-label="${w.text}">${w.icon}</span>
      <div>
        <div class="now-temp">${round(c.temperature)}°</div>
        <div class="now-text">${w.text}</div>
      </div>
    </div>
    <dl class="facts">
      <div><dt>Gefühlt</dt><dd>${c.apparentTemperature != null ? `${round(c.apparentTemperature)}°` : '–'}</dd></div>
      <div><dt>Wind</dt><dd>${round(c.windSpeed)} km/h ${compass(c.windDirection)}</dd></div>
      <div><dt>Böen</dt><dd>${c.windGusts != null ? `${round(c.windGusts)} km/h` : '–'}</dd></div>
      <div><dt>Niederschlag</dt><dd>${fmt1(c.precipitation)} mm</dd></div>
      ${
        f.solar[0]
          ? `<div><dt>Sonne</dt><dd>↑ ${f.solar[0].sunrise.slice(11, 16)} ↓ ${f.solar[0].sunset.slice(11, 16)}</dd></div>
      <div><dt>Sonnenstunden</dt><dd>${f.solar[0].sunshine != null ? `${fmt1(f.solar[0].sunshine / 3600)} h` : '–'}</dd></div>`
          : ''
      }
    </dl>
    <p class="muted small">Stand ${c.time.slice(11, 16)} Uhr Ortszeit · Modell: ${modelLabel()}</p>`;
  renderHourlyChart($('#hourly'), f.hourly, f.nowIndex);
}

/** Name des aktiven Modells für die Zeile unter dem aktuellen Wetter */
function modelLabel(): string {
  const m = modelInfo(model);
  return m.id === 'best_match' ? 'automatisch (in Deutschland DWD ICON)' : escapeHtml(m.label);
}

function renderDaily(f: Forecast): void {
  const today = f.daily[0]?.date;
  $('#daily').innerHTML = f.daily
    .map((d, i) => {
      const date = new Date(`${d.date}T12:00:00`);
      const sun = f.solar[i];
      const w = describeWeather(d.weatherCode);
      const prob = d.precipitationProbability ?? null;
      const agreement = currentComparison()?.days.get(d.date);
      const detail = agreement ? describeDay(agreement) : '';
      return `<li class="day">
        <span class="day-name"><strong>${d.date === today ? 'Heute' : weekdayFmt.format(date)}</strong>
          <small class="muted">${dayFmt.format(date)}</small>${
            agreement
              ? `<small class="day-conf ${CONFIDENCE_CLASS[agreement.confidence]}" title="${detail}">${agreement.confidence}<span class="sr-only">: ${detail}</span></small>`
              : ''
          }</span>
        <span class="day-icon" role="img" aria-label="${w.text}" title="${w.text}">${w.icon}</span>
        <span class="day-temp"><span class="tmin">${round(d.tempMin)}°</span><span class="tmax">${round(d.tempMax)}°</span>${
          sun?.sunshine != null ? `<span class="day-sun" title="Sonnenstunden">☀ ${fmt1(sun.sunshine / 3600)} h</span>` : ''
        }</span>
        <span class="day-rain">💧 ${fmt1(d.precipitationSum)} mm${prob !== null ? ` · ${prob} %` : ''}</span>
        <span class="day-wind">💨 ${round(d.windSpeedMax)} km/h ${compass(d.windDirection)}</span>
      </li>`;
    })
    .join('');
  // Manche Modelle rechnen weniger als 7 Tage voraus (z. B. Météo-France etwa 4 Tage).
  const n = f.daily.length;
  $('#daily-title').textContent = n === 1 ? '1 Tag' : `${Math.min(n, 7)} Tage`;
  if (n > 0 && n < 7) {
    $('#daily').insertAdjacentHTML(
      'beforeend',
      `<li class="muted small day-note">${escapeHtml(modelInfo(model).label)} rechnet nur ${n === 1 ? 'einen Tag' : `${n} Tage`} voraus.</li>`,
    );
  }
}

async function showForecast(): Promise<void> {
  const token = ++loadToken;
  const err = $('#forecast-error');
  err.hidden = true;
  try {
    const f = await loadForecast(place.lat, place.lon, solar, model);
    if (token !== loadToken) return;
    lastForecast = f;
    renderCurrent(f);
    renderDaily(f);
    renderTemperatureDetail($('#panel-temp'), f.hourlyDetail, f.nowIndex, currentComparison()?.hours);
    renderRainDetail($('#panel-rain'), f.hourlyDetail, f.nowIndex);
    renderSolar($('#solar-content'), f, solar);
    // Modellvergleich erst danach im Hintergrund, damit die Vorhersage nicht darauf wartet
    void showComparison(token, f);
  } catch (e) {
    if (token !== loadToken) return;
    const msg = (e as Error).message;
    err.textContent =
      msg === NO_MODEL_DATA
        ? `${msg} Bitte in den Einstellungen ein anderes Modell wählen.`
        : `Vorhersage nicht verfügbar: ${msg} Bitte später erneut versuchen.`;
    err.hidden = false;
    $('#current-body').innerHTML = '';
    $('#hourly').replaceChildren();
    $('#daily').innerHTML = '<li class="muted">Keine Daten.</li>';
    for (const id of ['#panel-temp', '#panel-rain', '#solar-content']) {
      $(id).innerHTML = '<p class="error">Stundenvorhersage nicht verfügbar.</p>';
    }
  }
}

/**
 * Lädt den Modellvergleich und ergänzt die 7-Tage-Liste und das Band im Tab „Temperatur“.
 * Schlägt die Abfrage fehl, bleibt alles wie es ist – der Vergleich ist nur eine Zugabe.
 */
async function showComparison(token: number, f: Forecast): Promise<void> {
  const key = placeKey();
  let data: Comparison;
  try {
    data = await loadComparison(place.lat, place.lon);
  } catch {
    return;
  }
  if (token !== loadToken || key !== placeKey()) return;
  comparison = { key, data };
  renderDaily(f);
  renderTemperatureDetail($('#panel-temp'), f.hourlyDetail, f.nowIndex, data.hours);
}

/** Zeigt den aktuell gewählten Ort an; ohne gespeicherte Orte den Standardort. */
function showPlace(direction = 0): void {
  place = places.current ?? defaultPlace;
  syncWidgetPlace(place, model);
  syncAlertPlaces(places.places);
  renderPlaceTrack();
  $('#topbar-place').textContent = place.name;
  $('#remove-place').hidden = places.length === 0;
  renderDots();
  weatherMap?.setLocation(place.lat, place.lon);
  if (direction) slideIn(direction);
  void showForecast();
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Ortsnamen als Streifen [vorheriger | aktueller | nächster]. Beim Wischen folgt der Streifen dem
 * Finger, sodass der Nachbarort von der Seite hereingleitet.
 */
function renderPlaceTrack(): void {
  const track = $('#place-track');
  const n = places.length;
  const at = (offset: number) => (n > 1 ? places.places[(places.index + offset + n) % n] : null);
  const slide = (p: Place | null, current: boolean) =>
    `<div class="place-slide"${current ? '' : ' aria-hidden="true"'}>${
      p
        ? `<${current ? 'h2 id="place-name"' : 'span class="place-name"'}>${escapeHtml(p.name)}</${current ? 'h2' : 'span'}>
           <span class="muted place-detail">${escapeHtml(p.detail ?? '')}</span>`
        : ''
    }</div>`;
  track.innerHTML = slide(at(-1), false) + slide(place, true) + slide(at(1), false);
  setTrack(0, false);
}

/**
 * Inhalte aller Karten, die zum gewählten Ort gehören. Sie folgen beim Wischen dem Finger, damit man
 * auch weiter unten auf der Seite sieht, dass die Geste ankommt. Die Kartenrahmen bleiben stehen.
 */
const PLACE_CONTENT = '#current-body, #hourly, .radar-card > :not(.sr-only), #daily-card > *';

/** Verschiebt den Namensstreifen und die Karteninhalte um dx Pixel aus der Mittelstellung. */
function setTrack(dx: number, animate: boolean): void {
  const track = $('#place-track');
  track.style.transition = animate ? 'transform 0.22s ease-out' : 'none';
  track.style.transform = `translateX(calc(-100% / 3 + ${dx}px))`;
  for (const el of document.querySelectorAll<HTMLElement>(PLACE_CONTENT)) {
    el.style.transition = animate ? 'transform 0.22s ease-out, opacity 0.22s' : 'none';
    el.style.transform = dx ? `translateX(${dx * 0.35}px)` : '';
    el.style.opacity = dx ? String(Math.max(0.3, 1 - Math.abs(dx) / 400)) : '';
  }
}

function renderDots(): void {
  const box = $('#place-dots');
  box.hidden = places.length < 2;
  box.replaceChildren(
    ...places.places.map((p, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'dot';
      dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-selected', String(i === places.index));
      dot.setAttribute('aria-label', p.name);
      dot.title = p.name;
      dot.addEventListener('click', () => switchTo(i));
      return dot;
    }),
  );
}

/**
 * Zeigt den Ortsnamen in der Kopfzeile, sobald der Name in der ersten Karte unter der Kopfzeile
 * verschwunden ist. So weiß man an jeder Scrollposition, welchen Ort man gerade anschaut.
 */
function setupStickyPlace(): void {
  const topbar = $('.topbar');
  const label = $('#topbar-place');
  const name = $('.place');
  let queued = false;
  const update = () => {
    queued = false;
    const hidden = name.getBoundingClientRect().bottom <= topbar.getBoundingClientRect().bottom;
    if (label.hidden === hidden) {
      label.hidden = !hidden;
      topbar.classList.toggle('show-place', hidden);
    }
  };
  const schedule = () => {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(update);
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  update();
}

let switching = false;

/** Wechselt zu einem anderen Ort; Nachbarorte gleiten dabei sichtbar herein. */
function switchTo(index: number, direction = Math.sign(index - places.index)): void {
  if (places.length < 2 || switching) return;
  const n = places.length;
  const target = ((index % n) + n) % n;
  if (target === places.index) return;
  const adjacent = target === (places.index + direction + n) % n;
  if (!adjacent) {
    places.select(target);
    showPlace(direction || 1);
    return;
  }
  // Streifen bis zum Nachbarn weiterschieben, danach neu aufbauen
  switching = true;
  const width = $('.place-viewport').clientWidth;
  setTrack(-direction * width, true);
  window.setTimeout(() => {
    switching = false;
    places.select(target);
    showPlace(direction);
  }, 220);
}

function slideIn(direction: number): void {
  for (const el of document.querySelectorAll<HTMLElement>(`${PLACE_CONTENT}, #topbar-place`)) {
    el.classList.remove('slide-left', 'slide-right');
    void el.offsetWidth; // Animation neu starten
    el.classList.add(direction > 0 ? 'slide-left' : 'slide-right');
  }
}

/** Wischen nach links/rechts wechselt den Ort – außer auf Karte, Zeitleiste und scrollbaren Diagrammen. */
function setupSwipe(): void {
  const area = document.querySelector('main')!;
  const ignore = '.map-wrap, .timeline, .dc-scroll, .tabs, input, select, .hourly';
  let start: { x: number; y: number; t: number } | null = null;
  let mode: 'undecided' | 'horizontal' | 'vertical' = 'undecided';
  let dx = 0;

  area.addEventListener(
    'touchstart',
    (e) => {
      const ok = e.touches.length === 1 && !switching && !(e.target as Element).closest(ignore);
      start = ok ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() } : null;
      mode = 'undecided';
      dx = 0;
    },
    { passive: true },
  );
  area.addEventListener(
    'touchmove',
    (e) => {
      if (!start || e.touches.length !== 1) return;
      const t = e.touches[0];
      const mx = t.clientX - start.x;
      const my = t.clientY - start.y;
      if (mode === 'undecided') {
        if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
        mode = Math.abs(mx) > Math.abs(my) ? 'horizontal' : 'vertical';
      }
      if (mode !== 'horizontal') return;
      e.preventDefault(); // Seite nicht gleichzeitig scrollen
      // Mit nur einem Ort federt der Streifen lediglich etwas nach
      dx = places.length > 1 ? mx : mx * 0.25;
      setTrack(dx, false);
    },
    { passive: false },
  );
  const end = () => {
    if (!start || mode !== 'horizontal') {
      start = null;
      return;
    }
    const width = $('.place-viewport').clientWidth;
    const velocity = Math.abs(dx) / Math.max(1, Date.now() - start.t);
    start = null;
    if (places.length > 1 && (Math.abs(dx) > width * 0.3 || (Math.abs(dx) > 40 && velocity > 0.5))) {
      // Nach links wischen = nächster Ort
      const direction = dx < 0 ? 1 : -1;
      switchTo(places.index + direction, direction);
    } else {
      setTrack(0, true);
    }
  };
  area.addEventListener('touchend', end, { passive: true });
  area.addEventListener('touchcancel', end, { passive: true });

  $('#place-dots').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') switchTo(places.index + 1, 1);
    if (e.key === 'ArrowLeft') switchTo(places.index - 1, -1);
  });
  $('#remove-place').addEventListener('click', () => {
    if (!confirm(`„${place.name}“ aus der Liste entfernen?`)) return;
    places.removeCurrent();
    showPlace();
  });
}

function setupSearch(): () => void {
  const input = $<HTMLInputElement>('#search');
  const list = $<HTMLUListElement>('#search-results');
  let timer: number | undefined;
  let ctrl: AbortController | null = null;
  let results: Place[] = [];

  const panel = $<HTMLFormElement>('#search-panel');
  const addBtn = $<HTMLButtonElement>('#add-place');
  const close = () => {
    list.hidden = true;
    list.replaceChildren();
  };
  const closePanel = () => {
    close();
    input.value = '';
    panel.hidden = true;
    addBtn.setAttribute('aria-expanded', 'false');
  };
  const openPanel = () => {
    panel.hidden = false;
    addBtn.setAttribute('aria-expanded', 'true');
    input.focus();
  };
  const choose = (p: Place) => {
    closePanel();
    input.blur();
    places.add(p);
    showPlace(1);
  };
  addBtn.addEventListener('click', () => (panel.hidden ? openPanel() : closePanel()));
  $('#search-close').addEventListener('click', closePanel);

  input.addEventListener('input', () => {
    window.clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) return close();
    timer = window.setTimeout(async () => {
      ctrl?.abort();
      ctrl = new AbortController();
      try {
        results = await searchPlaces(q, ctrl.signal);
        list.replaceChildren(
          ...(results.length
            ? results.map((p) => {
                const li = document.createElement('li');
                li.setAttribute('role', 'option');
                li.tabIndex = 0;
                li.innerHTML = `<strong></strong> <small class="muted"></small>`;
                li.querySelector('strong')!.textContent = p.name;
                li.querySelector('small')!.textContent = p.detail ?? '';
                li.addEventListener('click', () => choose(p));
                li.addEventListener('keydown', (e) => e.key === 'Enter' && choose(p));
                return li;
              })
            : [Object.assign(document.createElement('li'), { className: 'muted', textContent: 'Kein Ort gefunden.' })]),
        );
        list.hidden = false;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        list.replaceChildren(
          Object.assign(document.createElement('li'), {
            className: 'error',
            textContent: `Ortssuche nicht verfügbar: ${(e as Error).message}`,
          }),
        );
        list.hidden = false;
      }
    }, 300);
  });
  input.closest('form')!.addEventListener('submit', (e) => {
    e.preventDefault();
    if (results[0]) choose(results[0]);
  });
  input.addEventListener('keydown', (e) => e.key === 'Escape' && closePanel());
  document.addEventListener('click', (e) => {
    if (!(e.target as Element).closest('.topbar')) closePanel();
  });

  return openPanel;
}

const TAB_KEY = 'onlyweather.tab';

function setupTabs(): void {
  const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.tabs [role="tab"]'));
  const select = (tab: HTMLButtonElement, focus = false) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      $(`#${t.getAttribute('aria-controls')}`).hidden = !on;
    }
    if (focus) tab.focus();
    if (tab.id === 'tab-radar') weatherMap?.invalidateSize();
    else scrollToNow($(`#${tab.getAttribute('aria-controls')}`));
    try {
      localStorage.setItem(TAB_KEY, tab.id);
    } catch {
      // ohne Speicher startet die App immer mit dem Radar
    }
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (step) select(tabs[(i + step + tabs.length) % tabs.length], true);
    });
  });
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(TAB_KEY);
  } catch {
    // ignorieren
  }
  const initial = tabs.find((t) => t.id === saved);
  if (initial) select(initial);
}

function setupLegend(): void {
  const KEY = 'onlyweather.legendOpen';
  const box = $<HTMLDetailsElement>('#legend-box');
  try {
    box.open = localStorage.getItem(KEY) === '1';
  } catch {
    // ignorieren
  }
  box.addEventListener('toggle', () => {
    try {
      localStorage.setItem(KEY, box.open ? '1' : '0');
    } catch {
      // ignorieren
    }
  });
}

/** Auswahl des Vorhersagemodells in den Einstellungen; ein Wechsel lädt die Vorhersage sofort neu. */
function setupModelForm(): void {
  const select = $<HTMLSelectElement>('#model-select');
  const note = $('#model-note');
  for (const m of FORECAST_MODELS) select.add(new Option(m.label, m.id));
  const fill = () => {
    select.value = model;
    note.textContent = modelInfo(model).note;
  };
  fill();
  select.addEventListener('change', () => {
    if (!isModel(select.value) || select.value === model) return;
    model = select.value;
    saveModel(model);
    fill();
    syncWidgetPlace(place, model);
    void showForecast();
  });
}

function setupSolarForm(): void {
  const dir = $<HTMLSelectElement>('#solar-dir');
  const bearing = $<HTMLInputElement>('#solar-bearing');
  const tilt = $<HTMLInputElement>('#solar-tilt');
  const kwp = $<HTMLInputElement>('#solar-kwp');
  dir.innerHTML =
    DIRECTIONS.map((d) => `<option value="${d.bearing}">${d.label} (${d.bearing}°)</option>`).join('') +
    '<option value="custom">Andere …</option>';
  const fill = () => {
    dir.value = DIRECTIONS.some((d) => d.bearing === solar.bearing) ? String(solar.bearing) : 'custom';
    bearing.value = String(solar.bearing);
    tilt.value = String(solar.tilt);
    kwp.value = solar.kwp != null ? solar.kwp.toLocaleString('de-DE') : '';
  };
  fill();
  let timer: number | undefined;
  const apply = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      const next = normalizeSolar({
        tilt: tilt.valueAsNumber,
        bearing: bearing.valueAsNumber,
        kwp: kwp.value.trim() ? Number(kwp.value.replace(',', '.')) : null,
      });
      if (JSON.stringify(next) === JSON.stringify(solar)) return;
      solar = next;
      saveSolar(solar);
      void showForecast();
    }, 500);
  };
  dir.addEventListener('change', () => {
    if (dir.value !== 'custom') bearing.value = dir.value;
    else bearing.focus();
    apply();
  });
  bearing.addEventListener('input', () => {
    const b = bearing.valueAsNumber;
    dir.value = DIRECTIONS.some((d) => d.bearing === b) ? String(b) : 'custom';
    apply();
  });
  tilt.addEventListener('input', apply);
  kwp.addEventListener('input', apply);
  // Ungültige Eingaben beim Verlassen des Felds auf die gespeicherten Werte zurücksetzen
  for (const input of [bearing, tilt, kwp]) input.addEventListener('blur', () => window.setTimeout(fill, 600));
}

function init(): void {
  // Vor allem anderen: erkennt bisherige Nutzer an dem, was die App schon gespeichert hat.
  const whatsNew = pendingWhatsNew();
  setupModelForm();
  setupSolarForm();
  const openSearch = setupSearch();
  setupLegend();
  setupSwipe();
  setupStickyPlace();
  const refreshAlerts = initAlertSettings(() => places.places);
  const openSettings = setupSettingsPage(() => refreshAlerts?.());
  $('#solar-open-settings').addEventListener('click', () => openSettings('#solar-section'));
  const firstVisit = places.length === 0;
  try {
    weatherMap = new WeatherMap($('#map'), place.lat, place.lon);
    void weatherMap.start();
  } catch (e) {
    const box = $('#map-error');
    box.textContent = `Karte konnte nicht initialisiert werden: ${(e as Error).message}`;
    box.hidden = false;
  }
  setupTabs();
  showPlace();
  // Erster Besuch ohne gespeicherten Ort: gleich die Ortssuche öffnen; bis dahin zeigt die App Berlin
  // (ungespeichert).
  if (firstVisit) openSearch();
  // Vorhersage regelmäßig auffrischen (Cache sorgt für max. eine Abfrage pro 10 Minuten).
  window.setInterval(() => void showForecast(), 10 * 60 * 1000);
  let resizeTimer: number | undefined;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => lastForecast && renderHourlyChart($('#hourly'), lastForecast.hourly, lastForecast.nowIndex), 200);
  });
  // Nach einem Update einmal „Neu in Version …“ zeigen (Texte: src/changelog.json).
  if (whatsNew) showWhatsNew(whatsNew, __APP_VERSION__);
}

init();
