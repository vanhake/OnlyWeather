import type { HourSpread } from './compare';
import type { Hour } from './forecast';
import { describeWeather } from './weathercodes';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Breite einer Stundenspalte in px – Diagramm und Werteleiste teilen sich dieses Raster. */
export const COL = 46;

const weekdayFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'short' });
const fmt1 = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 });

export function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  parent?: Element,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  parent?.appendChild(node);
  return node;
}

const hourOf = (h: Hour) => Number(h.time.slice(11, 13));
const dayName = (h: Hour) => weekdayFmt.format(new Date(`${h.time.slice(0, 10)}T12:00:00`));
const when = (h: Hour, first: Hour) =>
  `${h.time.slice(0, 10) === first.time.slice(0, 10) ? '' : `${dayName(h)} `}${h.time.slice(11, 13)} Uhr`;

export function cx(i: number): number {
  return COL * (i + 0.5);
}

/** Bar mit 4px abgerundeter Oberkante, an der Grundlinie verankert. */
export function barPath(x: number, base: number, w: number, h: number): string {
  const y = base - h;
  const r = Math.min(4, w / 2, h);
  return `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${base}Z`;
}

/** Tagestrenner (Mitternacht) mit Wochentag über dem Diagramm. */
export function dayMarkers(svg: SVGSVGElement, hours: Hour[], top: number, bottom: number): void {
  hours.forEach((h, i) => {
    if (i === 0 || hourOf(h) !== 0) return;
    const x = COL * i;
    el('line', { x1: x, x2: x, y1: top - 14, y2: bottom, class: 'dc-day-line' }, svg);
    el('text', { x: x + 4, y: top - 4, class: 'dc-day-label' }, svg).textContent = dayName(h);
  });
}

/** Hover/Tippen: Spalte im Diagramm und in der Werteleiste hervorheben. */
export function attachHover(scroller: HTMLElement, svg: SVGSVGElement, strip: HTMLElement, height: number, n: number): void {
  const band = el('rect', { x: 0, y: 0, width: COL, height, class: 'dc-hover', visibility: 'hidden' }, svg);
  svg.insertBefore(band, svg.firstChild);
  let active: Element | null = null;
  const select = (clientX: number) => {
    const box = svg.getBoundingClientRect();
    const i = Math.max(0, Math.min(n - 1, Math.floor((clientX - box.left) / COL)));
    band.setAttribute('x', String(COL * i));
    band.setAttribute('visibility', 'visible');
    active?.classList.remove('active');
    active = strip.children[i] ?? null;
    active?.classList.add('active');
  };
  const clear = () => {
    band.setAttribute('visibility', 'hidden');
    active?.classList.remove('active');
    active = null;
  };
  scroller.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && select(e.clientX));
  scroller.addEventListener('pointerdown', (e) => select(e.clientX));
  scroller.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && clear());
}

/** Vergangene Stunden (vor nowIndex) hinterlegen und „Jetzt“ als Linie markieren. */
export function pastMarker(svg: SVGSVGElement, nowIndex: number, top: number, bottom: number): void {
  if (nowIndex <= 0) return;
  el('rect', { x: 0, y: top, width: COL * nowIndex, height: bottom - top, class: 'dc-past' }, svg);
  el('line', { x1: COL * nowIndex, x2: COL * nowIndex, y1: top - 14, y2: bottom, class: 'dc-now' }, svg);
}

/** CSS-Klassen einer Stundenzelle der Werteleiste. */
export function cellClass(h: Hour, i: number, nowIndex: number): string {
  return `dc-cell${hourOf(h) === 0 && i > 0 ? ' dc-cell-day' : ''}${i < nowIndex ? ' dc-cell-past' : ''}`;
}

/** Beschriftung der Stundenzelle: „Jetzt“ für die aktuelle Stunde, sonst die Uhrzeit. */
export function cellTime(h: Hour, i: number, nowIndex: number): string {
  return i === nowIndex ? 'Jetzt' : h.time.slice(11, 13);
}

/**
 * Scrollt neu gezeichnete Stundenleisten so, dass „Jetzt“ links (mit einer Stunde Vorlauf) steht.
 * Leisten in verborgenen Tabs haben noch keine Breite; sie werden beim nächsten Aufruf positioniert.
 */
export function scrollToNow(container: ParentNode): void {
  for (const s of container.querySelectorAll<HTMLElement>('.dc-scroll[data-now]')) {
    if (s.clientWidth === 0) continue;
    s.scrollLeft = Math.max(0, (Number(s.dataset.now) - 1) * COL);
    delete s.dataset.now;
  }
}

