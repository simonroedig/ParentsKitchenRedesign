// Die Planungsvarianten. Jede Funktion baut aus Raum (R) und Planungsparametern
// (P) ein komplettes Layout. Alles ist parametrisch – ändern sich die Raummaße,
// passen sich die Zeilen automatisch an (bzw. melden, dass etwas nicht passt).

import { Layout, mod, planHeights } from './layout.js';
import { NORM } from '../data/standards.js';

export const VARIANT_META = {
  bestand: {
    id: 'bestand',
    tab: 'Bestand',
    name: 'Bestand – so ist es heute',
    description:
      'Die heutige Küche (ca. 25 Jahre alt), nachgebaut aus der Beschreibung: Spüle hinten links in der Ecke, ' +
      'Arbeitsfläche entlang der linken Wand, vorne eine Halbinsel mit Kochfeld + Backofen und runder Theke ' +
      'Richtung Esszimmer. Dunstabzug an der Decke, Spülmaschine rechts unterm Fenster.',
    pros: ['Viel Arbeitsfläche', 'Theke mit Sitzplätzen'],
    cons: [
      'Spüle in der Ecke – wenig Tageslicht, unbequem',
      'Backofen ganz unten – viel Bücken',
      'Dunstabzug hängt von der Decke und versperrt den Blick',
    ],
    note: 'Möbelmaße im Bestand sind geschätzt – es geht nur um den Vergleich.',
  },
  a: {
    id: 'a',
    tab: 'Entwurf A',
    name: 'Entwurf A – Halbinsel klassisch',
    description:
      'Bewährte Aufteilung wie heute, modern umgesetzt: durchgehende Arbeitsfläche an der linken Wand und ' +
      'eine Halbinsel mit Kochfeld und integriertem Abzug (zieht nach unten ab – keine Haube mehr an der Decke). ' +
      'Backofen wie bisher unter dem Kochfeld. Theke mit Hockern Richtung Esszimmer.',
    pros: [
      'Kochen mit Blick ins Esszimmer – nichts hängt mehr von der Decke',
      'Viel Arbeitsfläche und die meisten Oberschränke',
      'Vertraute Abläufe wie bisher',
    ],
    cons: [
      'Backofen unten – man muss sich bücken',
      'Halbinsel kurz: rechts neben dem Kochfeld kaum Abstellfläche',
      'Backofen unter einem Kochfeldabzug geht nur bei bestimmten Modellen',
    ],
  },
  b: {
    id: 'b',
    tab: 'Entwurf B',
    name: 'Entwurf B – Halbinsel + Backofen auf Greifhöhe',
    description:
      'Wie Entwurf A, aber der Backofen wandert in einen Hochschrank hinten an der linken Wand ' +
      '(Unterkante ca. 88 cm), darüber Platz für Mikrowelle oder Dampfgarer. Kein Bücken mehr – ' +
      'gut fürs Älterwerden. Unter dem Kochfeld breite Auszüge für Töpfe und Pfannen.',
    pros: [
      'Backofen rückenschonend auf Greifhöhe',
      'Platz für ein Kompaktgerät (Mikrowelle / Dampfgarer)',
      'Freie Modellwahl beim Kochfeld (kein Backofen darunter nötig)',
      'Lange Arbeitsfläche direkt neben dem Kochfeld',
    ],
    cons: [
      'Der Hochschrank teilt die linke Zeile',
      'Etwas weniger Oberschränke',
      'Gleich kurze Halbinsel wie in Entwurf A',
    ],
  },
  c: {
    id: 'c',
    tab: 'Entwurf C',
    name: 'Entwurf C – offen, ohne Halbinsel',
    description:
      'Die Küche öffnet sich in voller Breite zum Esszimmer. Kochfeld mit Abzug an der linken Wand, ' +
      'vorne links deckenhohe Hochschränke (Backofen auf Greifhöhe + Vorratsschrank).',
    pros: [
      'Sehr offen und hell – freier Zugang in voller Breite',
      'Backofen auf Greifhöhe + Vorratsschrank',
      'Größte freie Bewegungsfläche',
    ],
    cons: [
      'Beim Kochen Blick zur Wand statt ins Esszimmer',
      'Keine Theke / keine Sitzplätze',
      'Am wenigsten Arbeitsfläche',
    ],
  },
  d: {
    id: 'd',
    tab: 'Entwurf D',
    name: 'Entwurf D – wie C, plus Arbeits-Halbinsel',
    description:
      'Wie Entwurf C mit dem Kochfeld an der linken Wand – aber vorne bleibt eine Halbinsel wie heute, ' +
      'nur ohne Kochfeld: freie Arbeitsfläche zum Schnippeln, wenn man reinkommt links. ' +
      'Zum Esszimmer hin ein offenes Eckregal und die Theke mit Hockern.',
    pros: [
      'Große freie Arbeitsfläche auf der Halbinsel – nichts Heißes, nichts Nasses',
      'Kochfeld an der Wand: Halbinsel bleibt frei und sicher',
      'Offenes Regal zum Esszimmer, Theke bleibt',
    ],
    cons: [
      'Beim Kochen Blick zur Wand statt ins Esszimmer',
      'Mit Spüle in der Ecke reicht der Platz nicht für den Hochschrank – Backofen dann unter dem Kochfeld',
      'Kein Vorratshochschrank',
    ],
  },
  e: {
    id: 'e',
    tab: 'Entwurf E',
    name: 'Entwurf E – Kochfeld in der Halbinsel, Backofen vorne links',
    description:
      'Das Kochfeld mit Abzug bleibt, wo es heute ist (Halbinsel, Blick ins Esszimmer). Der Backofen kommt ' +
      'auf Greifhöhe in einen Hochschrank vorne an der linken Wand – beim Reinkommen links. Zwischen Hochschrank ' +
      'und Halbinsel bleiben ca. 40–50 cm Abstellfläche für heiße Bleche. Rund um die Spüle Arbeitsfläche zum Schnippeln.',
    pros: [
      'Kochen mit Blick ins Esszimmer – wie heute',
      'Backofen auf Greifhöhe, nah am Kochfeld',
      'Arbeitsfläche links und rechts von der Spüle, Abstellfläche neben dem Backofen',
    ],
    cons: [
      'Der Hochschrank teilt die linke Arbeitsfläche',
      'Kein Vorratshochschrank',
      'Kurze Halbinsel: rechts vom Kochfeld wenig Abstellfläche',
    ],
  },
};

