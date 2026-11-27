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
      'Bewährte Aufteilung wie heute, aber modern: Spüle mittig unter dem Fenster, Spülmaschine rechts daneben, ' +
      'durchgehende Arbeitsfläche an der linken Wand und eine Halbinsel mit Kochfeld und integriertem Abzug ' +
      '(zieht nach unten ab – keine Haube mehr an der Decke). Backofen wie bisher unter dem Kochfeld. ' +
      'Theke mit Hockern Richtung Esszimmer.',
    pros: [
      'Kochen mit Blick ins Esszimmer – nichts hängt mehr von der Decke',
      'Größte Arbeitsfläche und die meisten Oberschränke',
      'Spüle mit Tageslicht unter dem Fenster',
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
      'Wie Entwurf A, aber der Backofen wandert in einen Hochschrank an der linken Wand ' +
      '(Unterkante ca. 88 cm), darüber Platz für Mikrowelle oder Dampfgarer. Kein Bücken mehr – ' +
      'gut fürs Älterwerden. Unter dem Kochfeld breite Auszüge für Töpfe und Pfannen.',
    pros: [
      'Backofen rückenschonend auf Greifhöhe',
      'Platz für ein Kompaktgerät (Mikrowelle / Dampfgarer)',
      'Freie Modellwahl beim Kochfeld (kein Backofen darunter nötig)',
      'Lange Arbeitsfläche direkt neben dem Kochfeld',
    ],
    cons: [
      'Der Hochschrank teilt die linke Zeile – die Ecke hinten links wird zur Geräte-Nische (Kaffeemaschine)',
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
      'vorne links zwei deckenhohe Hochschränke (Backofen auf Greifhöhe + Vorratsschrank). ' +
      'Spüle und Spülmaschine unter dem Fenster.',
    pros: [
      'Sehr offen und hell – freier Zugang in voller Breite',
      'Backofen auf Greifhöhe + großer Vorratsschrank',
      'Größte freie Bewegungsfläche',
    ],
    cons: [
      'Beim Kochen Blick zur Wand statt ins Esszimmer',
      'Keine Theke / keine Sitzplätze',
      'Am wenigsten Arbeitsfläche',
    ],
  },
};

export const VARIANT_ORDER = ['bestand', 'a', 'b', 'c'];

// ---------------------------------------------------------------------------
// Gemeinsame Bausteine
// ---------------------------------------------------------------------------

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

