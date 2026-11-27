// Baut aus einem Layout die 3D-Möbel (Unterschränke, Hochschränke, Oberschränke,
// Arbeitsplatten, Geräte …). Module werden in lokalen Koordinaten gebaut:
//   x: −w/2 … +w/2 (quer), y: Boden nach oben, z: 0 (Wand) … Tiefe (Front)
// und dann entlang ihrer Zeile platziert.
import * as THREE from 'three';
import { RectAreaLight } from 'three';
import { NORM } from '../data/standards.js';
import { boxMM, cyl, rod, slabFromPoly, shapeFromPoly } from './geo.js';
import { sinkGeom } from '../model/layout.js';

const FZ0 = NORM.wallGap + NORM.carcassDepth; // Vorderkante Korpus
const FZ1 = FZ0 + NORM.frontThickness; // Vorderkante Front

export function buildFurniture(L, M, opts = {}) {
  const { showUppers = true, lights = true, deco = false } = opts;
  const root = new THREE.Group();
  root.name = 'furniture';
  const uppersGroup = new THREE.Group();
  uppersGroup.name = 'uppers';
  uppersGroup.visible = showUppers;
  root.add(uppersGroup);
  const lightGroup = new THREE.Group();
  lightGroup.name = 'cabinet-lights';
  root.add(lightGroup);
  const P = L.P;
  const R = L.R;
  const ctx = { P, R, M, handles: !!M.style.handles };

  // ---------------- Unterschränke / Hochschränke ----------------
  for (const run of L.runs) {
    for (const m of run.modules) {
      if (m.type === 'gap' || m.w < 0.003) continue;
      let g;
      if (m.type === 'tall') g = tallModule(m, run, ctx);
      else g = baseModule(m, run, ctx);
      if (run.backPanel) {
        g.add(boxMM(-m.w / 2, m.w / 2, 0, P.carcassTop, -0.019, 0, M.front));
      }
      place(g, run, m);
      tag(g, m, run);
      root.add(g);
    }
    // Schräge Halbinsel: Dreieck vor dem Ende der linken Zeile zum Esszimmer hin verkleiden
    if (run.backPanel && (run.alpha || 0) > 0.01 && run.start > 0.02) {
      root.add(panelAt(run, 0, run.start, -0.019, 0, 0, P.carcassTop, M.front));
    }
    // Seitenwange am Zeilenende (frei sichtbar)
    const last = run.modules.at(-1);
    if (last && run.endPanel) {
      const h = last.type === 'tall' ? R.H - 0.002 : P.carcassTop;
      root.add(panelAt(run, last.s1, last.s1 + 0.019, 0, run.depth - 0.011, 0, h, last.type === 'tall' ? M.tall : M.front));
    }
    // Wasserfall-Wange am Ende der Halbinsel
    if (run.waterfallEnd && last) {
      const s = last.s1;
      const t = Math.max(0.02, P.topT);
      const wf = panelAt(run, s - t, s, -run.overhang, run.depth, 0, P.worktopHeight - P.topT, M.worktop);
      wf.userData.pick = { kind: 'module', title: 'Seitenwange in Arbeitsplatten-Material', moduleId: `${run.id}-waterfall` };
      root.add(wf);
    }
  }

  // ---------------- Oberschränke ----------------
  for (const run of L.uppers) {
    for (const m of run.modules) {
      if (m.type === 'gap' || m.w < 0.003) continue;
      const g = m.type === 'shelf' ? shelfModule(m, run, ctx) : upperModule(m, run, ctx);
      place(g, run, m);
      tag(g, m, run);
      uppersGroup.add(g);
    }
    if (lights) addCabinetLight(run, ctx, lightGroup);
  }

  // ---------------- Arbeitsplatten ----------------
  const tops = new THREE.Group();
  tops.name = 'worktops';
  for (const wt of L.worktops) {
    const slab = slabFromPoly(wt.poly, wt.holes, P.topT, P.worktopHeight, M.worktop);
    const run = L.runs.find((r) => r.id === wt.runId);
    slab.userData.pick = { kind: 'worktop', title: `Arbeitsplatte – ${run?.label || ''}`, runId: wt.runId };
    tops.add(slab);
  }
  root.add(tops);

  // ---------------- Nischenrückwand ----------------
  for (const b of L.backsplashes) {
    let mesh;
    if (b.wall === 'back') mesh = boxMM(b.a0, b.a1, b.y0, b.y1, 0, 0.008, M.backsplash);
    else if (b.wall === 'left') mesh = boxMM(0, 0.008, b.y0, b.y1, b.a0, b.a1, M.backsplash);
    else mesh = boxMM(R.W - 0.008, R.W, b.y0, b.y1, b.a0, b.a1, M.backsplash);
    mesh.castShadow = false;
    mesh.userData.pick = { kind: 'backsplash', title: 'Nischenrückwand' };
    root.add(mesh);
  }

  // ---------------- Geräte & Ausstattung ----------------
  for (const it of L.items) {
    let g = null;
    if (it.type === 'fridge') g = fridge(it, M);
    else if (it.type === 'stool') g = stool(it, M);
    else if (it.type === 'hood') g = hood(it, R, M);
    else if (it.type === 'cornerSink') g = cornerSinkMesh(it, ctx);
    if (g) {
      g.userData.pick = { kind: 'item', title: it.label, itemId: it.id };
      g.userData.itemId = it.id;
      root.add(g);
    }
  }

  if (deco) root.add(buildDeco(L, M));

  return { root, uppersGroup, lightGroup };
}