export const VARIANT_ORDER = ['bestand', 'a', 'b', 'c', 'd', 'e'];

/** Schenkellänge der diagonalen Eckspüle (Eckschrank 90 × 90) */
const CORNER_SINK = 0.90;

// ---------------------------------------------------------------------------
// Gemeinsame Bausteine
// ---------------------------------------------------------------------------

/** Fensterzeile je nach Spülen-Lage: in der Ecke (wie heute) oder unter dem Fenster */
function backRun(L) {
  return L.sinkCorner ? backRunCorner(L) : backRunModern(L);
}

function backRunCorner(L) {
  const { R } = L;
  cornerSink(L, CORNER_SINK, { inset: false, label: 'Eckspüle diagonal (Unterbaubecken) – Anschlüsse bleiben in der Ecke' });
  const back = L.baseRun({
    id: 'back', label: 'Fensterzeile (Rückwand)', origin: [0, 0], u: [1, 0], n: [0, 1],
    length: R.W, start: CORNER_SINK, wall: 'back',
  });
  back
    .add(mod.dishwasher(0.60, { label: 'Geschirrspüler 60 direkt rechts neben der Spüle' }))
    .add(mod.drawers('fill', 'Unterschrank mit Auszügen – Arbeitsfläche unterm Fenster', { fronts: 'drawers3' }));
  return back;
}

/** Linke Zeile: beginnt hinter der Eckspüle bzw. hinter dem Eckschrank der Fensterzeile */
function leftRun(L) {
  const z0 = L.sinkCorner ? CORNER_SINK : NORM.baseDepth;
  const left = L.baseRun({
    id: 'left', label: 'Linke Zeile', origin: [0, z0], u: [0, 1], n: [1, 0],
    length: L.R.D - z0, wall: 'left',
  });
  left.continuesAtStart = !L.sinkCorner; // Arbeitsplatte läuft über Eck weiter
  left.endPanel = true;
  return left;
}

