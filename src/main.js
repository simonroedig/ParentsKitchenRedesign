import './styles.css';
import * as THREE from 'three';
import { MEASUREMENTS, STATUS, defaultMeasurementValues, measurementByKey } from './data/room.js';
import { PLAN_DEFAULTS, PLAN_LIMITS, recommendedWorktopHeight } from './data/standards.js';
import { QUESTIONS } from './data/questions.js';
import { STYLES, DEFAULT_STYLE } from './data/styles.js';
import { deriveRoom } from './model/derive.js';
import { buildVariant, VARIANT_META, VARIANT_ORDER } from './model/variants.js';
import { roomDims, layoutDims, roomLabels, roomAngles } from './model/annotate.js';
import { computeChecks } from './model/checks.js';
import { fmtLen, fmtShort, unitState, fmtArea } from './model/format.js';
import { Viewer, VIEWS } from './scene/viewer.js';
import { buildRoom, buildPlanCaps } from './scene/room.js';
import { buildFurniture } from './scene/furniture.js';
import { createRoomMaterials, createFurnitureMaterials, disposeMaterials } from './scene/materials.js';
import { WalkControls } from './scene/walk.js';
import { MeasureTool } from './scene/measure.js';
import { CHECK_COLORS } from './scene/annotations.js';

// ---------------------------------------------------------------------------
// Zustand (wird im Browser gespeichert)
// ---------------------------------------------------------------------------
const STORE_KEY = 'roedig-kueche-v1';
const stored = (() => {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch { return {}; }
})();

const DIM_CATS = [
  { id: 'raum', label: 'Raum', color: STATUS.gemessen.color },
  { id: 'fenster', label: 'Fenster', color: STATUS.abgeleitet.color },
  { id: 'rechts', label: 'Rechte Wand', color: STATUS.angenommen.color },
  { id: 'abstaende', label: 'Abstände & Wege', color: CHECK_COLORS.ok },
  { id: 'moebel', label: 'Schrankbreiten', color: STATUS.planung.color },
  { id: 'hoehen', label: 'Höhen', color: STATUS.planung.color },
  { id: 'zonen', label: 'Türen offen', color: '#2563eb' },
  { id: 'beschriftung', label: 'Beschriftung', color: '#7b746a' },
];
const DEFAULT_CATS = { raum: true, fenster: true, rechts: false, abstaende: true, moebel: false, hoehen: false, zonen: false, beschriftung: true };

const hashVariant = location.hash.replace('#', '').toLowerCase();
const state = {
  variant: VARIANT_ORDER.includes(hashVariant) ? hashVariant : (stored.variant || 'a'),
  edited: stored.edited || {},
  windowAnchor: stored.windowAnchor || 'links',
  plan: { ...PLAN_DEFAULTS, ...(stored.plan || {}) },
  style: STYLES[stored.style] ? stored.style : DEFAULT_STYLE,
  cats: { ...DEFAULT_CATS, ...(stored.cats || {}) },
  unit: stored.unit || 'cm',
  bodyHeights: stored.bodyHeights || [null, null],
  questionsDone: stored.questionsDone || {},
  showUppers: stored.showUppers ?? true,
  wallMode: stored.wallMode || 'auto',
  deco: stored.deco ?? true,
  dimsOn: stored.dimsOn ?? true,
  quality: 'standard',
};
unitState.unit = state.unit;

function save() {
  try {
    const { variant, edited, windowAnchor, plan, style, cats, unit, bodyHeights, questionsDone, showUppers, wallMode, deco, dimsOn } = state;
    localStorage.setItem(STORE_KEY, JSON.stringify({ variant, edited, windowAnchor, plan, style, cats, unit, bodyHeights, questionsDone, showUppers, wallMode, deco, dimsOn }));
  } catch { /* privater Modus o. ä. */ }
}

const values = () => ({ ...defaultMeasurementValues(), ...state.edited });
const statusOf = (k) => (state.edited[k] != null ? 'gemessen' : measurementByKey(k)?.status || 'angenommen');

// ---------------------------------------------------------------------------
// Viewer
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const viewer = new Viewer($('canvasHost'));
viewer.walk = new WalkControls(viewer);
viewer.setWallMode(state.wallMode);
const measure = new MeasureTool(viewer, renderMeasureHint);
const roomMats = createRoomMaterials();
let furnMats = null;
let furnStyleId = null;
let R = null;
let L = null;
let checks = null;
let selected = null;

/** Hauptschalter „Maße“ + Einzelgruppen */
function applyDimVisibility() {
  for (const c of DIM_CATS) viewer.annotations.setVisible(c.id, state.dimsOn && !!state.cats[c.id]);
  $('btnDims').classList.toggle('active', state.dimsOn);
  viewer.requestRender();
}
applyDimVisibility();
viewer.annotations.setVisible('auswahl', true);
viewer.annotations.setVisible('messen', true);
viewer.annotations.onLabelClick = (spec, el) => {
  toast(el.dataset.tip || spec.label || '');
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1200);
};

function rebuildAll() {
  R = deriveRoom(values(), statusOf, { windowAnchor: state.windowAnchor });
  viewer.planCapsBuilder = (cut) => buildPlanCaps(R, cut);
  viewer.setRoom(R, buildRoom(R, roomMats));
  rebuildLayout();
}