export function stat(label: string, value: string, sub = ''): string {
  return `<div class="dc-stat"><span class="dc-stat-label">${label}</span><strong>${value}</strong>${
    sub ? `<span class="dc-stat-sub">${sub}</span>` : ''
  }</div>`;
}

export function frame(container: HTMLElement, summary: string, legend: string, n: number, nowIndex = 0) {
  container.innerHTML = `
    <div class="dc-stats">${summary}</div>
    ${legend ? `<div class="dc-legend">${legend}</div>` : ''}
    <div class="dc-scroll" tabindex="0" data-now="${nowIndex}" aria-label="Stundenwerte, seitlich scrollbar">
      <div class="dc-inner" style="width:${n * COL}px"></div>
    </div>`;
  const scroller = container.querySelector<HTMLElement>('.dc-scroll')!;
  const inner = container.querySelector<HTMLElement>('.dc-inner')!;
  const strip = document.createElement('div');
  strip.className = 'dc-strip';
  strip.style.gridTemplateColumns = `repeat(${n}, ${COL}px)`;
  // Erst nach dem Einhängen von Diagramm und Leiste scrollbar; sichtbar ist der Tab evtl. erst später.
  requestAnimationFrame(() => scrollToNow(container));
  return { scroller, inner, strip };
}

// ---- Temperatur --------------------------------------------------------------------------

/**
 * @param spread optional: Temperaturspanne mehrerer Vorhersagemodelle je Stunde (Schlüssel: Ortszeit).
 *   Erscheint als Band hinter der Linie: schmal = Modelle einig, breit = Vorhersage unsicher.
 */
