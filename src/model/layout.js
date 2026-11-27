// Grundbausteine der Planung: Zeilen ("Runs") mit Modulen (Schränken/Geräten).
//
// Eine Zeile läuft an einer Wand (oder frei als Halbinsel) entlang:
//   origin: Startpunkt [x, z] (an der Wand bzw. Rückseite der Zeile)
//   u:      Laufrichtung der Zeile
//   n:      Richtung, in die die Fronten zeigen (in den Raum)
// Module bekommen der Reihe nach ihre Position entlang der Zeile; Module mit
// width: 'fill' füllen den Rest auf (Passblende).

import { NORM } from '../data/standards.js';

let _uid = 0;
const uid = (p) => `${p}-${++_uid}`;

export class Run {
  constructor(opts) {
    this.id = opts.id;
    this.label = opts.label;
    this.kind = opts.kind || 'base'; // 'base' | 'upper' | 'item'
    this.origin = opts.origin;
    this.u = opts.u;
    this.n = opts.n;
    this.length = opts.length;
    this.start = opts.start || 0;
    this.depth = opts.depth ?? NORM.baseDepth;
    this.wall = opts.wall || null; // 'back' | 'left' | 'right' | null (frei)
    this.overhang = opts.overhang || 0;
    this.overhangStart = opts.overhangStart ?? this.start;
    this.backPanel = !!opts.backPanel;
    this.waterfallEnd = !!opts.waterfallEnd;
    this.worktopPoly = opts.worktopPoly || null; // eigene Arbeitsplattenform (Weltkoordinaten)
    this.bottom = opts.bottom; // Oberschränke
    this.top = opts.top;
    this.modules = [];
    this.overflow = 0;
    this.slack = 0;
  }

  add(m) {
    m.id = m.id || uid(m.type);
    this.modules.push(m);
    return this;
  }

  /** Punkt in Weltkoordinaten [x, z] aus Laufposition a und Tiefe b */
  point(a, b) {
    return [
      this.origin[0] + this.u[0] * a + this.n[0] * b,
      this.origin[1] + this.u[1] * a + this.n[1] * b,
    ];
  }

  /** Drehung um die Hochachse, so dass lokal +z in Frontrichtung n zeigt */
  get theta() {
    return Math.atan2(this.n[0], this.n[1]);
  }

  /** +1, wenn lokale x-Achse der Module in Laufrichtung zeigt, sonst −1 */
  get sign() {
    const t = this.theta;
    const lx = [Math.cos(t), -Math.sin(t)];
    return Math.sign(lx[0] * this.u[0] + lx[1] * this.u[1]) || 1;
  }

  layout() {
    let fixed = 0;
    const fills = [];
    for (const m of this.modules) {
      if (m.width === 'fill') fills.push(m);
      else fixed += m.width;
    }
    const remaining = this.length - this.start - fixed;
    this.overflow = remaining < -0.0005 ? -remaining : 0;
    const fillW = fills.length ? Math.max(0, remaining) / fills.length : 0;
    this.slack = fills.length ? 0 : Math.max(0, remaining);
    let s = this.start;
    for (const m of this.modules) {
      m.w = m.width === 'fill' ? fillW : m.width;
      m.s0 = s;
      m.s1 = s + m.w;
      m.depth = m.depth ?? this.depth;
      m.back = m.back ?? 0;
      m.run = this;
      m.corners = [
        this.point(m.s0, m.back), this.point(m.s1, m.back),
        this.point(m.s1, m.back + m.depth), this.point(m.s0, m.back + m.depth),
      ];
      m.aabb = aabbOf(m.corners);
      m.center = this.point((m.s0 + m.s1) / 2, 0);
      s = m.s1;
    }
    return this;
  }
}

