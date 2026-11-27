// Erzeugt die Maßketten (als reine Daten) für Raum, Fenster, rechte Wand,
// Möbel und Höhen. Gezeichnet werden sie in scene/annotations.js.
import { fmtShort } from './format.js';
import { NORM } from '../data/standards.js';

/**
 * Dimension: { cat, a:[x,y,z], b:[x,y,z], dir:[x,y,z], off, text, status, note }
 * cat: raum | fenster | rechts | moebel | hoehen | abstaende
 */
export function roomDims(R, statusOf) {
  const dims = [];
  const { W, D, DR, H, win, front } = R;
  const st = (k) => statusOf(k);
  const push = (d) => dims.push(d);

  // ---------------- Raum ----------------
  push({ cat: 'raum', a: [0, H, 0], b: [W, H, 0], dir: [0, 0, -1], off: 0.5, value: W, status: st('backWidth'), label: 'Rückwand' });
  push({ cat: 'raum', a: [0, H, 0], b: [0, H, D], dir: [-1, 0, 0], off: 0.4, value: D, status: st('leftDepth'), label: 'Linke Wand' });
  push({ cat: 'raum', a: [W, H, 0], b: [W, H, DR], dir: [1, 0, 0], off: 0.36, value: DR, status: st('rightDepth'), label: 'Rechte Wand' });
  push({ cat: 'raum', a: [0, 0, D], b: [0, H, D], dir: [-1, 0, 0], off: 0.32, value: H, status: st('height'), label: 'Raumhöhe', tick: [0, 0, 1] });
  // vorne quer gemessen (parallel zur Rückwand)
  push({ cat: 'raum', a: [0, 0.01, D], b: [W, 0.01, D], dir: [0, 0, 1], off: 0, value: v(R, 'frontWidth'), status: st('frontWidth'), label: 'Vorne quer (links → rechts)' });
  // schräge Vorderkante
  if (DR - D > 0.01) {
    push({
      cat: 'raum', a: [0, 0.01, D], b: [W, 0.01, DR], dir: [-front.u[1], 0, front.u[0]], off: 0.22,
      value: front.len, status: 'abgeleitet', label: 'Schräge Vorderkante (berechnet)',
    });
    push({ cat: 'raum', a: [W, 0.01, D], b: [W, 0.01, DR], dir: [1, 0, 0], off: 0.12, value: DR - D, status: 'abgeleitet', label: 'Rechts länger als links' });
  }

  // ---------------- Fenster ----------------
  const yc = win.y0 - 0.1;
  const z0 = 0.012;
  const leftGeo = win.x0;
  const rightGeo = W - win.x1;
  const leftOk = Math.abs(leftGeo - win.measuredLeft) < 0.005;
  const rightOk = Math.abs(rightGeo - win.measuredRight) < 0.005;
  push({
    cat: 'fenster', a: [0, yc, z0], b: [win.x0, yc, z0], dir: [0, 0, 1], off: 0.0, tick: [0, 1, 0],
    value: leftGeo, status: leftOk ? st('winLeft') : 'konflikt', label: 'Linke Wand → Fenster',
    text: leftOk ? null : `${fmtShort(win.measuredLeft)} gem. / ${fmtShort(leftGeo)}`,
  });
  push({ cat: 'fenster', a: [win.x0, yc, z0], b: [win.x1, yc, z0], dir: [0, 0, 1], off: 0.0, tick: [0, 1, 0], value: win.w, status: st('winWidth'), label: 'Fensterbreite' });
  push({
    cat: 'fenster', a: [win.x1, yc, z0], b: [W, yc, z0], dir: [0, 0, 1], off: 0.0, tick: [0, 1, 0],
    value: rightGeo, status: rightOk ? st('winRight') : 'konflikt', label: 'Fenster → rechte Wand',
    text: rightOk ? null : `${fmtShort(win.measuredRight)} gem. / ${fmtShort(rightGeo)}`,
  });
  if (win.conflict) {
    push({
      cat: 'fenster', a: [0, yc - 0.17, z0], b: [W, yc - 0.17, z0], labelShift: [-0.45, 0, 0], dir: [0, 0, 1], off: 0.0, tick: [0, 1, 0], value: W, status: 'konflikt',
      label: 'Summe der Fenstermaße', text: `Σ ${fmtShort(win.sum)} ≠ ${fmtShort(W)}`,
    });
  }
  const xv = Math.min(W - 0.03, win.x1 + Math.max(0.035, (W - win.x1) / 2));
  push({ cat: 'fenster', a: [xv, 0, z0], b: [xv, win.y0, z0], dir: [0, 0, 1], off: 0.0, tick: [1, 0, 0], value: win.y0, status: st('winSill'), label: 'Boden → Fenster (Brüstung)' });
  push({ cat: 'fenster', a: [xv, win.y0, z0], b: [xv, win.y1, z0], dir: [0, 0, 1], off: 0.0, tick: [1, 0, 0], value: win.h, status: win.h < 0.2 ? 'konflikt' : 'abgeleitet', label: 'Fensterhöhe (berechnet)' });
  push({ cat: 'fenster', a: [xv, win.y1, z0], b: [xv, H, z0], dir: [0, 0, 1], off: 0.0, tick: [1, 0, 0], value: H - win.y1, status: st('winTopGap'), label: 'Fenster → Decke' });
  // Fensternische (Tiefe bis zur Scheibe)
  const xr0 = win.x0 + 0.12;
  push({ cat: 'fenster', a: [xr0, win.y0 + 0.01, 0], b: [xr0, win.y0 + 0.01, -win.reveal], dir: [0, 1, 0], off: 0, value: win.reveal, status: st('winReveal'), label: 'Fensternische: Wand → Glas' });

  // ---------------- Rechte Wand ----------------
  const n = R.right.niche;
  const door = R.right.door;
  const yr = H - 0.1;
  const xr = W - 0.01;
  const segs = [
    [0, n.z0, st('fridgeOffset'), 'Ecke → Kühlschrank-Aussparung'],
    [n.z0, n.z1, st('nicheWidth'), 'Kühlschrank-Aussparung'],
    [n.z1, door.frameZ0, st('doorGap'), 'Aussparung → Türrahmen'],
    [door.frameZ0, door.z0, st('doorFrame'), 'Türrahmen'],
    [door.z0, door.z1, st('doorWidth'), 'Durchgang Speisekammer'],
    [door.z1, door.frameZ1, st('doorFrame'), 'Türrahmen'],
    [door.frameZ1, DR, st('restAfterDoor'), 'Türrahmen → vorderes Wandende'],
  ];
  for (const [a, b, s2, label] of segs) {
    push({ cat: 'rechts', a: [xr, yr, a], b: [xr, yr, b], dir: [-1, 0, 0], off: 0.0, tick: [0, 1, 0], value: b - a, status: s2, label, small: b - a < 0.12 });
  }
  push({ cat: 'rechts', a: [xr, 1.6, door.frameZ0], b: [xr, 1.6, door.frameZ1], dir: [-1, 0, 0], off: 0.0, tick: [0, 1, 0], value: door.frameZ1 - door.frameZ0, status: 'abgeleitet', label: 'Tür inkl. Rahmen' });
  if (n.depth > 0.01) {
    const yy = n.height < H ? n.height - 0.05 : H - 0.25;
    push({ cat: 'rechts', a: [W, yy, n.z1 - 0.06], b: [W + n.depth, yy, n.z1 - 0.06], dir: [0, 1, 0], off: 0.0, value: n.depth, status: st('nicheDepth'), label: 'Tiefe der Aussparung' });
  }
  push({ cat: 'rechts', a: [xr, 0, door.z0 + 0.12], b: [xr, door.h, door.z0 + 0.12], dir: [-1, 0, 0], off: 0.0, tick: [0, 0, 1], value: door.h, status: st('doorHeight'), label: 'Türhöhe (Durchgang)' });
  const rad = R.right.radiator;
  if (R.right.rest.len > 0.15) {
    push({ cat: 'rechts', a: [W - rad.depth, rad.y1 + 0.03, rad.z0], b: [W - rad.depth, rad.y1 + 0.03, rad.z1], dir: [0, 1, 0], off: 0.0, value: rad.w, status: st('radWidth'), label: 'Heizkörper Breite' });
    push({ cat: 'rechts', a: [W - rad.depth - 0.01, rad.y0, rad.z1 + 0.04], b: [W - rad.depth - 0.01, rad.y1, rad.z1 + 0.04], dir: [-1, 0, 0], off: 0.0, tick: [0, 0, 1], value: rad.y1 - rad.y0, status: st('radHeight'), label: 'Heizkörper Höhe' });
    push({ cat: 'rechts', a: [W - rad.depth - 0.02, rad.y0 - 0.05, door.frameZ1], b: [W - rad.depth - 0.02, rad.y0 - 0.05, rad.z0], dir: [-1, 0, 0], off: 0.0, tick: [0, 1, 0], value: rad.z0 - door.frameZ1, status: st('radOffset'), label: 'Türrahmen → Heizkörper', small: true });
  }
  return dims;
}

