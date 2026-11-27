// Aus den Rohmaßen die Raumgeometrie ableiten + Widersprüche erkennen.
//
// Koordinatensystem (Meter):
//   x: von der linken Wand (0) nach rechts (W)
//   y: vom Boden (0) nach oben (H)
//   z: von der Rückwand (0) nach vorne Richtung Esszimmer (D)

import { STATED_REST_AFTER_DOOR } from '../data/room.js';
import { fmtLen } from './format.js';

export function deriveRoom(v, statusOf, settings = {}) {
  const anchor = settings.windowAnchor || 'links';
  const H = v.height;
  const W = v.backWidth;
  const D = v.leftDepth;
  const DR = v.rightDepth;
  const issues = [];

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

  // ---------------- Rechte Wand ----------------
  const nz0 = v.fridgeOffset;
  const nz1 = nz0 + v.nicheWidth;
  const dz0 = nz1 + v.doorGap;
  const dz1 = dz0 + v.doorWidth;
  const restLen = DR - dz1;
  const radW = Math.min(v.radWidth, Math.max(0.1, restLen - 0.04));
  const rz0 = dz1 + Math.max(0.02, (restLen - radW) / 2);

  if (restLen < 0.05) {
    issues.push({
      id: 'rechte-wand', severity: 'bad',
      title: 'Rechte Wand: Teilmaße länger als die Wand',
      text: `Aussparung + Tür enden bei ${fmtLen(dz1)}, die Wand ist (angenommen) nur ${fmtLen(DR)} lang.`,
      focus: 'rechts',
    });
  } else if (Math.abs(restLen - STATED_REST_AFTER_DOOR) > 0.15) {
    issues.push({
      id: 'rechte-wand', severity: 'warn',
      title: `Rechte Wand: nach der Tür bleiben rechnerisch ${fmtLen(restLen)}`,
      text: `Laut Gespräch sind es „ca. 1 m“. Entweder ist die rechte Wand länger als ${fmtLen(DR)}, die Tür schmaler, oder die Abstände sind anders. Bitte rechte Wand komplett durchmessen.`,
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
  if (statusOf('rightDepth') === 'angenommen') {
    issues.push({
      id: 'rechte-laenge', severity: 'info',
      title: 'Länge der rechten Wand angenommen',
      text: `Vorerst gleich lang wie links (${fmtLen(DR)}).`,
      focus: 'rechts',
    });
  }

  return {
    H, W, D, DR,
    anchor,
    win: {
      x0, x1, y0, y1, h: winH, w: v.winWidth,
      reveal: v.winReveal,
      sum, diff, conflict: winConflict,
      measuredLeft: v.winLeft, measuredRight: v.winRight,
      cx: (x0 + x1) / 2,
    },
    right: {
      niche: { z0: nz0, z1: nz1, depth: v.nicheDepth, height: Math.min(v.nicheHeight, H) },
      door: { z0: dz0, z1: dz1, h: Math.min(v.doorHeight, H - 0.05), w: v.doorWidth },
      rest: { z0: dz1, z1: DR, len: restLen },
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
