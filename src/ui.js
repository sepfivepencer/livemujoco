// Small DOM helpers shared by lessons.
import { t, UI } from './i18n.js';

/** el('div.card', {onclick}, child, 'text') — tiny hyperscript. */
export function el(sel, attrs, ...children) {
  if (attrs == null || typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs)) {
    if (attrs != null) children.unshift(attrs);
    attrs = {};
  }
  const [tag, ...classes] = sel.split('.');
  const node = document.createElement(tag || 'div');
  if (classes.length) node.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'html') node.innerHTML = v;
    else if (k in node && k !== 'list') node[k] = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

/** A labelled range slider. Returns { node, input, get value, set value } */
export function slider({ label, min, max, step = 0.01, value, unit = '', digits = 2, help, onInput }) {
  const out = el('b');
  const input = el('input', { type: 'range', min, max, step, value, 'aria-label': label });
  const fmt = (v) => `${Number(v).toFixed(digits)}${unit}`;
  out.textContent = fmt(value);
  input.addEventListener('input', () => { out.textContent = fmt(input.value); onInput?.(Number(input.value)); });
  const node = el('div.slider', el('div.top', el('span', label), out), input, help && el('div.help', help));
  return {
    node, input,
    get value() { return Number(input.value); },
    set value(v) { input.value = v; out.textContent = fmt(v); },
  };
}

/** Learn-more card with collapsible HTML body. */
export function learnCard(html) {
  return el('details.card.learn', el('summary', t(UI.learnMore)), el('div.body', { html }));
}

/** Stepper bar showing lesson n out of total. */
export function stepper(n, total) {
  return el('div.stepper', Array.from({ length: total }, (_, i) => el('span', { className: i < n ? 'on' : '' })));
}

/** Rolling multi-series line chart drawn on a canvas. */
export class Chart {
  /**
   * @param {object} o { title, series: [{name, color}], window: seconds, min, max (fixed range or auto) }
   */
  constructor({ title = '', series, window = 10, min = null, max = null }) {
    this.series = series.map((s) => ({ ...s, pts: [] }));
    this.window = window;
    this.fixed = [min, max];
    this.canvas = el('canvas');
    this.node = el('div.chart',
      el('div.title', el('span', title), ...this.series.map((s) => el('span', el('i', { style: `background:${s.color}` }), s.name))),
      this.canvas);
  }

  push(time, ...values) {
    values.forEach((v, i) => {
      const pts = this.series[i].pts;
      if (pts.length && time < pts[pts.length - 1][0]) pts.length = 0; // time went backwards (reset)
      pts.push([time, v]);
      while (pts.length > 2 && pts[0][0] < time - this.window) pts.shift();
    });
  }

  clear() { this.series.forEach((s) => (s.pts.length = 0)); }

  draw() {
    const c = this.canvas, dpr = Math.min(devicePixelRatio, 2);
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    let tmax = -Infinity, lo = Infinity, hi = -Infinity;
    for (const s of this.series) for (const [tt, v] of s.pts) { if (!Number.isFinite(v)) continue; tmax = Math.max(tmax, tt); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (!isFinite(tmax)) return;
    if (this.fixed[0] != null) lo = this.fixed[0];
    if (this.fixed[1] != null) hi = this.fixed[1];
    if (hi - lo < 1e-6) { hi += 0.5; lo -= 0.5; }
    if (this.fixed[0] == null || this.fixed[1] == null) { const pad = (hi - lo) * 0.08; lo -= pad; hi += pad; }
    const tmin = tmax - this.window;
    const X = (tt) => ((tt - tmin) / this.window) * w;
    const Y = (v) => h - 14 - ((v - lo) / (hi - lo)) * (h - 20);
    const css = getComputedStyle(document.body);
    g.font = '11px ui-monospace, monospace';
    g.fillStyle = css.getPropertyValue('--mut');
    g.strokeStyle = css.getPropertyValue('--line');
    g.lineWidth = 1;
    // zero line + labels
    if (lo < 0 && hi > 0) { g.beginPath(); g.moveTo(0, Y(0)); g.lineTo(w, Y(0)); g.stroke(); }
    const fmt = (v) => (Math.abs(hi - lo) >= 20 ? v.toFixed(0) : Math.abs(hi - lo) >= 2 ? v.toFixed(1) : v.toFixed(2));
    g.fillText(fmt(hi), 4, 12);
    g.fillText(fmt(lo), 4, h - 2);
    for (const s of this.series) {
      g.strokeStyle = s.color;
      g.lineWidth = s.width ?? 2;
      g.setLineDash(s.dash ?? []);
      g.beginPath();
      let pen = false;
      for (const [tt, v] of s.pts) {
        if (!Number.isFinite(v)) { pen = false; continue; }
        if (pen) g.lineTo(X(tt), Y(v)); else g.moveTo(X(tt), Y(v));
        pen = true;
      }
      g.stroke();
    }
    g.setLineDash([]);
  }
}

// ---- Progress (saved in this browser) ----
const PKEY = 'livemujoco.progress';
function loadProgress() { try { return JSON.parse(localStorage.getItem(PKEY)) || {}; } catch { return {}; } }
export function getTasks(lesson) { return loadProgress()[lesson] || {}; }
export function setTask(lesson, task, done) {
  const p = loadProgress();
  p[lesson] = { ...(p[lesson] || {}), [task]: done };
  try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch { /* ignore */ }
  window.dispatchEvent(new Event('progress'));
}
export function lessonDone(lesson, total) {
  const done = Object.values(getTasks(lesson)).filter(Boolean).length;
  return total > 0 && done >= total;
}

/** "Try it" card with checkable tasks that are saved as progress. */
export function tryCard(lessonId, tasks) {
  const saved = getTasks(lessonId);
  return el('div.card.try',
    el('h3', t(UI.tryIt)),
    tasks.map((task, i) => el('label.check',
      el('input', { type: 'checkbox', checked: !!saved[i], onchange: (e) => setTask(lessonId, i, e.target.checked) }),
      el('span', { html: t(task) }))));
}