const v = (R, k) => R.values[k];

/** Winkel an der schrägen Vorderkante */
export function roomAngles(R) {
  const { W, D, DR, front } = R;
  if (DR - D < 0.01) return [];
  return [
    { cat: 'raum', center: [0, 0.02, D], from: [0, -1], to: front.u, r: 0.38, value: front.angleLeft, status: 'abgeleitet', label: 'Winkel vorne links (berechnet)' },
    { cat: 'raum', center: [W, 0.02, DR], from: [-front.u[0], -front.u[1]], to: [0, -1], r: 0.38, value: front.angleRight, status: 'abgeleitet', label: 'Winkel vorne rechts (berechnet)' },
  ];
}

/** Möbel-Maßketten: Modulbreiten, Tiefen, Höhen */
export function layoutDims(L) {
  const dims = [];
  const { P, R } = L;
  const push = (d) => dims.push(d);

  for (const run of L.runs) {
    const y = 0.012;
    const b = run.depth + 0.12;
    for (const m of run.modules) {
      if (m.w < 0.004 || m.type === 'gap') continue;
      let a0 = m.s0;
      let a1 = m.s1;
      let text = null;
      if (m.type === 'corner') {
        if (m.blindAt === 'start') a0 = m.s0 + m.blind;
        else a1 = m.s1 - m.blind;
        text = `${fmtShort(a1 - a0)} (Eck ${fmtShort(m.w)})`;
      }
      const p0 = run.point(a0, b);
      const p1 = run.point(a1, b);
      push({
        cat: 'moebel', a: [p0[0], y, p0[1]], b: [p1[0], y, p1[1]], dir: [run.n[0], 0, run.n[1]], off: 0, value: m.w,
        status: 'planung', label: m.label, text, small: m.w < 0.12,
      });
    }
    // Zeilentiefe
    const last = run.modules.at(-1);
    if (last) {
      const aEnd = last.s1;
      const y2 = P.worktopHeight + 0.02;
      const ov = run.overhang || 0;
      const p0 = run.point(aEnd + 0.03, -ov);
      const p1 = run.point(aEnd + 0.03, run.depth);
      if (run.wall !== 'back' || run.modules.some((m) => m.type !== 'tall')) {
        push({
          cat: 'moebel', a: [p0[0], y2, p0[1]], b: [p1[0], y2, p1[1]], dir: [run.u[0], 0, run.u[1]], off: 0.06,
          value: run.depth + ov, status: 'planung', label: ov ? 'Tiefe inkl. Theken-Überstand' : 'Tiefe Arbeitsplatte',
        });
      }
    }
  }
  for (const run of L.uppers) {
    const y = run.bottom - 0.015;
    const b = run.depth + 0.01;
    for (const m of run.modules) {
      if (m.w < 0.004 || m.type === 'gap') continue;
      const p0 = run.point(m.s0, b);
      const p1 = run.point(m.s1, b);
      const yy = m.type === 'shelf' ? m.y - 0.06 : y;
      push({ cat: 'moebel', a: [p0[0], yy, p0[1]], b: [p1[0], yy, p1[1]], dir: [0, -1, 0], off: 0.0, value: m.w, status: 'planung', label: m.label });
    }
  }

  // ---------------- Höhen ----------------
  // Kette an der Front der linken Zeile (oder hinten), wo Oberschränke hängen
  const upLeft = L.uppers.find((u) => u.wall === 'left' && u.modules.some((m) => m.type === 'upper'));
  const leftRun = L.runs.find((r) => r.id === 'left');
  let hx;
  let hz;
  if (upLeft && leftRun) {
    const m = upLeft.modules.find((mm) => mm.type === 'upper');
    hz = upLeft.origin[1] + m.s0 + 0.08;
    hx = 0.62;
  } else {
    hx = 0.62;
    hz = 1.2;
  }
  const hdir = [1, 0, 0];
  const chain = [
    [0, P.plinth, 'Sockel'],
    [P.plinth, P.worktopHeight, 'Korpus + Arbeitsplatte'],
  ];
  if (upLeft) {
    chain.push([P.worktopHeight, P.upperBottom, 'Arbeitsplatte → Oberschrank']);
    chain.push([P.upperBottom, R.H, 'Oberschrank (deckenhoch)']);
  }
  for (const [a, b, label] of chain) {
    push({ cat: 'hoehen', a: [hx, a, hz], b: [hx, b, hz], dir: hdir, off: 0.0, value: b - a, status: 'planung', label });
  }
  push({ cat: 'hoehen', a: [hx, 0, hz], b: [hx, P.worktopHeight, hz], dir: hdir, off: 0.16, value: P.worktopHeight, status: 'planung', label: 'Arbeitshöhe', strong: true });

  // Hochschrank mit Backofen
  for (const run of L.runs) {
    for (const m of run.modules) {
      if (m.type !== 'tall' || m.config !== 'oven') continue;
      const ob = m.ovenBottom ?? NORM.ovenBottomTall;
      const ot = ob + 0.595;
      const ct = ot + 0.003 + 0.455;
      const p = run.point((m.s0 + m.s1) / 2 + 0.12, run.depth + 0.03);
      const a = [p[0], 0, p[1]];
      const c = (y) => [a[0], y, a[2]];
      const dir = [run.n[0], 0, run.n[1]];
      const tick = [run.u[0], 0, run.u[1]];
      push({ cat: 'hoehen', a: c(0), b: c(ob), dir, tick, off: 0, value: ob, status: 'planung', label: 'Boden → Backofen-Unterkante' });
      push({ cat: 'hoehen', a: c(ob), b: c(ot), dir, tick, off: 0, value: ot - ob, status: 'planung', label: 'Backofen (Nische 60)' });
      push({ cat: 'hoehen', a: c(ot), b: c(ct), dir, tick, off: 0, value: ct - ot, status: 'planung', label: 'Kompaktgerät (Nische 45)' });
    }
  }
  // Fensterbrüstung über Arbeitsplatte (Platz für Armatur)
  const back = L.runs.find((r) => r.id === 'back');
  if (back && R.win.y0 > P.worktopHeight) {
    const sink = back.modules.find((m) => m.type === 'sink');
    const x = sink ? Math.min(R.win.x1 - 0.05, Math.max(R.win.x0 + 0.05, (sink.s0 + sink.s1) / 2 + 0.2)) : R.win.cx;
    push({ cat: 'hoehen', a: [x, P.worktopHeight, 0.05], b: [x, R.win.y0, 0.05], dir: [0, 0, 1], tick: [1, 0, 0], off: 0, value: R.win.y0 - P.worktopHeight, status: 'abgeleitet', label: 'Arbeitsplatte → Fenster (Platz für Armatur)' });
  }
  return dims;
}

/** Orientierungs-Beschriftungen */
export function roomLabels(R) {
  const { W, D, H, win } = R;
  const n = R.right.niche;
  const door = R.right.door;
  const rad = R.right.radiator;
  const out = [
    { text: 'Fenster', pos: [win.cx, win.y1 + 0.08, 0.02], kind: 'room' },
    { text: 'Speisekammer', pos: [W - 0.02, door.h + door.frame + 0.08, (door.z0 + door.z1) / 2], kind: 'room' },
    { text: 'Kühlschrank-Nische', pos: [W - 0.12, 1.05, (n.z0 + n.z1) / 2], kind: 'room' },
    { text: 'Esszimmer (offen)', pos: [W / 2, 0.02, Math.max(D, R.DR) + 1.0], kind: 'room big' },
  ];
  if (R.right.rest.len > 0.15) out.push({ text: 'Heizkörper', pos: [W - 0.12, rad.y1 + 0.12, (rad.z0 + rad.z1) / 2], kind: 'room' });
  return out;
}