// ---------------------------------------------------------------------------
// Modul-Fabriken. Jedes Modul ist ein einfaches Objekt; das 3D-Modell wird
// später in scene/furniture.js daraus gebaut.
// ---------------------------------------------------------------------------
export const mod = {
  drawers: (width, label = 'Unterschrank mit Auszügen', extra = {}) => ({
    type: 'base', width, fronts: width >= 0.40 ? 'drawers3' : 'drawers2', label, ...extra,
  }),
  door: (width, label = 'Unterschrank mit Tür', extra = {}) => ({
    type: 'base', width, fronts: width > 0.62 ? 'door2' : 'door', label, ...extra,
  }),
  corner: (width, blind, blindAt, label, extra = {}) => ({
    type: 'corner', width, blind, blindAt, fronts: 'door',
    label: label || `Eckschrank ${Math.round(width * 100)} (Eckauszug)`, ...extra,
  }),
  sink: (width = 0.60, extra = {}) => ({
    type: 'sink', width, fronts: 'door', label: 'Spülenschrank mit Abfallsystem', ...extra,
  }),
  dishwasher: (width = 0.60, extra = {}) => ({
    type: 'dishwasher', width, fronts: 'full', label: 'Geschirrspüler (vollintegriert, 60 cm)', ...extra,
  }),
  hob: (width = 0.60, extra = {}) => ({
    type: 'hob', width, fronts: 'drawers2', hob: { w: 0.60, d: NORM.hobDepth, kind: 'downdraft' },
    label: 'Kochfeld mit integriertem Dunstabzug', ...extra,
  }),
  hobOven: (width = 0.60, extra = {}) => ({
    type: 'hob', width, fronts: 'oven', hob: { w: 0.60, d: NORM.hobDepth, kind: 'downdraft' },
    label: 'Kochfeld mit Abzug + Backofen darunter', ...extra,
  }),
  filler: (label = 'Passblende', extra = {}) => ({
    type: 'filler', width: 'fill', label, ...extra,
  }),
  panel: (width, label = 'Blende', extra = {}) => ({
    type: 'filler', width, label, ...extra,
  }),
  tallOven: (width = 0.60, extra = {}) => ({
    type: 'tall', width, config: 'oven', worktop: false,
    label: 'Hochschrank: Backofen + Kompaktgerät auf Greifhöhe', ...extra,
  }),
  tallPantry: (width = 0.60, extra = {}) => ({
    type: 'tall', width, config: 'pantry', worktop: false,
    label: 'Hochschrank: Vorrat mit Innenauszügen', ...extra,
  }),
  upper: (width, extra = {}) => ({
    type: 'upper', width, label: 'Oberschrank', ...extra,
  }),
  shelf: (width, extra = {}) => ({
    type: 'shelf', width, label: 'Wandregal (Eiche)', ...extra,
  }),
  gap: (width) => ({ type: 'gap', width, label: '' }),
  /** Zeilenende als offenes Regal (zum Esszimmer hin), vorne verdeckt durch die Halbinsel */
  endShelf: (width, label = 'Eckregal – offen zum Esszimmer') => ({
    type: 'base', width, fronts: 'none', openEnd: true, label,
  }),
};

/** Planungshöhen aus Arbeitshöhe ableiten (Sockel + Korpus + Platte) */
export function planHeights(P, H) {
  const topT = P.worktopThickness;
  const carcassTop = P.worktopHeight - topT;
  let korpus = 0.72;
  for (const k of [0.85, 0.78, 0.72]) {
    const pl = carcassTop - k;
    if (pl >= 0.08 && pl <= 0.17) { korpus = k; break; }
  }
  const plinth = Math.max(0.03, carcassTop - korpus);
  korpus = carcassTop - plinth;
  return {
    ...P,
    H,
    topT,
    carcassTop,
    korpus,
    plinth,
    upperBottom: P.worktopHeight + P.upperGap,
  };
}

/** Sammelt alles, was eine Variante ausmacht. */
export class Layout {
  constructor(R, P, meta) {
    this.R = R;
    this.P = P;
    Object.assign(this, meta);
    this.runs = [];
    this.uppers = [];
    this.items = [];
    this.worktops = [];
    this.backsplashes = [];
    this.extraBacksplash = [];
  }

  baseRun(opts) {
    const r = new Run({ ...opts, kind: 'base' });
    this.runs.push(r);
    return r;
  }

  /** Oberschränke an einer Wand von a0 bis a1, automatisch in Türen ≤ maxW aufgeteilt */
  upperRun({ id, wall, a0, a1, bottom, top, label = 'Oberschränke', maxW = 0.60, minW = 0.28, depth = 0.35, pieces }) {
    const len = a1 - a0;
    if (len < minW - 1e-6) return null;
    const geo = wallFrame(wall, this.R);
    const r = new Run({
      id, label, kind: 'upper', origin: geo.origin, u: geo.u, n: geo.n,
      length: a1, start: a0, depth, wall, bottom, top,
    });
    if (pieces) {
      for (const p of pieces) r.add(p);
    } else {
      const count = Math.max(1, Math.ceil(len / maxW - 1e-6));
      for (let i = 0; i < count; i++) r.add(mod.upper(len / count));
    }
    this.uppers.push(r);
    return r;
  }

  item(obj) {
    obj.id = obj.id || uid(obj.type);
    this.items.push(obj);
    return obj;
  }

  finalize() {
    for (const r of this.runs) r.layout();
    for (const r of this.uppers) r.layout();
    this.worktops = [...computeWorktops(this), ...(this.extraWorktops || [])];
    this.backsplashes = computeBacksplashes(this);
    this.modules = [...this.runs.flatMap((r) => r.modules), ...this.uppers.flatMap((r) => r.modules)];
    return this;
  }

  /** Grundriss-Hindernisse (für Begehen-Modus und Prüfungen) */
  obstacles() {
    const list = [];
    for (const r of this.runs) {
      for (const m of r.modules) {
        if (m.type === 'gap') continue;
        list.push({ ...m.aabb, id: m.id });
      }
      // Theken-Überstand
      if (r.overhang > 0) {
        const a1 = r.modules.at(-1)?.s1 ?? r.length;
        const a0 = r.overhangStart;
        list.push({ ...aabbOf([r.point(a0, -r.overhang), r.point(a1, -r.overhang), r.point(a1, 0), r.point(a0, 0)]), id: `${r.id}-overhang`, low: true });
      }
    }
    for (const it of this.items) {
      if (it.aabb) list.push({ ...it.aabb, id: it.id });
    }
    return list;
  }
}