function ensureMaterials() {
  const sid = L.styleOverride || state.style;
  if (sid !== furnStyleId) {
    if (furnMats) disposeMaterials(furnMats);
    furnMats = createFurnitureMaterials(sid);
    furnStyleId = sid;
  }
}

function rebuildLayout() {
  L = buildVariant(state.variant, R, state.plan);
  viewer.layoutP = L.P;
  ensureMaterials();
  const f = buildFurniture(L, furnMats, { showUppers: state.showUppers, lights: true, deco: state.deco });
  viewer.setFurniture(f);
  viewer.walk.obstacles = L.obstacles();
  checks = computeChecks(L, { bodyHeights: state.bodyHeights.filter(Boolean) });
  buildAnnotations();
  viewer.refreshPlanCaps();
  closeInfo();
  renderAllPanels();
  viewer.requestRender();
}

function buildAnnotations() {
  const ann = viewer.annotations;
  ann.clear(DIM_CATS.map((c) => c.id));
  for (const d of roomDims(R, statusOf)) ann.addDim(d);
  for (const a of roomAngles(R)) ann.addAngle(a);
  // Unsicherheitsbereich Fenster
  if (R.win.conflict) {
    const d = Math.abs(R.win.diff);
    const band = (x0, x1) => ann.addUncertainty({ x0, x1, y0: R.win.y0, y1: R.win.y1, z: 0.006, label: `± ${fmtShort(d)} unklar` }, 'fenster');
    if (R.anchor === 'links') band(R.win.x1, Math.min(R.W, R.win.x1 + d));
    else if (R.anchor === 'rechts') band(Math.max(0, R.win.x0 - d), R.win.x0);
    else { band(R.win.x0 - d / 2, R.win.x0); band(R.win.x1, R.win.x1 + d / 2); }
  }
  for (const d of layoutDims(L)) ann.addDim(d);
  for (const c of checks.items) {
    if (!c.dim) continue;
    ann.addDim({ cat: 'abstaende', ...c.dim, value: c.value, status: c.status, color: CHECK_COLORS[c.status], label: c.title, strong: c.status !== 'ok' });
  }
  for (const z of checks.zones) ann.addZone(z, 'zonen');
  for (const l of roomLabels(R)) ann.addLabel({ ...l, cat: 'beschriftung' });
  viewer.requestRender();
}

// ---------------------------------------------------------------------------
// UI-Helfer
// ---------------------------------------------------------------------------
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) {
        if (sk.startsWith('--')) el.style.setProperty(sk, sv);
        else el.style[sk] = sv;
      }
    }
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** Inhalt ersetzen (null/false-Einträge werden ignoriert) */
function fill(el, ...nodes) {
  el.replaceChildren(...nodes.flat().filter((n) => n != null && n !== false));
}

let toastTimer = null;
function toast(msg, ms = 3200) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = h('textarea', { style: { position: 'fixed', opacity: '0' } }, text);
    document.body.append(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

function download(name, blob) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

const ICONS = {
  uebersicht: '<path d="M3 9 12 4l9 5-9 5z"/><path d="M3 14l9 5 9-5"/>',
  vorne: '<circle cx="12" cy="12" r="3"/><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/>',
  foto: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  grundriss: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 10h7v10M15 4v6h5"/>',
  rueckwand: '<rect x="3" y="5" width="18" height="14" rx="1"/><rect x="8" y="7" width="9" height="5"/>',
  links: '<path d="M4 4v16M4 6l8 3v9l-8 2"/>',
  rechts: '<path d="M20 4v16M20 6l-8 3v9l8 2"/>',
  begehen: '<circle cx="13" cy="4" r="2"/><path d="m9 21 2-6 3 3v3M11 15l1-5 3 3h3M8 11l4-3"/>',
};
const VIEW_ORDER = ['uebersicht', 'vorne', 'foto', 'grundriss', 'rueckwand', 'links', 'rechts', 'begehen'];
const VIEW_SHORT = {
  uebersicht: 'Übersicht', vorne: 'Esszimmer', foto: 'Foto', grundriss: 'Grundriss',
  rueckwand: 'Fensterwand', links: 'Linke Wand', rechts: 'Rechte Wand', begehen: 'Begehen',
};
const TAB_SUB = { bestand: 'heute', a: 'Halbinsel', b: 'Hochbackofen', c: 'offen', d: 'Arbeitsinsel', e: 'Ofen vorne' };
const TAB_SHORT = { bestand: 'Heute', a: 'A', b: 'B', c: 'C', d: 'D', e: 'E' };

// ---------------------------------------------------------------------------
// Panels
// ---------------------------------------------------------------------------
function renderAllPanels() {
  renderTabs();
  renderVariantPanel();
  renderChecks();
  renderDimToggles();
  renderPlanControls();
  renderLook();
  renderQuestions();
  renderMeasureForm();
  renderModuleList();
  renderLegend();
  renderViewBar();
  renderViewTitle();
  $('unitName').textContent = state.unit === 'mm' ? 'mm' : 'cm';
}

function renderTabs() {
  const nav = $('variantTabs');
  fill(nav, ...VARIANT_ORDER.map((id) => h('button', {
    class: id === state.variant ? 'active' : '',
    onclick: () => setVariant(id),
    title: VARIANT_META[id].name,
  }, h('span', { class: 'tab-long' }, VARIANT_META[id].tab), h('span', { class: 'tab-short' }, TAB_SHORT[id]), h('span', { class: 'tab-sub' }, TAB_SUB[id]))));
}

function polyArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    a += x1 * z2 - x2 * z1;
  }
  return Math.abs(a) / 2;
}