/** Oberschränke an der linken Wand: Lücke über Hochschränken, Wandboard über dem Kochfeld */
function uppersLeft(L, left, { a0 = 0.35, label = 'Oberschränke linke Wand (deckenhoch)' } = {}) {
  const { R, P } = L;
  left.layout();
  const z = (sv) => left.origin[1] + sv;
  const blocks = left.modules
    .filter((m) => m.type === 'tall' || m.hob)
    .map((m) => ({ z0: z(m.s0), z1: z(m.s1), kind: m.type === 'tall' ? 'gap' : 'shelf' }))
    .sort((p, q) => p.z0 - q.z0);
  const pieces = [];
  let cur = a0;
  const pushUpper = (len) => {
    if (len <= 0.001) return;
    if (len < 0.25) { pieces.push(mod.gap(len)); return; }
    const n = Math.ceil(len / 0.62 - 1e-6);
    for (let i = 0; i < n; i++) pieces.push(mod.upper(len / n));
  };
  for (const bl of blocks) {
    if (bl.z1 <= cur) continue;
    const st = Math.max(cur, bl.z0);
    pushUpper(st - cur);
    if (bl.kind === 'shelf') pieces.push(mod.shelf(bl.z1 - st, { y: P.upperBottom + 0.30, label: 'Wandboard Eiche über dem Kochfeld' }));
    else pieces.push(mod.gap(bl.z1 - st));
    cur = bl.z1;
  }
  pushUpper(R.D - cur);
  L.upperRun({ id: 'up-left', wall: 'left', a0, a1: R.D, bottom: P.upperBottom, top: R.H, label, pieces });
}

function setupModern(L, P) {
  L.angled = P.peninsulaAngle === 'schraeg';
  L.sinkCorner = P.sinkPos !== 'fenster';
}

function backRunModern(L) {
  const { R } = L;
  const back = L.baseRun({
    id: 'back', label: 'Fensterzeile (Rückwand)', origin: [0, 0], u: [1, 0], n: [0, 1],
    length: R.W, wall: 'back',
  });
  back
    .add(mod.corner(1.00, 0.60, 'start', 'Eckschrank 100 mit Eckauszug (z. B. „Magic Corner“)'))
    .add(mod.sink(0.60, { label: 'Spülenschrank 60 – Unterbaubecken unterm Fenster, Abfalltrennung' }))
    .add(mod.dishwasher(0.60))
    .add(mod.filler('Passblende zur Wand (Tür-/Griffabstand)'));
  return back;
}

/**
 * Lage der Halbinsel: „schräg“ = parallel zur schrägen Vorderkante des Raums
 * (wie die heutige Halbinsel), „gerade“ = rechtwinklig zur linken Wand.
 * Die Rückseite der Halbinsel (Esszimmerseite) beginnt an der linken Wand bei (0, D).
 */
export function peninsulaFrame(R, angled = true) {
  const a = angled ? R.front.alpha : 0;
  const u = [Math.cos(a), Math.sin(a)];
  const n = [Math.sin(a), -Math.cos(a)]; // Fronten zeigen in die Küche
  const d = NORM.baseDepth;
  const x0 = NORM.baseDepth; // Frontlinie der linken Zeile
  // Laufposition, an der die Küchenkante der Halbinsel die Front der linken Zeile trifft
  const aIn = (x0 - n[0] * d) / u[0];
  // ab hier kollidieren rechtwinklige Module nicht mehr mit der linken Zeile
  const aS = Math.max(x0 / u[0], aIn);
  const zIn = R.D + u[1] * aIn + n[1] * d;
  return { origin: [0, R.D], u, n, alpha: a, aIn, aS, zIn };
}

/** Arbeitsplatte der Halbinsel inkl. Dreieck vor der linken Zeile und Theken-Überstand */
function peninsulaWorktop(r, R) {
  const d = r.depth;
  const ov = r.overhang;
  const aEnd = r.modules.at(-1)?.s1 ?? r.length;
  const x0 = NORM.baseDepth;
  const pts = [[x0, r.point(r.start, d)[1]], r.point(aEnd, d), r.point(aEnd, -ov)];
  if (ov > 0.001) {
    const aW = (0 - r.origin[0] + r.n[0] * ov) / r.u[0];
    pts.push(r.point(aW, -ov), [0, R.D]);
  } else {
    pts.push([0, R.D]);
  }
  pts.push([x0, R.D]);
  return pts;
}