// ---------------------------------------------------------------------------

function place(g, run, m) {
  const c = run.point((m.s0 + m.s1) / 2, m.back || 0);
  g.position.set(c[0], 0, c[1]);
  g.rotation.y = run.theta;
}

function tag(g, m, run) {
  g.userData.pick = { kind: 'module', title: m.label, moduleId: m.id, runId: run.id };
  g.userData.moduleId = m.id;
}

/** Platte in Zeilenkoordinaten (a: Lauf, b: Tiefe) – funktioniert auch für schräge Zeilen */
function panelAt(run, a0, a1, b0, b1, y0, y1, mat) {
  const c = run.point((a0 + a1) / 2, (b0 + b1) / 2);
  const g = new THREE.Group();
  g.add(boxMM(-Math.abs(a1 - a0) / 2, Math.abs(a1 - a0) / 2, y0, y1, -Math.abs(b1 - b0) / 2, Math.abs(b1 - b0) / 2, mat));
  g.position.set(c[0], 0, c[1]);
  g.rotation.y = run.theta;
  return g;
}

/** Bereich [a0,a1] (relativ zum Modulanfang, in Laufrichtung) → lokales x */
function localRange(m, run, a0, a1) {
  const s = run.sign;
  const x0 = (a0 - m.w / 2) * s;
  const x1 = (a1 - m.w / 2) * s;
  return [Math.min(x0, x1), Math.max(x0, x1)];
}

function rowsFromTop(y0, y1, fr, gap) {
  const total = y1 - y0 - gap * (fr.length - 1);
  const out = [];
  let y = y1;
  for (const f of fr) {
    const h = total * f;
    out.push([y - h, y]);
    y -= h + gap;
  }
  return out;
}