function keyFacts() {
  let area = 0;
  for (const wt of L.worktops) {
    area += polyArea(wt.poly);
    for (const hl of wt.holes) area -= polyArea(hl);
  }
  // Kochfeld abziehen
  for (const m of L.modules) if (m.hob) area -= m.hob.w * m.hob.d;
  const upper = L.uppers.reduce((s, r) => s + r.modules.filter((m) => m.type === 'upper').reduce((a, m) => a + m.w, 0), 0);
  const talls = L.modules.filter((m) => m.type === 'tall').length;
  const seats = L.items.filter((i) => i.type === 'stool').length;
  return [
    [fmtArea(area), 'Arbeitsfläche'],
    [`${(upper).toLocaleString('de-DE', { maximumFractionDigits: 1 })} m`, 'Oberschränke'],
    [`${talls} / ${seats}`, 'Hochschr. / Plätze'],
  ];
}

function renderVariantPanel() {
  const meta = VARIANT_META[state.variant];
  const p = $('variantPanel');
  fill(p,
    h('h2', {}, meta.name),
    h('p', {}, meta.description),
    state.variant !== 'bestand' ? h('p', { class: 'sinkline' }, h('b', {}, 'Spüle: '),
      state.plan.sinkPos === 'fenster'
        ? 'mittig unter dem Fenster (Wasser/Abwasser ca. 1 m verlegen)'
        : 'diagonal in der Ecke hinten links wie heute – Anschlüsse bleiben, links und rechts Arbeitsfläche. Umschaltbar unter „Planung anpassen“.') : null,
    h('div', { class: 'keyfacts' }, keyFacts().map(([v, l]) => h('div', { class: 'keyfact' }, h('b', {}, v), h('span', {}, l)))),
    h('div', { class: 'proscons' },
      h('ul', { class: 'pro' }, meta.pros.map((x) => h('li', {}, x))),
      h('ul', { class: 'con' }, meta.cons.map((x) => h('li', {}, x)))),
    meta.note ? h('div', { class: 'variant-note' }, meta.note) : null,
  );
}

function renderChecks() {
  const list = $('checksList');
  const groups = new Map();
  for (const c of checks.items) {
    if (!groups.has(c.group)) groups.set(c.group, []);
    groups.get(c.group).push(c);
  }
  const ico = { ok: '✓', warn: '!', bad: '✕', info: 'i' };
  fill(list, ...[...groups.entries()].map(([g, items]) => h('div', { class: 'check-group' },
    h('h4', {}, g),
    items.map((c) => {
      const el = h('div', { class: `check ${c.status}`, role: 'button', tabindex: '0' },
        h('span', { class: 'ico' }, ico[c.status] || 'i'),
        h('div', {}, h('div', { class: 't' }, c.title), h('div', { class: 'd' }, c.detail || '')));
      el.addEventListener('click', () => {
        el.classList.toggle('open');
        focusCheck(c);
      });
      return el;
    }))));
  const b = $('checkBadges');
  const n = checks.count;
  fill(b,
    n.bad ? h('span', { class: 'badge bad' }, `${n.bad} ✕`) : null,
    n.warn ? h('span', { class: 'badge warn' }, `${n.warn} !`) : null,
    h('span', { class: 'badge ok' }, `${n.ok} ✓`),
  );
}

function focusCheck(c) {
  if (c.dim) {
    setCat('abstaende', true);
    const a = new THREE.Vector3(...c.dim.a);
    const b = new THREE.Vector3(...c.dim.b);
    const box = new THREE.Box3().setFromPoints([a, b]).expandByScalar(0.25);
    viewer.focusBox(box);
  } else if (c.focus === 'fenster') {
    setCat('fenster', true);
    viewer.setView('rueckwand');
  } else if (c.focus === 'vorne') {
    setCat('raum', true);
    viewer.setView('grundriss');
  } else if (c.focus === 'rechts' || c.focus === 'nische') {
    setCat('rechts', true);
    viewer.setView('rechts');
  }
}

function setCat(id, on) {
  state.cats[id] = on;
  if (on) state.dimsOn = true;
  applyDimVisibility();
  save();
  renderDimToggles();
  renderLegend();
  viewer.requestRender();
}

function renderDimToggles() {
  const box = $('dimToggles');
  fill(box,
    h('div', { class: 'toggle-grid' }, DIM_CATS.map((c) => {
      const input = h('input', { type: 'checkbox' });
      input.checked = !!state.cats[c.id];
      input.addEventListener('change', () => setCat(c.id, input.checked));
      return h('label', { class: 'toggle' }, input, h('span', { class: 'sw', style: { background: c.color } }), c.label);
    })),
    h('div', { class: 'row' },
      h('button', { class: 'btn small', onclick: () => { for (const c of DIM_CATS) setCat(c.id, true); } }, 'Alle an'),
      h('button', { class: 'btn small', onclick: () => { for (const c of DIM_CATS) setCat(c.id, false); } }, 'Alle aus'),
      h('span', { style: { marginLeft: 'auto' } }),
      h('label', {}, 'Einheit'),
      seg(['cm', 'mm'], state.unit, (u) => {
        state.unit = u;
        unitState.unit = u;
        save();
        buildAnnotations();
        renderAllPanels();
      })),
    h('div', { class: 'status-legend' },
      ...['gemessen', 'geschaetzt', 'abgeleitet', 'angenommen', 'konflikt', 'planung'].map((k) => h('div', { title: STATUS[k].hint },
        h('i', { class: k === 'angenommen' ? 'dash' : '', style: { '--c': STATUS[k].color } }), `${STATUS[k].label} – ${STATUS[k].hint}`))),
  );
}