function peninsula(L, modules, { rounded = false, length, overhang, label = 'Halbinsel' } = {}) {
  const { R, P } = L;
  const f = peninsulaFrame(R, L.angled);
  const pen = L.baseRun({
    id: 'pen', label, origin: f.origin, u: f.u, n: f.n,
    length: length ?? P.peninsulaLength, start: f.aIn,
    overhang: overhang ?? P.barOverhang, overhangStart: 0,
    backPanel: true, waterfallEnd: !rounded,
  });
  pen.alpha = f.alpha;
  pen.continuesAtStart = true; // Eckfeld der linken Zeile gehört zur Arbeitsfläche
  pen.freeEnd = true;
  if (f.aS - f.aIn > 0.003) {
    pen.add(mod.panel(f.aS - f.aIn, 'Passstück (schräger Anschluss an die linke Zeile)', { wedge: true }));
  }
  for (const m of modules) pen.add(m);
  pen.worktopPoly = (r) => peninsulaWorktop(r, R);
  return pen;
}

/**
 * Diagonale Eckspüle (Bestand): Eckschrank c × c mit schräger Front und 45° gedrehtem Becken.
 * Fügt ein eigenes Arbeitsplatten-Stück mit Ausschnitt hinzu.
 */
function cornerSink(L, c, { inset = true, label = 'Eckspüle diagonal im 45°-Winkel (Bestand)' } = {}) {
  const d = NORM.baseDepth;
  const poly = [[0, 0], [c, 0], [c, d], [d, c], [0, c]];
  const dd = [Math.SQRT1_2, Math.SQRT1_2]; // Richtung in den Raum (45°)
  const ee = [Math.SQRT1_2, -Math.SQRT1_2]; // entlang der schrägen Front
  const frontDist = (c + d) / Math.SQRT2; // Abstand der Front-Diagonale von der Ecke
  const bc = frontDist - 0.08 - 0.20;
  const center = [dd[0] * bc, dd[1] * bc];
  const bw = 0.45;
  const bd = 0.40;
  const corner = (se, sd) => [center[0] + ee[0] * se * bw / 2 + dd[0] * sd * bd / 2, center[1] + ee[1] * se * bw / 2 + dd[1] * sd * bd / 2];
  const hole = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
  (L.extraWorktops ||= []).push({
    runId: 'corner', poly, holes: [hole], hobs: [],
    walls: [{ wall: 'back', a0: 0, a1: c }, { wall: 'left', a0: 0, a1: c }],
  });
  L.item({
    type: 'cornerSink', c, d, center, basin: { w: bw, d: bd }, rot: Math.PI / 4, inset,
    faucet: [center[0] - dd[0] * (bd / 2 + 0.05), center[1] - dd[1] * (bd / 2 + 0.05)],
    label,
    aabb: { minX: 0, maxX: c, minZ: 0, maxZ: c },
  });
}

/** Wie weit der Eckschrank der linken Zeile verdeckt ist (bis zur Halbinsel) */
function leftCornerBlind(L) {
  const f = peninsulaFrame(L.R, L.angled);
  return Math.max(0.3, L.R.D - f.zIn);
}

function fridgeInNiche(L, { finish = 'steel', height = NORM.fridgeHeight, label } = {}) {
  const { R } = L;
  const n = R.right.niche;
  const w = NORM.fridgeWidth;
  const d = NORM.fridgeDepth;
  const h = Math.min(height, n.height - 0.02, R.H - 0.02);
  const backX = R.W + n.depth - 0.02;
  const frontX = backX - d;
  const zc = (n.z0 + n.z1) / 2;
  return L.item({
    type: 'fridge', finish,
    label: label || 'Kühl-Gefrier-Kombination (Standgerät, 60 cm breit)',
    x0: frontX, x1: backX, z0: zc - w / 2, z1: zc + w / 2, h,
    aabb: { minX: frontX, maxX: backX, minZ: zc - w / 2, maxZ: zc + w / 2 },
  });
}

function stools(L, { style = 'modern', label = 'Barhocker (Sitzhöhe ca. 65 cm)', seat, dist } = {}) {
  const { P } = L;
  const pen = L.runs.find((r) => r.id === 'pen');
  if (!pen || pen.overhang < 0.12) return;
  const len = pen.length;
  const count = Math.max(1, Math.min(3, Math.floor((len + 0.05) / 0.58)));
  const step = len / count;
  for (let i = 0; i < count; i++) {
    const [x, z] = pen.point(step * (i + 0.5), -pen.overhang - (dist ?? 0.06));
    L.item({ type: 'stool', style, x, z, seat: seat ?? P.worktopHeight - 0.27, label, obstacle: false });
  }
}