export function renderTemperatureDetail(
  container: HTMLElement,
  hours: Hour[],
  nowIndex = 0,
  spread?: Map<string, HourSpread>,
): void {
  if (hours.length < 2) {
    container.innerHTML = '<p class="muted">Keine Stundenwerte verfügbar.</p>';
    return;
  }
  const n = hours.length;
  const first = hours[0];
  const temps = hours.map((h) => h.temperature);
  const feels = hours.map((h) => h.apparentTemperature);
  // Nicht jedes Modell liefert die gefühlte Temperatur
  const known = (vals: (number | null)[]) => vals.filter((v): v is number => v != null);
  const hasFeels = known(feels).length > 0;
  const iMax = temps.indexOf(Math.max(...temps));
  const iMin = temps.indexOf(Math.min(...temps));
  const band = hours.map((h) => spread?.get(h.time) ?? null);
  const bandAhead = band.slice(nowIndex).filter((b): b is HourSpread => b != null);
  const hasBand = bandAhead.length > 0;
  // Kennzahlen blicken nach vorn (ab jetzt); das Diagramm zeigt zusätzlich den bisherigen Tag.
  const ahead = temps.slice(nowIndex);
  const feelsAhead = known(feels.slice(nowIndex));
  const jMax = nowIndex + ahead.indexOf(Math.max(...ahead));
  const jMin = nowIndex + ahead.indexOf(Math.min(...ahead));

  const summary =
    stat('Höchstwert', `${Math.round(temps[jMax])}°`, when(hours[jMax], first)) +
    stat('Tiefstwert', `${Math.round(temps[jMin])}°`, when(hours[jMin], first)) +
    (feelsAhead.length
      ? stat(
          'Gefühlt',
          `${Math.round(Math.min(...feelsAhead))}° bis ${Math.round(Math.max(...feelsAhead))}°`,
          `nächste ${ahead.length} h`,
        )
      : '') +
    (hasBand
      ? stat(
          'Modelle',
          `bis ${fmt1(Math.max(...bandAhead.map((b) => b.max - b.min)))}°`,
          'liegen auseinander',
        )
      : '');
  const legend = `<span class="dc-key"><i class="dc-swatch dc-swatch-temp"></i>Temperatur</span>${
    hasFeels ? '\n    <span class="dc-key"><i class="dc-swatch dc-swatch-feels"></i>Gefühlt</span>' : ''
  }${
    hasBand
      ? '\n    <span class="dc-key" title="Spanne von fünf Vorhersagemodellen: schmal = sicher, breit = unsicher"><i class="dc-swatch dc-swatch-band"></i>Modellspanne</span>'
      : ''
  }`;
  const { scroller, inner, strip } = frame(container, summary, legend, n, nowIndex);

  const W = n * COL;
  const top = 24;
  const plotH = 120;
  const H = top + plotH + 10;
  const bandKnown = band.filter((b): b is HourSpread => b != null);
  let lo = Math.min(...temps, ...known(feels), ...bandKnown.map((b) => b.min));
  let hi = Math.max(...temps, ...known(feels), ...bandKnown.map((b) => b.max));
  if (hi - lo < 6) {
    const mid = (hi + lo) / 2;
    lo = mid - 3;
    hi = mid + 3;
  }
  const y = (t: number) => top + plotH - ((t - lo) / (hi - lo)) * plotH;

  const svg = el('svg', {
    width: W,
    height: H,
    viewBox: `0 0 ${W} ${H}`,
    class: 'dc-svg',
    role: 'img',
    'aria-label': `Temperaturverlauf ab heute 0 Uhr, ${n - nowIndex} Stunden ab jetzt`,
  });
  pastMarker(svg, nowIndex, top, top + plotH);
  // Dezente Hilfslinie bei 0 °C, wenn Frost im Bereich liegt
  if (lo < 0 && hi > 0) {
    el('line', { x1: 0, x2: W, y1: y(0), y2: y(0), class: 'dc-zero' }, svg);
    el('text', { x: 4, y: y(0) - 3, class: 'dc-axis' }, svg).textContent = '0°';
  }
  dayMarkers(svg, hours, top, top + plotH);
  // Modellspanne als Fläche hinter den Linien; Stunden ohne Vergleich unterbrechen das Band
  let run: { i: number; b: HourSpread }[] = [];
  const drawBand = () => {
    if (run.length > 1) {
      const upper = run.map(({ i, b }) => `${cx(i).toFixed(1)},${y(b.max).toFixed(1)}`);
      const lower = run.map(({ i, b }) => `${cx(i).toFixed(1)},${y(b.min).toFixed(1)}`).reverse();
      el('polygon', { points: [...upper, ...lower].join(' '), class: 'dc-band' }, svg);
    }
    run = [];
  };
  band.forEach((b, i) => (b ? run.push({ i, b }) : drawBand()));
  drawBand();
  const line = (vals: number[]) => vals.map((v, i) => `${cx(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  // Gefühlte Temperatur als Linienstücke, damit Lücken ohne Wert nicht überbrückt werden
  let piece: string[] = [];
  const flush = () => {
    if (piece.length > 1) el('polyline', { points: piece.join(' '), class: 'dc-line-feels' }, svg);
    piece = [];
  };
  feels.forEach((v, i) => (v == null ? flush() : piece.push(`${cx(i).toFixed(1)},${y(v).toFixed(1)}`)));
  flush();
  el('polyline', { points: line(temps), class: 'dc-line-temp' }, svg);
  for (const [i, dy] of [
    [iMax, -9],
    [iMin, 18],
  ] as const) {
    el('circle', { cx: cx(i), cy: y(temps[i]), r: 4, class: 'dc-dot-temp' }, svg);
    el('text', { x: cx(i), y: y(temps[i]) + dy, class: 'dc-value', 'text-anchor': 'middle' }, svg).textContent =
      `${Math.round(temps[i])}°`;
  }

  strip.innerHTML = hours
    .map((h, i) => {
      const w = describeWeather(h.weatherCode, h.isDay);
      return `<div class="${cellClass(h, i, nowIndex)}">
        <span class="dc-time">${cellTime(h, i, nowIndex)}</span>
        <span class="dc-icon" title="${w.text}" role="img" aria-label="${w.text}">${w.icon}</span>
        <strong>${Math.round(h.temperature)}°</strong>
        <span class="dc-feels">${h.apparentTemperature != null ? `${Math.round(h.apparentTemperature)}°` : '–'}</span>
      </div>`;
    })
    .join('');
  inner.append(svg, strip);
  attachHover(scroller, svg, strip, H, n);
}

// ---- Regen -------------------------------------------------------------------------------

export function renderRainDetail(container: HTMLElement, hours: Hour[], nowIndex = 0): void {
  if (hours.length < 2) {
    container.innerHTML = '<p class="muted">Keine Stundenwerte verfügbar.</p>';
    return;
  }
  const n = hours.length;
  const first = hours[0];
  const probs = hours.map((h) => h.precipitationProbability ?? 0);
  const amounts = hours.map((h) => h.precipitation);
  const sum = (from: number, to: number) => amounts.slice(from, to).reduce((a, b) => a + b, 0);
  // Kennzahlen blicken nach vorn (ab jetzt); das Diagramm zeigt zusätzlich den bisherigen Tag.
  const ahead = hours.slice(nowIndex);
  const aheadProbs = probs.slice(nowIndex);
  const hasProb = hours.some((h) => h.precipitationProbability != null);
  const iMaxProb = nowIndex + aheadProbs.indexOf(Math.max(...aheadProbs));
  const wetIdx = ahead.findIndex((h) => (h.precipitationProbability ?? 0) >= 50 || h.precipitation >= 0.2);
  const dryIdx = wetIdx === 0 ? ahead.findIndex((h) => (h.precipitationProbability ?? 0) < 30 && h.precipitation < 0.1) : -1;

  let outlook: string;
  let outlookSub: string;
  if (wetIdx < 0) {
    outlook = 'Trocken';
    outlookSub = `nächste ${ahead.length} h`;
  } else if (wetIdx === 0) {
    outlook = 'Nass';
    outlookSub = dryIdx > 0 ? `trocken ab ${when(ahead[dryIdx], first)}` : `anhaltend`;
  } else {
    outlook = `ab ${ahead[wetIdx].time.slice(11, 13)} Uhr`;
    outlookSub = `Regen erwartet${ahead[wetIdx].time.slice(0, 10) === first.time.slice(0, 10) ? '' : ` (${dayName(ahead[wetIdx])})`}`;
  }
  const summary =
    stat('Aussicht', outlook, outlookSub) +
    stat(
      'Menge 24 h',
      `${fmt1(sum(nowIndex, nowIndex + 24))} mm`,
      ahead.length > 24 ? `danach ${fmt1(sum(nowIndex + 24, n))} mm` : '',
    ) +
    (hasProb
      ? stat('Maximum', `${probs[iMaxProb]} %`, when(hours[iMaxProb], first))
      : stat('Maximum', '–', 'Wahrscheinlichkeit liefert dieses Modell nicht'));
  const { scroller, inner, strip } = frame(container, summary, '', n, nowIndex);

  const W = n * COL;
  const probTop = 34;
  const probH = 80;
  const amtTop = probTop + probH + 36;
  const amtH = 50;
  const H = amtTop + amtH + 6;
  const maxAmt = Math.max(1, ...amounts);
  const barW = COL - 8;

  const svg = el('svg', {
    width: W,
    height: H,
    viewBox: `0 0 ${W} ${H}`,
    class: 'dc-svg',
    role: 'img',
    'aria-label': `Regenwahrscheinlichkeit und Regenmenge ab heute 0 Uhr, ${n - nowIndex} Stunden ab jetzt`,
  });
  pastMarker(svg, nowIndex, probTop, amtTop + amtH);
  el('text', { x: 4, y: 12, class: 'dc-title' }, svg).textContent = hasProb
    ? 'Wahrscheinlichkeit %'
    : 'Wahrscheinlichkeit: liefert dieses Modell nicht';
  el('text', { x: 4, y: amtTop - 10, class: 'dc-title' }, svg).textContent = `Menge mm/h (Skala bis ${fmt1(maxAmt)})`;
  for (const p of [50, 100]) {
    const gy = probTop + probH - (p / 100) * probH;
    el('line', { x1: 0, x2: W, y1: gy, y2: gy, class: 'dc-grid' }, svg);
  }
  el('line', { x1: 0, x2: W, y1: probTop + probH, y2: probTop + probH, class: 'dc-base' }, svg);
  el('line', { x1: 0, x2: W, y1: amtTop + amtH, y2: amtTop + amtH, class: 'dc-base' }, svg);
  dayMarkers(svg, hours, probTop, amtTop + amtH);

  hours.forEach((_, i) => {
    const x = cx(i) - barW / 2;
    const p = probs[i];
    if (p > 0) el('path', { d: barPath(x, probTop + probH, barW, Math.max(1, (p / 100) * probH)), class: 'dc-bar-prob' }, svg);
    const a = amounts[i];
    if (a > 0) el('path', { d: barPath(x, amtTop + amtH, barW, Math.max(1, (a / maxAmt) * amtH)), class: 'dc-bar-amount' }, svg);
  });

  strip.innerHTML = hours
    .map(
      (h, i) => `<div class="${cellClass(h, i, nowIndex)}">
        <span class="dc-time">${cellTime(h, i, nowIndex)}</span>
        <strong>${h.precipitationProbability ?? '–'}%</strong>
        <span class="dc-amount">${h.precipitation > 0 ? fmt1(h.precipitation) : '0'}</span>
      </div>`,
    )
    .join('');
  inner.append(svg, strip);
  attachHover(scroller, svg, strip, H, n);
}