function seg(options, active, onPick, labels = {}) {
  return h('div', { class: 'seg' }, options.map((o) => h('button', {
    class: o === active ? 'active' : '',
    onclick: () => onPick(o),
  }, labels[o] || o)));
}

let planRaf = 0;
function renderPlanControls() {
  const box = $('planControls');
  const isBestand = state.variant === 'bestand';
  const noPen = state.variant === 'c';
  const sliders = Object.entries(PLAN_LIMITS).map(([k, lim]) => {
    const disabled = isBestand || (noPen && (k === 'peninsulaLength' || k === 'barOverhang'));
    const val = state.plan[k];
    const out = h('b', {}, fmtLen(val));
    const input = h('input', { type: 'range', min: lim.min, max: lim.max, step: lim.step, value: val });
    input.addEventListener('input', () => {
      state.plan[k] = Number(input.value);
      out.textContent = fmtLen(state.plan[k]);
      cancelAnimationFrame(planRaf);
      planRaf = requestAnimationFrame(() => { rebuildLayout(); save(); });
    });
    let hint = '';
    if (k === 'worktopHeight') hint = `Sockel ${fmtLen(L.P.plinth)} + Korpus ${fmtLen(L.P.korpus)} + Platte ${fmtLen(L.P.topT)}`;
    if (k === 'peninsulaLength') hint = 'Gemessen entlang der Halbinsel. Länger = mehr Abstellfläche, aber schmalerer Durchgang';
    if (k === 'upperGap') hint = `Unterkante Oberschrank bei ${fmtLen(L.P.upperBottom)}`;
    return h('div', { class: `slider${disabled ? ' disabled' : ''}` },
      h('div', { class: 'lab' }, h('span', {}, lim.label), out), input, hint ? h('div', { class: 'hint' }, hint) : null);
  });
  const bh = state.bodyHeights;
  const mk = (i, who) => {
    const inp = h('input', { type: 'number', min: 140, max: 210, step: 1, placeholder: 'cm', value: bh[i] ? Math.round(bh[i] * 100) : '' });
    inp.addEventListener('change', () => {
      const v = Number(inp.value);
      state.bodyHeights[i] = v >= 140 && v <= 210 ? v / 100 : null;
      save();
      rebuildLayout();
    });
    return h('div', { class: 'field' }, h('div', { class: 'fl' }, `Körpergröße ${who}`), inp);
  };
  const hs = bh.filter(Boolean);
  let rec = null;
  if (hs.length) {
    const recs = hs.map(recommendedWorktopHeight);
    rec = recs.reduce((s, r) => s + r.mid, 0) / recs.length;
  }
  fill(box,
    isBestand ? h('p', { class: 'hint' }, 'Im Bestand sind die Maße fest – Regler wirken auf die Entwürfe.') : null,
    h('div', { class: `row${isBestand ? ' disabled' : ''}`, style: { marginTop: 0, marginBottom: '8px' } },
      h('label', {}, 'Spüle'),
      seg(['ecke', 'fenster'], state.plan.sinkPos, (v2) => { state.plan.sinkPos = v2; save(); rebuildLayout(); },
        { ecke: 'in der Ecke (wie heute)', fenster: 'unterm Fenster' })),
    h('div', { class: `row${isBestand || noPen ? ' disabled' : ''}`, style: { marginTop: 0, marginBottom: '12px' } },
      h('label', {}, 'Halbinsel'),
      seg(['schraeg', 'gerade'], state.plan.peninsulaAngle, (a) => { state.plan.peninsulaAngle = a; save(); rebuildLayout(); },
        { schraeg: 'schräg wie die Raumkante', gerade: 'gerade (90°)' })),
    ...sliders,
    h('div', { class: 'fgroup' }, 'Ergonomie'),
    mk(0, 'Mama'),
    mk(1, 'Papa'),
    rec ? h('div', { class: 'row' },
      h('span', {}, `Empfohlene Arbeitshöhe: `, h('b', {}, fmtLen(Math.round(rec * 200) / 200))),
      h('button', { class: 'btn small primary', onclick: () => { state.plan.worktopHeight = Math.round(rec * 200) / 200; save(); rebuildLayout(); } }, 'Übernehmen')) : h('p', { class: 'hint', style: { fontSize: '12px', color: 'var(--muted)' } }, 'Körpergröße eintragen → Empfehlung für die Arbeitshöhe.'),
    h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => { state.plan = { ...PLAN_DEFAULTS }; save(); rebuildLayout(); } }, 'Planung zurücksetzen')),
  );
}