/** Oberschrank links vom Fenster (Rückwand) */
function upperBackLeft(L) {
  const { R, P } = L;
  const a1 = R.win.x0 - 0.03;
  if (a1 >= 0.28) {
    L.upperRun({
      id: 'up-back', wall: 'back', a0: 0, a1, bottom: P.upperBottom, top: R.H,
      label: 'Oberschrank links vom Fenster', maxW: 0.65,
    });
  }
}

// ---------------------------------------------------------------------------
// Varianten
// ---------------------------------------------------------------------------

export function buildBestand(R) {
  const P = planHeights({
    worktopHeight: 0.90, worktopThickness: 0.038, upperGap: 0.55,
    peninsulaLength: 1.30, barOverhang: 0.35,
  }, R.H);
  const L = new Layout(R, P, VARIANT_META.bestand);
  L.styleOverride = 'bestand';
  L.angled = true; // die heutige Halbinsel folgt der schrägen Vorderkante

  // Eckspüle: diagonal (45°) in der Ecke hinten links
  const C = 0.90;
  cornerSink(L, C, { inset: true });

  const left = L.baseRun({
    id: 'left', label: 'Linke Zeile', origin: [0, C], u: [0, 1], n: [1, 0], length: R.D - C, wall: 'left',
  });
  left.endPanel = true;
  left
    .add(mod.drawers(0.60, 'Unterschrank mit Schubladen (Bestand)'))
    .add(mod.door(0.50, 'Unterschrank (Bestand)'))
    .add(mod.filler('Blende (Bestand)'))
    .add(mod.corner(0.70, Math.min(0.66, leftCornerBlind(L)), 'end', 'Eck-Leerraum zur Halbinsel (Bestand)'));

  const back = L.baseRun({
    id: 'back', label: 'Rückwand', origin: [0, 0], u: [1, 0], n: [0, 1], length: R.W, start: C, wall: 'back',
  });
  back
    .add(mod.door(0.50, 'Unterschrank (Bestand)'))
    .add(mod.drawers(0.30, 'Schmaler Unterschrank (Bestand)'))
    .add(mod.dishwasher(0.60, { label: 'Spülmaschine rechts unterm Fenster (Bestand)' }))
    .add(mod.filler());

  // Länge so, dass zwischen Halbinsel-Ecke und rechter Wand der gemessene Durchgang (ca. 90 cm) bleibt
  const pf = peninsulaFrame(R, true);
  const penLen = Math.max(pf.aS + 0.62, (R.W - R.values.entrancePassage - NORM.baseDepth * pf.n[0]) / pf.u[0]);
  const pen = peninsula(L, [
    mod.hobOven(0.60, {
      hob: { w: 0.58, d: 0.51, kind: 'ceran' },
      label: 'Ceran-Kochfeld + Backofen darunter (Bestand)',
    }),
    mod.filler('Abschluss (Bestand)'),
  ], { rounded: true, length: penLen, overhang: 0.40, label: 'Halbinsel mit runder Theke (schräg)' });
  pen.endPanel = true;
  // Theke als „Bauch“: von der linken Wand bis zum Ende durchgehend gerundet
  // (lokale Koordinaten a = entlang der Halbinsel, b = Tiefe, negativ = Richtung Esszimmer)
  const BELLY = 0.40;
  const belly = (t) => -BELLY * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2));
  pen.worktopPoly = (r) => {
    const d = r.depth;
    const Lp = r.length;
    const loc = [[Lp - 0.10, d]];
    arcLocal(loc, Lp - 0.10, d - 0.10, 0.10, Math.PI / 2, 0, 6);
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = 1 - i / steps;
      loc.push([t * Lp, belly(t)]);
    }
    const pts = loc.map(([aa, bb]) => {
      const p = r.point(aa, bb);
      return [Math.max(0, p[0]), p[1]];
    });
    return [[NORM.baseDepth, r.point(r.start, d)[1]], ...pts, [NORM.baseDepth, R.D]];
  };
  pen.bellyStools = [0.3, 0.72].map((t) => pen.point(t * pen.length, belly(t) - 0.14));
  pen.layout();

  L.upperRun({ id: 'up-back', wall: 'back', a0: 0, a1: Math.min(0.60, R.win.x0 - 0.02), bottom: P.upperBottom, top: R.H, label: 'Oberschrank (Bestand)' });
  L.upperRun({ id: 'up-left', wall: 'left', a0: 0.35, a1: R.D, bottom: P.upperBottom, top: R.H, label: 'Oberschränke (Bestand)' });

  fridgeInNiche(L, { finish: 'white', height: 1.70, label: 'Kühlschrank (Bestand)' });

  const hobMod = pen.modules.find((m) => m.hob);
  const hc = pen.point((hobMod.s0 + hobMod.s1) / 2, pen.depth - 0.32);
  L.item({
    type: 'hood', x: hc[0], z: hc[1], w: 0.90, d: 0.50, h: 0.22, rot: pen.theta,
    label: 'Dunstabzug an der Decke (Bestand)',
  });
  for (const [x, z] of pen.bellyStools) {
    L.item({ type: 'stool', style: 'wood', x, z, seat: 0.63, label: 'Hocker (Bestand)', obstacle: false });
  }
  return L.finalize();
}

