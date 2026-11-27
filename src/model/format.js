// Zahlen-/Maßformatierung (deutsch: Komma als Dezimaltrennzeichen)

export const unitState = { unit: 'cm' };

export function fmtLen(m, unit = unitState.unit) {
  if (!Number.isFinite(m)) return '–';
  if (unit === 'mm') {
    return `${Math.round(m * 1000).toLocaleString('de-DE')} mm`;
  }
  const cm = Math.round(m * 1000) / 10; // auf mm genau
  return `${cm.toLocaleString('de-DE', { maximumFractionDigits: 1 })} cm`;
}

/** Kurzform ohne Einheit (für Maßketten) */
export function fmtShort(m, unit = unitState.unit) {
  if (!Number.isFinite(m)) return '–';
  if (unit === 'mm') return Math.round(m * 1000).toLocaleString('de-DE');
  const cm = Math.round(m * 1000) / 10;
  return cm.toLocaleString('de-DE', { maximumFractionDigits: 1 });
}

export function unitLabel(unit = unitState.unit) {
  return unit === 'mm' ? 'mm' : 'cm';
}

export function fmtArea(m2) {
  return `${m2.toLocaleString('de-DE', { maximumFractionDigits: 2 })} m²`;
}