function renderLook() {
  const box = $('lookControls');
  const isBestand = state.variant === 'bestand';
  const sel = h('select', { class: 'sel', disabled: isBestand }, Object.entries(STYLES).filter(([k]) => k !== 'bestand').map(([k, s]) => {
    const o = h('option', { value: k }, s.name);
    if (k === state.style) o.selected = true;
    return o;
  }));
  sel.addEventListener('change', () => { state.style = sel.value; save(); rebuildLayout(); });
  const chk = (label, val, fn) => {
    const i = h('input', { type: 'checkbox' });
    i.checked = val;
    i.addEventListener('change', () => fn(i.checked));
    return h('label', { class: 'toggle' }, i, label);
  };
  fill(box,
    h('div', { class: 'row', style: { marginTop: 0 } }, h('label', {}, 'Farbschema'), sel),
    isBestand ? h('div', { class: 'hint', style: { fontSize: '12px', color: 'var(--muted)', marginTop: '4px' } }, 'Bestand wird immer in Buche gezeigt.') : null,
    h('div', { class: 'toggle-grid', style: { marginTop: '10px' } },
      chk('Oberschränke', state.showUppers, (v) => { state.showUppers = v; save(); if (viewer.furniture) viewer.furniture.uppersGroup.visible = v; viewer.requestRender(); }),
      chk('Deko', state.deco, (v) => { state.deco = v; save(); rebuildLayout(); })),
    h('div', { class: 'row' }, h('label', {}, 'Wände'), seg(['auto', 'show', 'hide'], state.wallMode, (m) => {
      state.wallMode = m;
      viewer.setWallMode(m);
      save();
      renderLook();
    }, { auto: 'automatisch', show: 'immer', hide: 'aus' })),
    h('div', { class: 'row' }, h('label', {}, 'Qualität'), seg(['standard', 'foto'], state.quality, (q) => {
      state.quality = q;
      viewer.setQuality(q);
      if (q === 'foto') toast('Fotomodus: weiche Schatten an. Maße werden dabei ausgeblendet.');
      renderLook();
    }, { standard: 'Standard', foto: 'Foto (langsamer)' })),
  );
}

function renderQuestions() {
  const list = $('questionsList');
  const open = QUESTIONS.filter((q) => !state.questionsDone[q.id]);
  fill(list,
    ...QUESTIONS.map((q) => {
      const cb = h('input', { type: 'checkbox' });
      cb.checked = !!state.questionsDone[q.id];
      cb.addEventListener('change', () => { state.questionsDone[q.id] = cb.checked; save(); renderQuestions(); });
      return h('label', { class: `q${cb.checked ? ' done' : ''}` }, cb, h('div', {},
        h('div', { class: 't' }, q.prio === 1 ? h('span', { class: 'prio' }, 'wichtig') : null, q.title),
        h('div', { class: 'd' }, q.text)));
    }),
    h('div', { class: 'form-actions' }, h('button', {
      class: 'btn small',
      onclick: async () => {
        const txt = `Küche Rödig – bitte nachmessen:\n${open.map((q, i) => `${i + 1}. ${q.title}\n   ${q.text}`).join('\n')}`;
        toast((await copyText(txt)) ? 'Liste kopiert – z. B. in WhatsApp einfügen.' : 'Kopieren nicht möglich.');
      },
    }, 'Liste kopieren')),
  );
  fill($('questionBadge'), h('span', { class: `badge ${open.some((q) => q.prio === 1) ? 'warn' : 'neutral'}` }, `${open.length} offen`));
}

function renderMeasureForm() {
  const box = $('measureForm');
  const v = values();
  const groups = [...new Set(MEASUREMENTS.map((m) => m.group))];
  const anchorSel = h('select', { class: 'sel' }, [['links', '63 cm von links (gemessen)'], ['rechts', '17 cm von rechts (gemessen)'], ['mitte', 'mittig dazwischen']].map(([k, l]) => {
    const o = h('option', { value: k }, l);
    if (k === state.windowAnchor) o.selected = true;
    return o;
  }));
  anchorSel.addEventListener('change', () => { state.windowAnchor = anchorSel.value; save(); rebuildAll(); });
  const rows = [];
  for (const g of groups) {
    rows.push(h('div', { class: 'fgroup' }, g));
    for (const m of MEASUREMENTS.filter((x) => x.group === g)) {
      const st = statusOf(m.key);
      const inp = h('input', { type: 'number', step: '0.1', min: 0, value: Math.round(v[m.key] * 1000) / 10 });
      inp.addEventListener('change', () => {
        const n = Number(String(inp.value).replace(',', '.'));
        if (!Number.isFinite(n) || n < 0) return;
        state.edited[m.key] = n / 100;
        save();
        rebuildAll();
        toast(`${m.label}: ${fmtLen(n / 100)} übernommen`);
      });
      rows.push(h('div', { class: 'field', title: m.note || '' },
        h('div', { class: 'fl' }, m.label, h('small', {}, h('span', { class: 'st', style: { color: STATUS[st].color } }, STATUS[st].label), m.note && st !== 'gemessen' ? ` · ${m.note}` : '')),
        inp));
    }
  }
  fill(box,
    h('p', { style: { margin: '0 0 8px', fontSize: '12.5px', color: 'var(--ink-2)' } }, 'Werte in cm. Neu eingetragene Werte gelten als „gemessen“ und das Modell rechnet sofort neu.'),
    h('div', { class: 'row', style: { marginTop: 0, marginBottom: '6px' } }, h('label', {}, 'Fensterlage im Modell'), anchorSel),
    ...rows,
    h('div', { class: 'form-actions' },
      h('button', {
        class: 'btn small primary',
        onclick: async () => toast((await copyText(measurementsText())) ? 'Maße kopiert – kannst du direkt an Claude schicken.' : 'Kopieren nicht möglich.'),
      }, 'Maße als Text kopieren'),
      h('button', {
        class: 'btn small',
        onclick: () => {
          if (!Object.keys(state.edited).length) { toast('Es wurden noch keine Maße geändert.'); return; }
          state.edited = {};
          save();
          rebuildAll();
          toast('Maße auf die ursprünglichen Angaben zurückgesetzt.');
        },
      }, 'Zurücksetzen')),
  );
}