function baseModule(m, run, ctx) {
  const { P, M, handles } = ctx;
  const g = new THREE.Group();
  const w = m.w;
  const pl = P.plinth;
  const ct = P.carcassTop;
  const handleless = !handles;

  g.add(boxMM(-w / 2, w / 2, 0, pl, NORM.wallGap, FZ1 - 0.06, M.plinth));
  if (m.openEnd) return endShelfModule(g, m, run, ctx); // offenes Regal: kein geschlossener Korpus

  // Beim Spülenschrank endet der Korpus unter dem Becken (sonst verdeckt er es von oben)
  const carcTop = m.type === 'sink' ? P.worktopHeight - NORM.sinkBasin.depth - 0.01 : ct;
  g.add(boxMM(-w / 2 + 0.0005, w / 2 - 0.0005, pl, carcTop, NORM.wallGap, FZ0, M.carcass));

  let xr = [-w / 2, w / 2];
  if (m.type === 'corner') {
    xr = m.blindAt === 'start' ? localRange(m, run, m.blind, w) : localRange(m, run, 0, w - m.blind);
    // verdeckter Teil: Blende in Korpusfarbe
  }
  const top = handleless ? ct - NORM.gola : ct - 0.004;
  const bottom = pl + 0.002;

  if (m.type === 'filler') {
    g.add(boxMM(xr[0] + 0.001, xr[1] - 0.001, bottom, handleless ? top : ct - 0.004, FZ0, FZ1, M.front));
    if (handleless) g.add(boxMM(xr[0], xr[1], top, ct, FZ0 - 0.001, FZ0 + 0.006, M.gola));
    if (m.hob) addHob(g, m, run, ctx);
    return g;
  }

  if (handleless) g.add(boxMM(xr[0], xr[1], top, ct, FZ0 - 0.001, FZ0 + 0.006, M.gola));

  const gap = NORM.frontGap;
  const midGap = handleless ? 0.028 : gap;
  const panels = [];
  const kind = m.fronts;
  const xs = [xr[0] + gap / 2, xr[1] - gap / 2];
  if (kind === 'drawers3' || kind === 'drawers2') {
    const fr = kind === 'drawers3' ? [0.22, 0.39, 0.39] : [0.42, 0.58];
    rowsFromTop(bottom, top, fr, midGap).forEach(([a, b]) => panels.push({ x: xs, y: [a, b], role: 'drawer' }));
  } else if (kind === 'door2') {
    const mid = (xs[0] + xs[1]) / 2;
    panels.push({ x: [xs[0], mid - gap / 2], y: [bottom, top], role: 'door', hinge: 'left' });
    panels.push({ x: [mid + gap / 2, xs[1]], y: [bottom, top], role: 'door', hinge: 'right' });
  } else if (kind === 'oven') {
    const ot = top;
    const ob = top - 0.595;
    panels.push({ x: xs, y: [ob, ot], role: 'oven' });
    panels.push({ x: xs, y: [bottom, ob - midGap], role: 'drawer' });
  } else if (kind === 'full') {
    panels.push({ x: xs, y: [bottom, top], role: 'dw' });
  } else {
    panels.push({ x: xs, y: [bottom, top], role: 'door', hinge: 'left' });
  }
  if (handleless && panels.length > 1) {
    for (let i = 1; i < panels.length; i++) {
      const p = panels[i];
      const prev = panels[i - 1];
      if (p.y[1] < prev.y[0]) g.add(boxMM(xr[0], xr[1], p.y[1], prev.y[0], FZ0 - 0.001, FZ0 + 0.006, M.gola));
    }
  }
  for (const p of panels) addFront(g, p, M.front, ctx, { upper: false });

  if (m.type === 'sink') addSink(g, m, run, ctx);
  if (m.hob) addHob(g, m, run, ctx);
  return g;
}

/** Offenes Regal am Zeilenende (Öffnung zeigt in Laufrichtung → Esszimmer) */
function endShelfModule(g, m, run, ctx) {
  const { P, M } = ctx;
  const w = m.w;
  const pl = P.plinth;
  const ct = P.carcassTop;
  const t = 0.019;
  const s = run.sign; // Öffnung bei lokal x = +s·w/2
  const closedX = -s * w / 2;
  // Rahmen
  g.add(boxMM(Math.min(closedX, closedX + s * t), Math.max(closedX, closedX + s * t), pl, ct, NORM.wallGap, FZ1, M.front));
  g.add(boxMM(-w / 2, w / 2, pl, pl + t, NORM.wallGap, FZ1, M.front));
  g.add(boxMM(-w / 2, w / 2, ct - t, ct, NORM.wallGap, FZ1, M.front));
  g.add(boxMM(-w / 2, w / 2, pl, ct, FZ1 - t, FZ1, M.front)); // Seite zur Küche (verdeckt)
  g.add(boxMM(-w / 2, w / 2, pl, ct, NORM.wallGap, NORM.wallGap + 0.01, M.accent)); // Rückwand
  // Regalböden in Eiche
  const inner = ct - pl - 2 * t;
  for (const f of [1 / 3, 2 / 3]) {
    const y = pl + t + inner * f;
    g.add(boxMM(-w / 2 + 0.02, w / 2 - 0.005, y - 0.012, y + 0.012, NORM.wallGap + 0.01, FZ1 - t, M.accent));
  }
  return g;
}