function peninsula(L, modules, { rounded = false } = {}) {
  const { R, P } = L;
  const pen = L.baseRun({
    id: 'pen', label: 'Halbinsel', origin: [0, R.D], u: [1, 0], n: [0, -1],
    length: P.peninsulaLength, start: NORM.baseDepth,
    overhang: P.barOverhang, overhangStart: 0,
    backPanel: true, waterfallEnd: !rounded,
  });
  pen.continuesAtStart = true; // Eckfeld der linken Zeile gehört zur Arbeitsfläche
  pen.freeEnd = true;
  for (const m of modules) pen.add(m);
  return pen;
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

function stools(L, { style = 'modern' } = {}) {
  const { R, P } = L;
  const len = P.peninsulaLength;
  if (P.barOverhang < 0.12) return;
  const count = Math.max(1, Math.min(3, Math.floor((len + 0.05) / 0.58)));
  const step = len / count;
  for (let i = 0; i < count; i++) {
    const x = step * (i + 0.5);
    L.item({
      type: 'stool', style, x, z: R.D + P.barOverhang + 0.06, seat: P.worktopHeight - 0.27,
      label: 'Barhocker (Sitzhöhe ca. 65 cm)', obstacle: false,
    });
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

  const left = L.baseRun({
    id: 'left', label: 'Linke Zeile', origin: [0, 0], u: [0, 1], n: [1, 0], length: R.D, wall: 'left',
  });
  left.endPanel = true;
  left
    .add(mod.corner(1.10, 0.60, 'start', 'Eckschrank (Bestand)'))
    .add(mod.drawers(0.60, 'Unterschrank mit Schubladen (Bestand)'))
    .add(mod.door(0.50, 'Unterschrank (Bestand)'))
    .add(mod.filler('Blende (Bestand)'))
    .add(mod.corner(0.70, 0.60, 'end', 'Eck-Leerraum zur Halbinsel (Bestand)'));

  const back = L.baseRun({
    id: 'back', label: 'Rückwand', origin: [0, 0], u: [1, 0], n: [0, 1], length: R.W, start: 0.60, wall: 'back',
  });
  back
    .add(mod.sink(0.80, {
      inset: true, basin: { w: 0.36, d: 0.40 }, basinOffset: -0.17,
      label: 'Spüle mit Abtropffläche in der Ecke (Bestand)',
    }))
    .add(mod.drawers(0.30, 'Schmaler Unterschrank (Bestand)'))
    .add(mod.dishwasher(0.60, { label: 'Spülmaschine rechts unterm Fenster (Bestand)' }))
    .add(mod.filler());

  const pen = L.baseRun({
    id: 'pen', label: 'Halbinsel mit runder Theke', origin: [0, R.D], u: [1, 0], n: [0, -1],
    length: 1.30, start: 0.60, backPanel: true, overhang: 0.35, overhangStart: 0,
  });
  pen.freeEnd = true;
  pen.continuesAtStart = true;
  pen.endPanel = true;
  pen.add(mod.hobOven(0.60, {
    hob: { w: 0.58, d: 0.51, kind: 'ceran' },
    label: 'Ceran-Kochfeld + Backofen darunter (Bestand)',
  }));
  pen.add(mod.filler('Abschluss (Bestand)'));
  // runde Theke: über die Raumkante (2902 mm) hinaus
  pen.worktopPoly = (r) => {
    const D = R.D;
    const Lp = r.length;
    const pts = [[0.60, D - 0.60], [Lp - 0.10, D - 0.60]];
    arc(pts, Lp - 0.10, D - 0.50, 0.10, -Math.PI / 2, 0, 6);
    pts.push([Lp, D]);
    arc(pts, Lp - 0.40, D, 0.40, 0, Math.PI / 2, 14);
    pts.push([0, D + 0.40], [0, D], [0.60, D]);
    return pts;
  };

  L.upperRun({ id: 'up-back', wall: 'back', a0: 0, a1: Math.min(0.60, R.win.x0 - 0.02), bottom: P.upperBottom, top: R.H, label: 'Oberschrank (Bestand)' });
  L.upperRun({ id: 'up-left', wall: 'left', a0: 0.35, a1: R.D, bottom: P.upperBottom, top: R.H, label: 'Oberschränke (Bestand)' });

  fridgeInNiche(L, { finish: 'white', height: 1.70, label: 'Kühlschrank (Bestand)' });

  L.item({
    type: 'hood', x: 0.90, z: R.D - 0.32, w: 0.90, d: 0.50, h: 0.22,
    label: 'Dunstabzug an der Decke (Bestand)',
  });
  for (const x of [0.35, 0.95]) {
    L.item({ type: 'stool', style: 'wood', x, z: R.D + 0.42, seat: 0.63, label: 'Hocker (Bestand)', obstacle: false });
  }
  return L.finalize();
}

export function buildA(R, P0) {
  const P = planHeights(P0, R.H);
  const L = new Layout(R, P, VARIANT_META.a);
  backRunModern(L);
  const left = L.baseRun({
    id: 'left', label: 'Linke Zeile', origin: [0, NORM.baseDepth], u: [0, 1], n: [1, 0],
    length: R.D - NORM.baseDepth, wall: 'left',
  });
  left.continuesAtStart = true;
  left.endPanel = true;
  left
    .add(mod.filler('Passblende Innenecke'))
    .add(mod.drawers(0.60, 'Unterschrank 60 – Auszüge für Töpfe & Pfannen'))
    .add(mod.drawers(0.50, 'Unterschrank 50 – Besteck & Vorräte'))
    .add(mod.corner(1.10, 0.60, 'end', 'Eckschrank 110 zur Halbinsel (Eckauszug)'));

  peninsula(L, [
    mod.hobOven(0.60, { label: 'Kochfeld 60 mit integriertem Abzug + Backofen darunter' }),
    mod.filler('Abschluss Halbinsel'),
  ]);

  upperBackLeft(L);
  L.upperRun({ id: 'up-left', wall: 'left', a0: 0.35, a1: R.D, bottom: P.upperBottom, top: R.H, label: 'Oberschränke linke Wand (deckenhoch)' });
  fridgeInNiche(L);
  stools(L);
  return L.finalize();
}

export function buildB(R, P0) {
  const P = planHeights(P0, R.H);
  const L = new Layout(R, P, VARIANT_META.b);
  backRunModern(L);
  const left = L.baseRun({
    id: 'left', label: 'Linke Zeile', origin: [0, NORM.baseDepth], u: [0, 1], n: [1, 0],
    length: R.D - NORM.baseDepth, wall: 'left',
  });
  left.endPanel = true;
  left
    .add(mod.filler('Passblende Innenecke'))
    .add(mod.tallOven(0.60))
    .add(mod.drawers(0.50, 'Unterschrank 50 – Besteck & Vorräte'))
    .add(mod.corner(1.10, 0.60, 'end', 'Eckschrank 110 zur Halbinsel (Eckauszug)'));
  left.layout();

  peninsula(L, [
    mod.hob(0.60, { label: 'Kochfeld 60 mit integriertem Abzug, darunter Topf-Auszüge' }),
    mod.filler('Abschluss Halbinsel'),
  ]);

  upperBackLeft(L);
  const tall = left.modules.find((m) => m.type === 'tall');
  const tallEnd = left.origin[1] + tall.s1;
  const tallStart = left.origin[1] + tall.s0;
  if (tallStart - 0.35 >= 0.28) {
    L.upperRun({ id: 'up-left-1', wall: 'left', a0: 0.35, a1: tallStart, bottom: P.upperBottom, top: R.H, label: 'Oberschrank über der Geräte-Ecke' });
  }
  L.upperRun({ id: 'up-left', wall: 'left', a0: tallEnd, a1: R.D, bottom: P.upperBottom, top: R.H, label: 'Oberschränke linke Wand (deckenhoch)' });
  fridgeInNiche(L);
  stools(L);
  return L.finalize();
}

export function buildC(R, P0) {
  const P = planHeights(P0, R.H);
  const L = new Layout(R, P, VARIANT_META.c);
  backRunModern(L);
  const left = L.baseRun({
    id: 'left', label: 'Linke Zeile', origin: [0, NORM.baseDepth], u: [0, 1], n: [1, 0],
    length: R.D - NORM.baseDepth, wall: 'left',
  });
  left.continuesAtStart = true;
  left.endPanel = true;
  left
    .add(mod.filler('Passblende Innenecke'))
    .add(mod.drawers(0.20, 'Unterschrank 20 – Gewürz-/Flaschenauszug'))
    .add(mod.hob(0.60, { label: 'Kochfeld 60 mit integriertem Abzug, darunter Topf-Auszüge' }))
    .add(mod.drawers(0.30, 'Unterschrank 30 – Auszüge'))
    .add(mod.tallOven(0.60))
    .add(mod.tallPantry(0.60));
  left.layout();

  upperBackLeft(L);
  const z = (m) => left.origin[1] + m;
  const hob = left.modules.find((m) => m.type === 'hob');
  const tall = left.modules.find((m) => m.type === 'tall');
  const pieces = [];
  const a0 = 0.35;
  const before = z(hob.s0) - a0;
  const after = z(tall.s0) - z(hob.s1);
  if (before > 0.001) pieces.push(before >= 0.25 ? mod.upper(before) : mod.gap(before));
  pieces.push(mod.shelf(hob.w, { y: P.upperBottom + 0.30, label: 'Wandboard Eiche über dem Kochfeld' }));
  if (after > 0.001) pieces.push(after >= 0.20 ? mod.upper(after) : mod.gap(after));
  L.upperRun({
    id: 'up-left', wall: 'left', a0, a1: z(tall.s0), bottom: P.upperBottom, top: R.H,
    label: 'Oberschränke linke Wand', pieces,
  });
  fridgeInNiche(L);
  return L.finalize();
}

export function buildVariant(id, R, P) {
  switch (id) {
    case 'bestand': return buildBestand(R);
    case 'a': return buildA(R, P);
    case 'b': return buildB(R, P);
    case 'c': return buildC(R, P);
    default: return buildA(R, P);
  }
}

function arc(pts, cx, cz, r, a0, a1, steps) {
  for (let i = 1; i <= steps; i++) {
    const a = a0 + (a1 - a0) * (i / steps);
    pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
}