function measurementsText() {
  const v = values();
  const lines = [`Rödigs Küche – Raummaße (Stand ${new Date().toLocaleDateString('de-DE')})`];
  let g = null;
  for (const m of MEASUREMENTS) {
    if (m.group !== g) { g = m.group; lines.push('', g); }
    const st = statusOf(m.key);
    lines.push(`- ${m.label}: ${fmtLen(v[m.key], 'cm')} (${STATUS[st].label}${state.edited[m.key] != null ? ', neu eingetragen' : ''})`);
  }
  lines.push('', `Fensterlage im Modell: ${state.windowAnchor}`);
  return lines.join('\n');
}

function renderModuleList() {
  const box = $('moduleList');
  const rows = [];
  const all = [...L.runs, ...L.uppers];
  for (const r of all) {
    const mods = r.modules.filter((m) => m.type !== 'gap' && m.w >= 0.004);
    if (!mods.length) continue;
    rows.push(h('tr', { class: 'runhead' }, h('td', {}, r.label), h('td', { class: 'num' }, fmtLen(mods.reduce((s, m) => s + m.w, 0)))));
    for (const m of mods) {
      rows.push(h('tr', { onclick: () => selectModule(m.id, true) }, h('td', {}, m.label), h('td', { class: 'num' }, fmtLen(m.w))));
    }
  }
  const items = L.items.filter((i) => i.type === 'fridge');
  for (const it of items) rows.push(h('tr', { onclick: () => selectItem(it.id) }, h('td', {}, it.label), h('td', { class: 'num' }, fmtLen(it.z1 - it.z0))));
  fill(box, h('table', { class: 'mods' }, h('thead', {}, h('tr', {}, h('th', {}, 'Modul'), h('th', { class: 'num' }, 'Breite'))), h('tbody', {}, rows)));
}

function renderLegend() {
  const lg = $('legend');
  const anyDims = state.dimsOn && DIM_CATS.some((c) => state.cats[c.id] && c.id !== 'beschriftung' && c.id !== 'zonen');
  lg.classList.toggle('hidden', !anyDims || state.quality === 'foto');
  fill(lg,
    h('div', { class: 'unit' }, `Maße in ${state.unit}`),
    ...[['gemessen', ''], ['geschaetzt', ''], ['abgeleitet', ''], ['angenommen', 'dash'], ['konflikt', ''], ['planung', '']].map(([k, cls]) =>
      h('div', {}, h('i', { class: cls, style: { '--c': STATUS[k].color } }), STATUS[k].label)),
    state.cats.abstaende ? h('div', {}, h('i', { style: { '--c': CHECK_COLORS.ok } }), 'Abstand ok') : null,
    state.cats.abstaende ? h('div', {}, h('i', { style: { '--c': CHECK_COLORS.warn } }), 'knapp') : null,
    state.cats.abstaende ? h('div', {}, h('i', { style: { '--c': CHECK_COLORS.bad } }), 'zu wenig') : null,
  );
}

function renderViewBar() {
  const bar = $('viewBar');
  fill(bar, ...VIEW_ORDER.map((id) => h('button', {
    class: viewer.viewName === id ? 'active' : '',
    title: VIEWS[id].label,
    onclick: () => setView(id),
    html: `<svg viewBox="0 0 24 24">${ICONS[id]}</svg><span>${VIEW_SHORT[id]}</span>`,
  })));
}

function renderViewTitle() {
  const meta = VARIANT_META[state.variant];
  fill($('viewTitle'), h('span', {}, meta.tab), h('small', {}, VIEWS[viewer.viewName]?.label || ''));
}

// ---------------------------------------------------------------------------
// Aktionen
// ---------------------------------------------------------------------------
function setVariant(id) {
  if (!VARIANT_ORDER.includes(id)) return;
  state.variant = id;
  history.replaceState(null, '', `#${id}`);
  save();
  rebuildLayout();
}

function setView(id) {
  if (id !== 'begehen' && viewer.mode === 'walk') viewer.exitWalk();
  if (measure && viewer.mode === 'measure' && id === 'begehen') stopMeasure();
  viewer.setView(id);
}

viewer.on('view', (name) => {
  renderViewBar();
  renderViewTitle();
  $('btnWalk').classList.toggle('active', name === 'begehen');
  if (name === 'begehen') showHint('walk');
  else if (viewer.mode !== 'measure') hideHint();
});
viewer.on('walkend', () => { $('btnWalk').classList.remove('active'); hideHint(); });

// Info-Karte bei Auswahl
viewer.on('pick', (res) => {
  if (!res) { closeInfo(); return; }
  showInfo(res.object, res.pick);
});

function findModule(id) {
  for (const r of [...L.runs, ...L.uppers]) {
    const m = r.modules.find((x) => x.id === id);
    if (m) return { m, r };
  }
  return null;
}