function addFront(g, p, mat, ctx, { upper, z0 = FZ0, z1 = FZ1 }) {
  const { M, handles } = ctx;
  const [x0, x1] = p.x;
  const [y0, y1] = p.y;
  if (x1 - x0 < 0.005 || y1 - y0 < 0.005) return;
  if (p.role === 'oven' || p.role === 'compact') {
    applianceFront(g, x0, x1, y0, y1, z0, M, p.role);
    return;
  }
  const f = boxMM(x0, x1, y0, y1, z0, z1, mat);
  g.add(f);
  if (!handles) return;
  // Griffe (nur Bestand)
  const hz0 = z1 + 0.018;
  const hz1 = z1 + 0.03;
  if (p.role === 'drawer' || p.role === 'dw') {
    const len = Math.min(0.3, (x1 - x0) * 0.5);
    const cx = (x0 + x1) / 2;
    const hy = y1 - 0.045;
    g.add(boxMM(cx - len / 2, cx + len / 2, hy - 0.006, hy + 0.006, hz0, hz1, M.handle));
    g.add(boxMM(cx - len / 2 + 0.01, cx - len / 2 + 0.02, hy - 0.004, hy + 0.004, z1, hz0, M.handle));
    g.add(boxMM(cx + len / 2 - 0.02, cx + len / 2 - 0.01, hy - 0.004, hy + 0.004, z1, hz0, M.handle));
  } else {
    const hx = p.hinge === 'right' ? x0 + 0.04 : x1 - 0.04;
    const hy0 = upper ? y0 + 0.04 : y1 - 0.2;
    const hy1 = upper ? y0 + 0.2 : y1 - 0.04;
    g.add(boxMM(hx - 0.006, hx + 0.006, hy0, hy1, hz0, hz1, M.handle));
    g.add(boxMM(hx - 0.004, hx + 0.004, hy0 + 0.01, hy0 + 0.02, z1, hz0, M.handle));
    g.add(boxMM(hx - 0.004, hx + 0.004, hy1 - 0.02, hy1 - 0.01, z1, hz0, M.handle));
  }
}

function applianceFront(g, x0, x1, y0, y1, z0, M, role) {
  const zf = z0 + 0.022;
  g.add(boxMM(x0 + 0.001, x1 - 0.001, y0 + 0.001, y1 - 0.001, z0 - 0.002, zf, M.blackGlass));
  const cs = role === 'oven' ? 0.085 : 0.07;
  g.add(boxMM(x0 + 0.004, x1 - 0.004, y1 - cs, y1 - 0.004, zf, zf + 0.002, M.applianceSteel));
  const cx = (x0 + x1) / 2;
  g.add(boxMM(cx - 0.06, cx + 0.06, y1 - cs + 0.02, y1 - 0.022, zf + 0.002, zf + 0.0035, M.display));
  g.add(boxMM(x0 + 0.065, x1 - 0.065, y0 + 0.06, y1 - cs - 0.065, zf, zf + 0.0015, M.ovenWindow));
  const hy = y1 - cs - 0.03;
  g.add(boxMM(x0 + 0.06, x1 - 0.06, hy - 0.009, hy + 0.009, zf + 0.035, zf + 0.05, M.handle));
  g.add(boxMM(x0 + 0.08, x0 + 0.095, hy - 0.006, hy + 0.006, zf, zf + 0.035, M.handle));
  g.add(boxMM(x1 - 0.095, x1 - 0.08, hy - 0.006, hy + 0.006, zf, zf + 0.035, M.handle));
}

function addSink(g, m, run, ctx) {
  const { P, M } = ctx;
  const { ac, bc, bw, bd } = sinkGeom(run, m);
  const lx = (ac - (m.s0 + m.s1) / 2) * run.sign;
  const wTop = P.worktopHeight;
  const bdepth = NORM.sinkBasin.depth;
  const basin = boxMM(lx - bw / 2 + 0.002, lx + bw / 2 - 0.002, wTop - bdepth, wTop - 0.0005, bc - bd / 2 + 0.002, bc + bd / 2 - 0.002, M.sink);
  basin.castShadow = false;
  g.add(basin);
  g.add(cyl(0.035, 0.035, 0.004, M.faucet, lx, wTop - bdepth + 0.003, bc));
  if (m.inset) {
    // Einbauspüle mit Rand + Abtropffläche (Bestand)
    const ow = m.w - 0.04;
    const od = 0.5;
    const outer = [[-ow / 2, bc - od / 2], [ow / 2, bc - od / 2], [ow / 2, bc + od / 2], [-ow / 2, bc + od / 2]];
    const hole = [[lx - bw / 2, bc - bd / 2], [lx + bw / 2, bc - bd / 2], [lx + bw / 2, bc + bd / 2], [lx - bw / 2, bc + bd / 2]];
    const geo = new THREE.ExtrudeGeometry(shapeFromPoly(outer, [hole]), { depth: 0.004, bevelEnabled: false });
    geo.rotateX(Math.PI / 2);
    const rim = new THREE.Mesh(geo, M.sinkTop);
    rim.position.y = wTop + 0.004;
    rim.castShadow = true;
    rim.receiveShadow = true;
    g.add(rim);
    // Rillen der Abtropffläche
    const dx0 = Math.min(lx + bw / 2 + 0.04, ow / 2 - 0.05);
    for (let i = 0; i < 6; i++) {
      const z = bc - 0.15 + i * 0.06;
      g.add(boxMM(dx0, ow / 2 - 0.04, wTop + 0.004, wTop + 0.0055, z - 0.004, z + 0.004, M.handle));
    }
  }
  const fx = m.inset ? lx : lx;
  const fz = bc - bd / 2 - 0.045;
  g.add(faucet(M, fx, wTop + (m.inset ? 0.004 : 0), fz, m.inset ? 0.24 : 0.3));
}