export function buildA(R, P0) {
  const P = planHeights(P0, R.H);
  const L = new Layout(R, P, VARIANT_META.a);
  setupModern(L, P);
  backRun(L);
  const left = leftRun(L);
  if (L.sinkCorner) left.add(mod.drawers('fill', 'Unterschrank mit Auszügen (Restbreite)', { fronts: 'drawers3' }));
  else left.add(mod.filler('Passblende Innenecke')).add(mod.drawers(0.50, 'Unterschrank 50 – Besteck & Vorräte'));
  left
    .add(mod.drawers(0.60, 'Unterschrank 60 – Auszüge für Töpfe & Pfannen'))
    .add(mod.corner(1.10, leftCornerBlind(L), 'end', 'Eckschrank 110 zur Halbinsel (Eckauszug)'));

  peninsula(L, [
    mod.hobOven(0.60, { label: 'Kochfeld 60 mit integriertem Abzug + Backofen darunter' }),
    mod.filler('Abschluss Halbinsel'),
  ]);

  upperBackLeft(L);
  uppersLeft(L, left);
  fridgeInNiche(L);
  stools(L);
  return L.finalize();
}

export function buildB(R, P0) {
  const P = planHeights(P0, R.H);
  const L = new Layout(R, P, VARIANT_META.b);
  setupModern(L, P);
  backRun(L);
  const left = leftRun(L);
  left.continuesAtStart = false;
  if (L.sinkCorner) {
    left
      .add(mod.drawers('fill', 'Unterschrank (Arbeitsfläche links neben der Spüle)'))
      .add(mod.tallOven(0.60));
  } else {
    left
      .add(mod.filler('Passblende Innenecke'))
      .add(mod.tallOven(0.60))
      .add(mod.drawers(0.50, 'Unterschrank 50 – Besteck & Vorräte'));
  }
  left.add(mod.corner(1.10, leftCornerBlind(L), 'end', 'Eckschrank 110 zur Halbinsel (Eckauszug)'));

  peninsula(L, [
    mod.hob(0.60, { label: 'Kochfeld 60 mit integriertem Abzug, darunter Topf-Auszüge' }),
    mod.filler('Abschluss Halbinsel'),
  ]);

  upperBackLeft(L);
  uppersLeft(L, left);
  fridgeInNiche(L);
  stools(L);
  return L.finalize();
}

export function buildC(R, P0) {
  const P = planHeights(P0, R.H);
  const L = new Layout(R, P, VARIANT_META.c);
  setupModern(L, P);
  backRun(L);
  const left = leftRun(L);
  if (L.sinkCorner) {
    left
      .add(mod.drawers(0.30, 'Unterschrank 30 – Arbeitsfläche zwischen Spüle und Kochfeld'))
      .add(mod.hob(0.60, { label: 'Kochfeld 60 mit integriertem Abzug, darunter Topf-Auszüge' }))
      .add(mod.drawers(0.30, 'Unterschrank 30 – Auszüge'))
      .add(mod.tallOven(0.60))
      .add(mod.tallPantry('fill', { label: 'Apothekerschrank (schmaler Vorrats-Hochauszug, Restbreite)' }));
  } else {
    left
      .add(mod.filler('Passblende Innenecke'))
      .add(mod.drawers(0.20, 'Unterschrank 20 – Gewürz-/Flaschenauszug'))
      .add(mod.hob(0.60, { label: 'Kochfeld 60 mit integriertem Abzug, darunter Topf-Auszüge' }))
      .add(mod.drawers(0.30, 'Unterschrank 30 – Auszüge'))
      .add(mod.tallOven(0.60))
      .add(mod.tallPantry(0.60));
  }

  upperBackLeft(L);
  uppersLeft(L, left, { label: 'Oberschränke linke Wand' });
  fridgeInNiche(L);
  return L.finalize();
}