function objectFor(pred) {
  let found = null;
  viewer.furniture?.root.traverse((o) => { if (!found && pred(o)) found = o; });
  return found;
}

function selectModule(id, focus) {
  const o = objectFor((x) => x.userData.moduleId === id);
  if (!o) return;
  const box = viewer.select(o);
  showInfo(o, o.userData.pick);
  if (focus) viewer.focusBox(box);
  document.body.classList.remove('menu-open');
}

function selectItem(id) {
  const o = objectFor((x) => x.userData.itemId === id);
  if (!o) return;
  const box = viewer.select(o);
  showInfo(o, o.userData.pick);
  viewer.focusBox(box);
  document.body.classList.remove('menu-open');
}

function showInfo(obj, pick) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const rows = [];
  let title = pick.title || 'Element';
  let notes = [];
  const found = pick.moduleId ? findModule(pick.moduleId) : null;
  if (found) {
    const { m, r } = found;
    title = m.label;
    rows.push(['Breite', fmtLen(m.w)]);
    rows.push(['Tiefe', fmtLen(r.kind === 'upper' ? r.depth : m.depth)]);
    if (m.type === 'tall') rows.push(['Höhe', fmtLen(R.H)]);
    else if (r.kind === 'upper' && m.type === 'upper') {
      rows.push(['Höhe', fmtLen(r.top - r.bottom)]);
      rows.push(['Unterkante über Boden', fmtLen(r.bottom)]);
    } else if (m.type !== 'shelf') rows.push(['Arbeitshöhe', fmtLen(L.P.worktopHeight)]);
    if (m.type === 'corner') notes.push(`Eckschrank: ${fmtLen(m.blind)} davon liegen verdeckt in der Ecke, ${fmtLen(m.w - m.blind)} sind von vorne zugänglich.`);
    if (m.type === 'tall' && m.config === 'oven') notes.push(`Backofen von ${fmtLen(0.88)} bis ${fmtLen(0.88 + 0.595)} über dem Boden, darüber Nische 45 cm für Mikrowelle/Dampfgarer.`);
    if (m.hob) notes.push(`Kochfeld ${fmtLen(m.hob.w)} × ${fmtLen(m.hob.d)}${m.hob.kind === 'downdraft' ? ' mit integriertem Dunstabzug (Umluft, zieht nach unten ab)' : ''}.`);
    if (m.type === 'sink') notes.push(m.inset ? 'Einbauspüle mit Abtropffläche (Bestand).' : 'Unterbaubecken ca. 50 × 40 cm, Armatur hinten mittig.');
    if (m.type === 'dishwasher') notes.push('Offene Tür ragt ca. 76 cm in den Raum (siehe „Türen offen“).');
    if (m.type === 'filler') notes.push('Passblende: gleicht Wandmaße aus, damit Türen/Auszüge nicht an der Wand anstoßen.');
    rows.push(['Zeile', r.label]);
  } else {
    rows.push(['Breite (x)', fmtLen(size.x)], ['Tiefe (z)', fmtLen(size.z)], ['Höhe', fmtLen(size.y)]);
    const it = L.items.find((i) => i.id === pick.itemId);
    if (it?.type === 'fridge') notes.push('Annahme: Standgerät 59,5 × 66 × 186 cm in der Aussparung, 2 cm Wandabstand. Wie weit er vorsteht, hängt von der Tiefe der Aussparung ab.');
  }
  rows.push(['Abstand linke Wand', fmtLen(Math.max(0, box.min.x))]);
  rows.push(['Abstand Rückwand', fmtLen(Math.max(0, box.min.z))]);
  if (R.W - box.max.x < 1.0) rows.push(['Abstand rechte Wand', fmtLen(Math.max(0, R.W - box.max.x))]);

  const card = $('infoCard');
  fill(card,
    h('button', { class: 'close', onclick: closeInfo, 'aria-label': 'Schließen' }, '×'),
    h('h3', {}, title),
    h('div', { class: 'sub' }, VARIANT_META[state.variant].tab),
    h('dl', {}, rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
    ...notes.map((n) => h('div', { class: 'note' }, n)),
    h('div', { class: 'actions' },
      h('button', { class: 'btn small', onclick: () => viewer.focusBox(box) }, 'Heranzoomen'),
      h('button', { class: 'btn small', onclick: closeInfo }, 'Schließen')),
  );
  card.classList.remove('hidden');
  selected = { obj, box };
  // Maße des ausgewählten Elements
  const ann = viewer.annotations;
  ann.clear(['auswahl']);
  const c = CHECK_COLORS.select;
  const { min, max } = box;
  ann.addDim({ cat: 'auswahl', a: [min.x, min.y, max.z], b: [max.x, min.y, max.z], dir: [0, 0, 1], off: 0.1, value: size.x, color: c, label: 'Breite (x)', strong: true });
  ann.addDim({ cat: 'auswahl', a: [max.x, min.y, min.z], b: [max.x, min.y, max.z], dir: [1, 0, 0], off: 0.1, value: size.z, color: c, label: 'Tiefe (z)', strong: true });
  ann.addDim({ cat: 'auswahl', a: [max.x, min.y, max.z], b: [max.x, max.y, max.z], dir: [1, 0, 0], off: 0.1, value: size.y, color: c, label: 'Höhe', strong: true, tick: [0, 0, 1] });
  if (min.y > 0.05) ann.addDim({ cat: 'auswahl', a: [min.x, 0, max.z], b: [min.x, min.y, max.z], dir: [-1, 0, 0], off: 0.08, value: min.y, color: c, label: 'Unterkante über Boden', tick: [0, 0, 1] });
  viewer.requestRender();
}