function faucet(M, x, y, z, height = 0.3) {
  const g = new THREE.Group();
  g.add(cyl(0.024, 0.027, 0.04, M.faucet, 0, 0.02, 0));
  const reach = 0.2;
  const path = new THREE.CurvePath();
  const p0 = new THREE.Vector3(0, 0.03, 0);
  const p1 = new THREE.Vector3(0, height - 0.06, 0);
  const p2 = new THREE.Vector3(0, height + 0.02, 0.02);
  const p3 = new THREE.Vector3(0, height - 0.02, reach);
  const p4 = new THREE.Vector3(0, height - 0.08, reach);
  path.add(new THREE.LineCurve3(p0, p1));
  path.add(new THREE.CubicBezierCurve3(p1, p2, new THREE.Vector3(0, height + 0.03, reach), p3));
  path.add(new THREE.LineCurve3(p3, p4));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(path, 48, 0.012, 12, false), M.faucet);
  tube.castShadow = true;
  g.add(tube);
  // Hebel
  const lever = rod([0.02, 0.1, 0], [0.07, 0.13, 0], 0.006, M.faucet);
  g.add(lever);
  g.position.set(x, y, z);
  return g;
}

function addHob(g, m, run, ctx) {
  const { P, M } = ctx;
  const hw = Math.min(m.hob.w, m.w + 0.3) - 0.01;
  const hd = m.hob.d;
  const zc = run.depth - 0.05 - hd / 2;
  const mat = m.hob.kind === 'ceran' ? M.hobCeran : M.hobDowndraft;
  mat.map.flipY = false;
  mat.map.needsUpdate = true;
  const hob = boxMM(-hw / 2, hw / 2, P.worktopHeight, P.worktopHeight + 0.005, zc - hd / 2, zc + hd / 2, mat);
  hob.castShadow = false;
  g.add(hob);
  if (m.hob.kind === 'ceran') {
    // Edelstahlrahmen
    const f = 0.006;
    for (const [a, b, c, d] of [
      [-hw / 2 - f, hw / 2 + f, zc - hd / 2 - f, zc - hd / 2],
      [-hw / 2 - f, hw / 2 + f, zc + hd / 2, zc + hd / 2 + f],
      [-hw / 2 - f, -hw / 2, zc - hd / 2, zc + hd / 2],
      [hw / 2, hw / 2 + f, zc - hd / 2, zc + hd / 2],
    ]) g.add(boxMM(a, b, P.worktopHeight, P.worktopHeight + 0.006, c, d, M.handle));
  }
}

function tallModule(m, run, ctx) {
  const { P, R, M } = ctx;
  const g = new THREE.Group();
  const w = m.w;
  const pl = P.plinth;
  const top = R.H - 0.003;
  g.add(boxMM(-w / 2 + 0.0005, w / 2 - 0.0005, pl, R.H - 0.002, NORM.wallGap, FZ0, M.carcass));
  g.add(boxMM(-w / 2, w / 2, 0, pl, NORM.wallGap, FZ1 - 0.06, M.plinth));
  const gap = NORM.frontGap;
  const xs = [-w / 2 + gap / 2, w / 2 - gap / 2];
  const bottom = pl + 0.002;
  const panels = [];
  if (m.config === 'oven') {
    const ob = Math.max(bottom + 0.3, m.ovenBottom ?? NORM.ovenBottomTall);
    const ot = ob + 0.595;
    const ct = ot + gap + 0.455;
    m.geom = { ovenBottom: ob, ovenTop: ot, compactTop: ct };
    rowsFromTop(bottom, ob - gap, [0.45, 0.55], gap).forEach(([a, b]) => panels.push({ x: xs, y: [a, b], role: 'drawer' }));
    panels.push({ x: xs, y: [ob, ot], role: 'oven' });
    if (ct < top - 0.05) {
      panels.push({ x: xs, y: [ot + gap, ct], role: 'compact' });
      panels.push({ x: xs, y: [ct + gap, top], role: 'door', hinge: 'left' });
    }
  } else {
    const split = Math.min(top - 0.3, 1.5);
    panels.push({ x: xs, y: [bottom, split], role: 'door', hinge: 'left' });
    panels.push({ x: xs, y: [split + gap, top], role: 'door', hinge: 'left' });
  }
  for (const p of panels) addFront(g, p, M.tall, ctx, { upper: p.y[0] > 1.3 });
  return g;
}