export function aabbOf(pts) {
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

/** Wand-Rahmen: Ursprung, Laufrichtung u, Normale n (in den Raum) */
export function wallFrame(wall, R) {
  switch (wall) {
    case 'back': return { origin: [0, 0], u: [1, 0], n: [0, 1] };
    case 'left': return { origin: [0, 0], u: [0, 1], n: [1, 0] };
    case 'right': return { origin: [R.W, 0], u: [0, 1], n: [-1, 0] };
    default: throw new Error(`unbekannte Wand ${wall}`);
  }
}

function computeWorktops(L) {
  const out = [];
  for (const r of L.runs) {
    if (r.worktopPoly) {
      out.push({ runId: r.id, poly: r.worktopPoly(r), holes: sinkHoles(r, r.modules), hobs: hobs(r, r.modules) });
      continue;
    }
    // zusammenhängende Gruppen ohne Hochschränke
    const groups = [];
    let cur = null;
    for (const m of r.modules) {
      const has = m.worktop !== false && m.type !== 'gap';
      if (has) {
        if (!cur) { cur = []; groups.push(cur); }
        cur.push(m);
      } else cur = null;
    }
    groups.forEach((g, gi) => {
      if (!g.length) return;
      const s0 = g[0].s0;
      const s1 = g.at(-1).s1;
      if (s1 - s0 < 0.005) return;
      const d = r.depth;
      let local;
      if (r.overhang > 0 && gi === groups.length - 1) {
        const ov = r.overhang;
        const os = Math.min(r.overhangStart, s0);
        local = os < s0 - 1e-4
          ? [[s0, d], [s1, d], [s1, -ov], [os, -ov], [os, 0], [s0, 0]]
          : [[s0, d], [s1, d], [s1, -ov], [s0, -ov]];
      } else {
        local = [[s0, d], [s1, d], [s1, 0], [s0, 0]];
      }
      out.push({
        runId: r.id,
        poly: local.map(([a, b]) => r.point(a, b)),
        holes: sinkHoles(r, g),
        hobs: hobs(r, g),
        s0, s1,
      });
    });
  }
  return out;
}

export function sinkGeom(r, m) {
  const bw = m.basin?.w ?? NORM.sinkBasin.w;
  const bd = m.basin?.d ?? NORM.sinkBasin.d;
  const ac = (m.s0 + m.s1) / 2 + (m.basinOffset || 0);
  const bc = r.depth - 0.075 - bd / 2;
  return { ac, bc, bw, bd };
}

function sinkHoles(r, mods) {
  const holes = [];
  for (const m of mods) {
    if (m.type !== 'sink') continue;
    const { ac, bc, bw, bd } = sinkGeom(r, m);
    holes.push([
      r.point(ac - bw / 2, bc - bd / 2),
      r.point(ac + bw / 2, bc - bd / 2),
      r.point(ac + bw / 2, bc + bd / 2),
      r.point(ac - bw / 2, bc + bd / 2),
    ]);
  }
  return holes;
}

function hobs(r, mods) {
  return mods.filter((m) => m.hob).map((m) => m.id);
}

function computeBacksplashes(L) {
  const { R, P } = L;
  const out = [];
  const yTop = P.upperBottom;
  const y0 = P.worktopHeight;
  // Wandabschnitt hinter einer Arbeitsplatte; an der Rückwand unterm Fenster nur bis zur Brüstung
  const seg = (wall, a0, a1) => {
    if (a1 - a0 < 0.005) return;
    if (wall !== 'back') {
      out.push({ wall, a0, a1, y0, y1: yTop });
      return;
    }
    const parts = [
      [a0, Math.min(a1, R.win.x0), yTop],
      [Math.max(a0, R.win.x0), Math.min(a1, R.win.x1), R.win.y0],
      [Math.max(a0, R.win.x1), a1, yTop],
    ];
    for (const [s0, e, top] of parts) {
      if (e - s0 > 0.005 && top - y0 > 0.02) out.push({ wall: 'back', a0: s0, a1: e, y0, y1: top });
    }
  };
  for (const wt of L.worktops) {
    if (wt.walls) {
      for (const w of wt.walls) seg(w.wall, w.a0, w.a1);
      continue;
    }
    const r = L.runs.find((x) => x.id === wt.runId);
    if (!r || !r.wall || wt.s0 == null) continue;
    if (r.wall === 'back') {
      seg('back', wt.s0, wt.s1);
      if (wt.s0 < 0.001) seg('left', 0, r.depth); // Ecke: berührt auch die linke Wand
    } else {
      const a0 = r.origin[1] + Math.max(wt.s0, 0);
      seg(r.wall, a0, r.origin[1] + wt.s1);
      if (r.wall === 'left' && a0 < 0.001) seg('back', 0, r.depth); // Ecke hinten links
    }
  }
  return out;
}