function closeInfo() {
  $('infoCard').classList.add('hidden');
  selected = null;
  viewer.clearSelection();
}

// Modus-Hinweise
function showHint(kind) {
  const el = $('modeHint');
  if (kind === 'walk') {
    fill(el,
      h('span', {}, 'Begehen: ziehen = umschauen · tippen/klicken = hingehen · W A S D / Pfeiltasten · Mausrad'),
      h('button', { class: 'btn small', onclick: () => setView('uebersicht') }, 'Beenden'),
    );
  }
  el.classList.remove('hidden');
}

function hideHint() {
  $('modeHint').classList.add('hidden');
}

function renderMeasureHint() {
  if (viewer.mode !== 'measure') return;
  const el = $('modeHint');
  const lock = h('input', { type: 'checkbox' });
  lock.checked = measure.axisLock;
  lock.addEventListener('change', () => { measure.axisLock = lock.checked; });
  const last = measure.items.at(-1);
  fill(el,
    h('span', {}, last ? `Messung ${last.id}: ${fmtLen(last.value)}` : 'Messen: zwei Punkte anklicken (Ecken rasten ein)'),
    h('label', {}, lock, 'gerade'),
    measure.items.length ? h('button', { class: 'btn small', onclick: () => { measure.clear(); renderMeasureHint(); } }, 'Löschen') : null,
    h('button', { class: 'btn small', onclick: stopMeasure }, 'Fertig'),
  );
  el.classList.remove('hidden');
}

function startMeasure() {
  if (viewer.mode === 'walk') setView('uebersicht');
  closeInfo();
  measure.enable();
  $('btnMeasure').classList.add('active');
  renderMeasureHint();
}

function stopMeasure() {
  measure.disable();
  $('btnMeasure').classList.remove('active');
  hideHint();
}

function toggleDims() {
  state.dimsOn = !state.dimsOn;
  save();
  applyDimVisibility();
  renderLegend();
  toast(state.dimsOn ? 'Maße eingeblendet' : 'Maße ausgeblendet – nur die Küche', 1600);
}
$('btnDims').addEventListener('click', toggleDims);
$('btnMeasure').addEventListener('click', () => (viewer.mode === 'measure' ? stopMeasure() : startMeasure()));
$('btnWalk').addEventListener('click', () => (viewer.mode === 'walk' ? setView('uebersicht') : setView('begehen')));
$('btnFull').addEventListener('click', () => {
  const el = $('stage');
  if (document.fullscreenElement) document.exitFullscreen?.();
  else el.requestFullscreen?.().catch(() => toast('Vollbild wird hier nicht unterstützt.'));
});
$('btnPhoto').addEventListener('click', async () => {
  toast('Foto wird berechnet …', 6000);
  const hadDeco = state.deco;
  if (!hadDeco) { state.deco = true; rebuildLayout(); }
  await new Promise((r) => requestAnimationFrame(r));
  const w = 2400;
  const host = $('canvasHost');
  const hgt = Math.round((w * host.clientHeight) / Math.max(1, host.clientWidth));
  const blob = await viewer.screenshot({ width: w, height: hgt });
  if (!hadDeco) { state.deco = false; rebuildLayout(); }
  if (blob) {
    download(`Roedig-Kueche-${VARIANT_META[state.variant].tab.replace(/\s+/g, '-')}.png`, blob);
    toast('Foto gespeichert.');
  } else toast('Foto konnte nicht erstellt werden.');
});
$('menuBtn').addEventListener('click', () => document.body.classList.toggle('menu-open'));
$('stage').addEventListener('pointerdown', () => document.body.classList.remove('menu-open'));

window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, select, textarea')) return;
  if (e.key === 'Escape') {
    if (viewer.mode === 'measure') stopMeasure();
    else closeInfo();
  }
  if ((e.key === 'h' || e.key === 'H') && viewer.mode !== 'walk') toggleDims();
  if (e.key === 'm' || e.key === 'M') { if (viewer.mode !== 'walk') (viewer.mode === 'measure' ? stopMeasure() : startMeasure()); }
  const idx = ['1', '2', '3', '4', '5', '6'].indexOf(e.key);
  if (idx >= 0 && viewer.mode !== 'walk') setVariant(VARIANT_ORDER[idx]);
});
window.addEventListener('hashchange', () => {
  const v = location.hash.replace('#', '').toLowerCase();
  if (VARIANT_ORDER.includes(v) && v !== state.variant) setVariant(v);
});

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
try {
  rebuildAll();
  viewer.setView('uebersicht', { animate: false });
  history.replaceState(null, '', `#${state.variant}`);
} catch (err) {
  console.error(err);
  $('loading').querySelector('p').textContent = `Fehler beim Aufbau: ${err.message}`;
  throw err;
}
requestAnimationFrame(() => $('loading').classList.add('done'));

// Für Tests/Screenshots
window.__kitchen = { viewer, state, get layout() { return L; }, get room() { return R; }, get checks() { return checks; }, setVariant, setView, setCat, rebuildLayout };