function upperModule(m, run, ctx) {
  const { R, M, handles } = ctx;
  const g = new THREE.Group();
  const w = m.w;
  const y0 = run.bottom;
  const y1 = Math.min(run.top, R.H) - 0.002;
  const d = run.depth;
  const ft = NORM.frontThickness;
  if (y1 - y0 < 0.05) return g;
  g.add(boxMM(-w / 2 + 0.0005, w / 2 - 0.0005, y0, y1, 0, d - ft, M.carcass));
  const gap = NORM.frontGap;
  const xs = [-w / 2 + gap / 2, w / 2 - gap / 2];
  const doors = w > 0.65 ? 2 : 1;
  const ys = [y0 + 0.001, y1 - 0.001];
  if (doors === 2) {
    const mid = (xs[0] + xs[1]) / 2;
    addFront(g, { x: [xs[0], mid - gap / 2], y: ys, role: 'door', hinge: 'left' }, M.upper, ctx, { upper: true, z0: d - ft, z1: d });
    addFront(g, { x: [mid + gap / 2, xs[1]], y: ys, role: 'door', hinge: 'right' }, M.upper, ctx, { upper: true, z0: d - ft, z1: d });
  } else {
    addFront(g, { x: xs, y: ys, role: 'door', hinge: 'left' }, M.upper, ctx, { upper: true, z0: d - ft, z1: d });
  }
  if (!handles) {
    // LED-Leiste unter dem Schrank
    const led = boxMM(-w / 2 + 0.015, w / 2 - 0.015, y0 - 0.004, y0, d - 0.07, d - 0.055, M.ledStrip);
    led.castShadow = false;
    g.add(led);
  }
  return g;
}

function shelfModule(m, run, ctx) {
  const { M } = ctx;
  const g = new THREE.Group();
  const y = m.y;
  g.add(boxMM(-m.w / 2, m.w / 2, y - 0.04, y, 0, 0.25, M.accent));
  return g;
}

function addCabinetLight(run, ctx, group) {
  const { M } = ctx;
  if (M.style.handles) return; // Bestand: keine LED-Beleuchtung
  const cabs = run.modules.filter((m) => m.type === 'upper');
  if (!cabs.length) return;
  for (const m of cabs) {
    const light = new RectAreaLight(0xfff1dc, 7, Math.max(0.1, m.w - 0.04), 0.03);
    const holder = new THREE.Object3D();
    const c = run.point((m.s0 + m.s1) / 2, run.depth - 0.07);
    holder.position.set(c[0], run.bottom - 0.006, c[1]);
    holder.rotation.y = run.theta;
    light.rotation.x = -Math.PI / 2;
    holder.add(light);
    group.add(holder);
  }
}

function fridge(it, M) {
  const g = new THREE.Group();
  const { x0, x1, z0, z1, h } = it;
  g.add(boxMM(x0 + 0.015, x1, 0.01, h, z0, z1, M.fridge));
  const split = Math.min(h * 0.38, 0.75);
  g.add(boxMM(x0, x0 + 0.016, 0.02, split, z0 + 0.002, z1 - 0.002, M.fridge));
  g.add(boxMM(x0, x0 + 0.016, split + 0.006, h - 0.004, z0 + 0.002, z1 - 0.002, M.fridge));
  g.add(boxMM(x0 + 0.004, x0 + 0.016, split, split + 0.006, z0 + 0.004, z1 - 0.004, M.fridgeGap));
  for (const [a, b] of [[split - 0.32, split - 0.04], [split + 0.06, split + 0.5]]) {
    g.add(boxMM(x0 - 0.035, x0 - 0.02, a, b, z1 - 0.07, z1 - 0.05, M.handle));
    g.add(boxMM(x0 - 0.02, x0, a + 0.02, a + 0.035, z1 - 0.066, z1 - 0.054, M.handle));
    g.add(boxMM(x0 - 0.02, x0, b - 0.035, b - 0.02, z1 - 0.066, z1 - 0.054, M.handle));
  }
  return g;
}

