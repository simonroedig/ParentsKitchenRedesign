// Aus den Rohmaßen die Raumgeometrie ableiten + Widersprüche erkennen.
//
// Koordinatensystem (Meter):
//   x: von der linken Wand (0) nach rechts (W)
//   y: vom Boden (0) nach oben (H)
//   z: von der Rückwand (0) nach vorne Richtung Esszimmer
//
// Grundriss: Rückwand und die beiden Seitenwände stehen rechtwinklig zueinander
// (Ecken hinten = 90°). Die rechte Wand ist länger als die linke, deshalb läuft
// die offene Vorderkante zum Esszimmer schräg von (0, D) nach (W, DR).

import { fmtLen } from './format.js';

const deg = (r) => (r * 180) / Math.PI;

export function deriveRoom(v, statusOf, settings = {}) {
  const anchor = settings.windowAnchor || 'links';
  const H = v.height;
  const W = v.backWidth;
  const D = v.leftDepth;
  const DR = v.rightDepth;
  const issues = [];

  // ---------------- Schräge Vorderkante ----------------
  const tan = (DR - D) / W;
  const alpha = Math.atan(tan);
  const front = {
    x0: 0, z0: D, x1: W, z1: DR,
    tan, alpha,
    len: Math.hypot(W, DR - D),
    angleLeft: 90 + deg(alpha),
    angleRight: 90 - deg(alpha),
    u: [Math.cos(alpha), Math.sin(alpha)],
  };
  const frontZ = (x) => D + x * tan;
  if (Math.abs(DR - D) > 0.01) {
    issues.push({
      id: 'vorne-schraeg', severity: 'info',
      title: `Vorderkante schräg: Winkel vorne links ≈ ${front.angleLeft.toLocaleString('de-DE', { maximumFractionDigits: 1 })}°`,
      text: `Rechte Wand ${fmtLen(DR)}, linke Wand ${fmtLen(D)} → rechts ${fmtLen(DR - D)} tiefer. ` +
        `Über ${fmtLen(W)} Breite ergibt das vorne links ca. ${front.angleLeft.toFixed(1).replace('.', ',')}° und vorne rechts ca. ${front.angleRight.toFixed(1).replace('.', ',')}°. ` +
        `Die schräge Kante ist ${fmtLen(front.len)} lang.`,
      focus: 'vorne',
    });
  }
  if (Math.abs(v.frontWidth - W) > 0.015) {
    issues.push({
      id: 'vorne-breite', severity: 'warn',
      title: 'Vorne und hinten unterschiedlich breit',
      text: `Hinten ${fmtLen(W)}, vorne ${fmtLen(v.frontWidth)}. Das Modell rechnet mit parallelen Seitenwänden (Breite überall ${fmtLen(W)}).`,
      focus: 'vorne',
    });
  }

  // ---------------- Fenster ----------------
  const sum = v.winLeft + v.winWidth + v.winRight;
  const diff = W - sum; // > 0: Teilmaße kürzer als Wand
  let x0;
  if (anchor === 'rechts') x0 = W - v.winRight - v.winWidth;
  else if (anchor === 'mitte') x0 = v.winLeft + diff / 2;
  else x0 = v.winLeft;
  const x1 = x0 + v.winWidth;
  const y1 = H - v.winTopGap;
  const y0 = v.winSill;
  const winH = y1 - y0;
  const winConflict = Math.abs(diff) > 0.005;

  if (winConflict) {
    issues.push({
      id: 'fenster-summe',
      severity: 'bad',
      title: 'Fenstermaße passen nicht zur Wandbreite',
      text: `${fmtLen(v.winLeft)} + ${fmtLen(v.winWidth)} + ${fmtLen(v.winRight)} = ${fmtLen(sum)}, die Rückwand hat aber ${fmtLen(W)} (Differenz ${fmtLen(Math.abs(diff))}). ` +
        `Im Modell sitzt das Fenster ${anchor === 'links' ? 'mit 63 cm Abstand zur linken Wand' : anchor === 'rechts' ? 'mit 17 cm Abstand zur rechten Wand' : 'mittig zwischen beiden Angaben'} – der rote Bereich zeigt die Unsicherheit.`,
      focus: 'fenster',
    });
  }
  if (winH < 0.2) {
    issues.push({
      id: 'fenster-hoehe', severity: 'bad',
      title: 'Fensterhöhe unplausibel',
      text: `Aus Raumhöhe, Abstand zur Decke und Brüstung ergibt sich nur ${fmtLen(winH)}.`,
      focus: 'fenster',
    });
  } else {
    issues.push({
      id: 'fenster-hoehe', severity: 'info',
      title: `Fensterhöhe berechnet: ${fmtLen(winH)}`,
      text: `${fmtLen(H)} Raumhöhe − ${fmtLen(v.winTopGap)} bis zur Decke − ${fmtLen(y0)} Brüstung. Nicht direkt gemessen.`,
      focus: 'fenster',
    });
  }

  // ---------------- Rechte Wand (hinten → vorne) ----------------
  const nz0 = v.fridgeOffset;
  const nz1 = nz0 + v.nicheWidth;
  const fo0 = nz1 + v.doorGap; // Türrahmen Außenkante hinten
  const dz0 = fo0 + v.doorFrame; // Durchgang
  const dz1 = dz0 + v.doorWidth;
  const fo1 = dz1 + v.doorFrame; // Türrahmen Außenkante vorne
  const restLen = DR - fo1;
  const sumRight = fo1 + v.restAfterDoor;
  const radW = Math.max(0.1, Math.min(v.radWidth, restLen - 0.04));
  const rz0 = Math.min(fo1 + Math.max(0.02, v.radOffset), DR - radW - 0.02);

  if (restLen < 0.05) {
    issues.push({
      id: 'rechte-wand', severity: 'bad',
      title: 'Rechte Wand: Teilmaße länger als die Wand',
      text: `Aussparung + Tür enden bei ${fmtLen(fo1)}, die Wand ist nur ${fmtLen(DR)} lang.`,
      focus: 'rechts',
    });
  } else if (Math.abs(sumRight - DR) > 0.03) {
    issues.push({
      id: 'rechte-wand', severity: 'warn',
      title: `Rechte Wand: Teilmaße ergeben ${fmtLen(sumRight)}, gesamt gemessen ${fmtLen(DR)}`,
      text: `${fmtLen(v.fridgeOffset)} + ${fmtLen(v.nicheWidth)} + ${fmtLen(v.doorGap)} + Tür mit Rahmen ${fmtLen(fo1 - fo0)} + ${fmtLen(v.restAfterDoor)}. Differenz ${fmtLen(Math.abs(sumRight - DR))}.`,
      focus: 'rechts',
    });
  } else {
    issues.push({
      id: 'rechte-wand', severity: 'ok',
      title: `Rechte Wand: Teilmaße passen zur Gesamtlänge (${fmtLen(sumRight)} ≈ ${fmtLen(DR)})`,
      text: `${fmtLen(v.fridgeOffset)} + ${fmtLen(v.nicheWidth)} Aussparung + ${fmtLen(v.doorGap)} + Tür mit Rahmen ${fmtLen(fo1 - fo0)} + ${fmtLen(v.restAfterDoor)}.`,
      focus: 'rechts',
    });
  }
  if (statusOf('nicheDepth') === 'angenommen') {
    issues.push({
      id: 'nische-tiefe', severity: 'warn',
      title: 'Tiefe der Kühlschrank-Aussparung unbekannt',
      text: `Angenommen: ${fmtLen(v.nicheDepth)}. Ist sie flacher, ragt der Kühlschrank weiter in den Raum (bei 0 cm: ca. 68 cm).`,
      focus: 'nische',
    });
  }
  if (statusOf('radOffset') === 'angenommen' || statusOf('radWidth') === 'angenommen') {
    issues.push({
      id: 'heizkoerper', severity: 'info',
      title: 'Lage und Breite des Heizkörpers angenommen',
      text: 'Bestimmt, wie breit der Durchgang neben der Halbinsel an der engsten Stelle ist.',
      focus: 'rechts',
    });
  }

  return {
    H, W, D, DR,
    anchor,
    front,
    frontZ,
    depthMax: Math.max(D, DR),
    win: {
      x0, x1, y0, y1, h: winH, w: v.winWidth,
      reveal: v.winReveal,
      sum, diff, conflict: winConflict,
      measuredLeft: v.winLeft, measuredRight: v.winRight,
      cx: (x0 + x1) / 2,
    },
    right: {
      niche: { z0: nz0, z1: nz1, depth: v.nicheDepth, height: Math.min(v.nicheHeight, H) },
      door: {
        z0: dz0, z1: dz1, frameZ0: fo0, frameZ1: fo1, frame: v.doorFrame,
        h: Math.min(v.doorHeight, H - v.doorFrame - 0.02), w: v.doorWidth,
      },
      rest: { z0: fo1, z1: DR, len: restLen },
      radiator: {
        z0: rz0, z1: rz0 + radW, w: radW,
        y0: v.radBottom, y1: v.radBottom + v.radHeight, depth: v.radDepth,
      },
      shelf: { z0: rz0 - 0.03, z1: rz0 + radW + 0.03, y: Math.min(H - 0.3, v.radBottom + v.radHeight + 0.75), depth: 0.12 },
    },
    issues,
    values: v,
  };
}