export function buildD(R, P0) {
  const P = planHeights(P0, R.H);
  const L = new Layout(R, P, VARIANT_META.d);
  setupModern(L, P);
  backRun(L);
  const left = leftRun(L);
  left.endPanel = false; // offenes Eckregal am Zeilenende
  if (L.sinkCorner) {
    left
      .add(mod.drawers(0.30, 'Unterschrank 30 – Arbeitsfläche zwischen Spüle und Kochfeld'))
      .add(mod.hobOven(0.60, { label: 'Kochfeld 60 mit integriertem Abzug + Backofen darunter' }))
      .add(mod.drawers('fill', 'Unterschrank mit Auszügen (Restbreite)', { fronts: 'drawers3' }));
  } else {
    left
      .add(mod.filler('Passblende Innenecke'))
      .add(mod.drawers(0.20, 'Unterschrank 20 – Gewürz-/Flaschenauszug'))
      .add(mod.hob(0.60, { label: 'Kochfeld 60 mit integriertem Abzug, darunter Topf-Auszüge' }))
      .add(mod.drawers(0.30, 'Unterschrank 30 – Auszüge'))
      .add(mod.tallOven(0.60));
  }
  left.add(mod.endShelf(leftCornerBlind(L)));

  peninsula(L, [
    mod.drawers(0.60, 'Halbinsel: Auszüge – oben freie Arbeitsfläche zum Schnippeln'),
    mod.filler('Abschluss Halbinsel'),
  ], { label: 'Arbeits-Halbinsel (ohne Kochfeld)' });

  upperBackLeft(L);
  uppersLeft(L, left, { label: 'Oberschränke linke Wand' });
  fridgeInNiche(L);
  stools(L);
  return L.finalize();
}

export function buildE(R, P0) {
  const P = planHeights(P0, R.H);
  const L = new Layout(R, P, VARIANT_META.e);
  setupModern(L, P);
  backRun(L);
  const left = leftRun(L);
  left.endPanel = false;
  // Hochschrank vorne links – aber mit ca. 40–50 cm Arbeitsfläche bis zur Halbinsel,
  // damit er nicht direkt neben der Kochstelle steht (Bleche dort abstellen)
  const oven = mod.tallOven(0.60, { label: 'Hochschrank vorne links: Backofen + Kompaktgerät auf Greifhöhe' });
  if (L.sinkCorner) {
    left
      .add(mod.drawers(0.40, 'Unterschrank 40 – Auszüge (links neben der Spüle)'))
      .add(oven)
      .add(mod.drawers('fill', 'Unterschrank mit Auszügen – Abstellfläche neben Backofen und Kochfeld', { fronts: 'drawers3' }));
  } else {
    left
      .add(mod.filler('Passblende Innenecke'))
      .add(mod.drawers(0.60, 'Unterschrank 60 – Auszüge für Töpfe & Pfannen'))
      .add(oven)
      .add(mod.drawers(0.50, 'Unterschrank 50 – Abstellfläche neben Backofen und Kochfeld'));
  }
  left.add(mod.endShelf(leftCornerBlind(L)));

  peninsula(L, [
    mod.hob(0.60, { label: 'Kochfeld 60 mit integriertem Abzug, darunter Topf-Auszüge' }),
    mod.filler('Abschluss Halbinsel'),
  ]);

  upperBackLeft(L);
  uppersLeft(L, left);
  fridgeInNiche(L);
  stools(L);
  return L.finalize();
}

export function buildVariant(id, R, P) {
  switch (id) {
    case 'bestand': return buildBestand(R);
    case 'a': return buildA(R, P);
    case 'b': return buildB(R, P);
    case 'c': return buildC(R, P);
    case 'd': return buildD(R, P);
    case 'e': return buildE(R, P);
    default: return buildA(R, P);
  }
}

function arcLocal(pts, ca, cb, r, t0, t1, steps) {
  for (let i = 1; i <= steps; i++) {
    const t = t0 + (t1 - t0) * (i / steps);
    pts.push([ca + Math.cos(t) * r, cb + Math.sin(t) * r]);
  }
}