function stool(it, M) {
  const g = new THREE.Group();
  const s = it.seat;
  const wood = it.style === 'wood';
  const seat = cyl(0.19, 0.18, 0.045, wood ? M.front : M.stoolSeat, 0, s - 0.022, 0, 32);
  g.add(seat);
  const legMat = wood ? M.front : M.stoolMetal;
  const r = wood ? 0.016 : 0.01;
  for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    g.add(rod([dx * 0.16, 0, dz * 0.16], [dx * 0.1, s - 0.04, dz * 0.1], r, legMat));
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, wood ? 0.012 : 0.008, 8, 40), legMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.26;
  ring.castShadow = true;
  g.add(ring);
  g.position.set(it.x, 0, it.z);
  return g;
}

/** Diagonaler Eckspülenschrank (Bestand) */
function cornerSinkMesh(it, ctx) {
  const { P, M } = ctx;
  const g = new THREE.Group();
  const { c, d } = it;
  const pl = P.plinth;
  const ct = P.carcassTop;
  const wTop = P.worktopHeight;
  const diag = (k) => [[0.01, 0.01], [c, 0.01], [c, c + d - k - c], [c + d - k - c, c], [0.01, c]];
  // Front-Diagonale x + z = c + d; Korpus 3,5 cm, Sockel 9 cm dahinter
  const s2 = Math.SQRT2;
  // Korpus endet unter dem Becken (sonst verdeckt er es von oben)
  const carcTop = wTop - NORM.sinkBasin.depth - 0.01;
  g.add(slabFromPoly(diag(0.035 * s2), [], carcTop - pl, carcTop, M.carcass));
  g.add(slabFromPoly(diag(0.09 * s2), [], pl, pl, M.plinth));
  // schräge Tür
  const k = (c + d - 0.035 * s2) / 2; // Mitte der Korpus-Diagonale
  const len = (c - (c + d - 0.035 * s2 - c)) * s2;
  const door = new THREE.Group();
  const handleless = !ctx.handles;
  const doorTop = handleless ? ct - NORM.gola : ct - 0.004;
  door.add(boxMM(-len / 2 + 0.004, len / 2 - 0.004, pl + 0.003, doorTop, 0, NORM.frontThickness, M.front));
  if (handleless) {
    door.add(boxMM(-len / 2, len / 2, doorTop, ct, -0.001, 0.006, M.gola));
  } else {
    door.add(boxMM(-0.15, 0.15, ct - 0.06, ct - 0.048, NORM.frontThickness + 0.018, NORM.frontThickness + 0.03, M.handle));
    door.add(boxMM(-0.14, -0.13, ct - 0.058, ct - 0.05, NORM.frontThickness, NORM.frontThickness + 0.018, M.handle));
    door.add(boxMM(0.13, 0.14, ct - 0.058, ct - 0.05, NORM.frontThickness, NORM.frontThickness + 0.018, M.handle));
  }
  door.position.set(k, 0, k);
  door.rotation.y = Math.PI / 4;
  g.add(door);
  // Becken (gedreht) + Rand + Armatur
  const bg = new THREE.Group();
  const { w: bw, d: bd } = it.basin;
  const depth = NORM.sinkBasin.depth;
  const basin = boxMM(-bw / 2 + 0.002, bw / 2 - 0.002, wTop - depth, wTop - 0.0005, -bd / 2 + 0.002, bd / 2 - 0.002, M.sink);
  basin.castShadow = false;
  bg.add(basin);
  bg.add(cyl(0.035, 0.035, 0.004, M.faucet, 0, wTop - depth + 0.003, 0));
  if (it.inset) {
    const ow = bw + 0.2;
    const od = bd + 0.1;
    const rim = slabFromPoly(
      [[-ow / 2, -od / 2], [ow / 2, -od / 2], [ow / 2, od / 2], [-ow / 2, od / 2]],
      [[[-bw / 2, -bd / 2], [bw / 2, -bd / 2], [bw / 2, bd / 2], [-bw / 2, bd / 2]]],
      0.004, wTop + 0.004, M.sinkTop,
    );
    bg.add(rim);
  }
  bg.position.set(it.center[0], 0, it.center[1]);
  bg.rotation.y = it.rot;
  g.add(bg);
  const f = faucet(M, 0, 0, 0, it.inset ? 0.24 : 0.3);
  f.position.set(it.faucet[0], wTop + (it.inset ? 0.004 : 0), it.faucet[1]);
  f.rotation.y = it.rot;
  g.add(f);
  return g;
}

function hood(it, R, M) {
  const g = new THREE.Group();
  g.add(boxMM(-it.w / 2, it.w / 2, R.H - it.h, R.H, -it.d / 2, it.d / 2, M.hood));
  g.add(boxMM(-it.w / 2 + 0.04, it.w / 2 - 0.04, R.H - it.h - 0.002, R.H - it.h, -it.d / 2 + 0.04, it.d / 2 - 0.04, M.fridgeGap));
  g.position.set(it.x, 0, it.z);
  g.rotation.y = it.rot || 0;
  return g;
}

// ---------------------------------------------------------------------------
// Deko (nur Fotomodus): macht das Bild lebendiger
// ---------------------------------------------------------------------------
function buildDeco(L, M) {
  const g = new THREE.Group();
  g.name = 'deco';
  const { R, P } = L;
  const y = P.worktopHeight;
  const D = M.deco;
  // Pflanze auf der Fensterbank
  const px = R.win.x1 - 0.18;
  if (R.win.x1 - R.win.x0 > 0.5) {
    g.add(cyl(0.06, 0.05, 0.11, D.pot, px, R.win.y0 + 0.055, -R.win.reveal / 2 + 0.01));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), D.plant);
      leaf.scale.set(1, 1.5, 0.6);
      leaf.position.set(px + Math.cos(a) * 0.04, R.win.y0 + 0.16 + (i % 2) * 0.04, -R.win.reveal / 2 + 0.01 + Math.sin(a) * 0.03);
      leaf.rotation.z = Math.cos(a) * 0.5;
      leaf.castShadow = true;
      g.add(leaf);
    }
  }
  const left = L.runs.find((r) => r.id === 'left');
  if (left) {
    // Schneidebrett + Schale auf der linken Zeile
    const free = left.modules.find((m) => m.type === 'base' && m.w >= 0.45);
    if (free) {
      const c = left.point((free.s0 + free.s1) / 2, 0.3);
      const board = boxMM(c[0] - 0.14, c[0] + 0.12, y, y + 0.02, c[1] - 0.2, c[1] + 0.2, D.board);
      board.rotation.y = 0.12;
      g.add(board);
      const bowlZ = c[1] + 0.34;
      if (bowlZ < R.D - 0.1) {
        const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), D.ceramicWhite);
        bowl.material = D.ceramicWhite;
        bowl.position.set(c[0] - 0.02, y + 0.11, bowlZ);
        bowl.castShadow = true;
        g.add(bowl);
        for (let i = 0; i < 4; i++) {
          const f = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), i % 2 ? D.fruit : D.fruit2);
          f.position.set(c[0] - 0.02 + Math.cos(i * 1.7) * 0.05, y + 0.035 + 0.02, bowlZ + Math.sin(i * 1.7) * 0.05);
          f.castShadow = true;
          g.add(f);
        }
      }
    }
  }
  // Kaffeemaschine in der Ecke hinten links
  const back = L.runs.find((r) => r.id === 'back');
  if (back && back.modules[0]?.s0 < 0.01) {
    g.add(boxMM(0.08, 0.36, y, y + 0.36, 0.06, 0.42, D.metal));
    g.add(boxMM(0.12, 0.32, y + 0.25, y + 0.33, 0.42, 0.425, D.ceramicDark));
    g.add(cyl(0.04, 0.035, 0.09, D.ceramicWhite, 0.22, y + 0.045, 0.37));
  }
  // Theke: Vase / Karaffe
  const pen = L.runs.find((r) => r.id === 'pen');
  if (pen && pen.overhang > 0.1) {
    const p = pen.point(pen.length * 0.72, -pen.overhang * 0.15);
    g.add(cyl(0.045, 0.06, 0.22, D.ceramicDark, p[0], y + 0.11, p[1]));
    const stem = rod([p[0], y + 0.2, p[1]], [p[0] + 0.03, y + 0.42, p[1]], 0.004, D.plant);
    g.add(stem);
  }
  g.traverse((o) => { o.userData.deco = true; });
  return g;
}
