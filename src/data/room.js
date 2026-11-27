// Raummaße der Küche – so wie sie (grob) gemessen bzw. angegeben wurden.
// Alle Werte in METERN. Jede Angabe hat einen Status, damit in 3D sichtbar ist,
// wie verlässlich ein Maß ist.
//
// Blickrichtung für alle Angaben: Man steht im Esszimmer und schaut in die Küche.
//   - "hinten"  = Rückwand mit Fenster
//   - "links"   = linke Wand (2902 mm)
//   - "rechts"  = rechte Wand mit Kühlschrank-Aussparung und Tür zur Speisekammer
//   - "vorne"   = offene Seite zum Esszimmer

export const STATUS = {
  gemessen: {
    label: 'gemessen',
    hint: 'Von Papa gemessen bzw. aus den Bauplänen',
    color: '#1f3b5c',
  },
  geschaetzt: {
    label: 'ungefähr',
    hint: 'Grob geschätzt („ungefähr“, „ein paar Zentimeter“)',
    color: '#9a6700',
    prefix: '≈ ',
  },
  abgeleitet: {
    label: 'berechnet',
    hint: 'Nicht direkt gemessen, sondern aus anderen Maßen berechnet',
    color: '#6d28d9',
    prefix: '= ',
  },
  angenommen: {
    label: 'angenommen',
    hint: 'Noch nicht gemessen – Standardwert eingesetzt. Bitte nachmessen!',
    color: '#c2410c',
    suffix: ' ?',
  },
  konflikt: {
    label: 'Widerspruch',
    hint: 'Die Maße passen nicht zusammen – bitte nachmessen',
    color: '#b91c1c',
    prefix: '⚠ ',
  },
  planung: {
    label: 'Planungsmaß',
    hint: 'Maß aus dem Entwurf (Standard-Küchenmaße)',
    color: '#0f766e',
  },
};

/**
 * Messwerte. `value` in Metern. `group` sortiert die Eingabemaske.
 * `status` beschreibt die Verlässlichkeit. Wird ein Wert im Browser geändert,
 * gilt er als "gemessen".
 */
export const MEASUREMENTS = [
  // ---------- Raum ----------
  {
    key: 'height', group: 'Raum', label: 'Raumhöhe (Boden → Decke)',
    value: 2.42, status: 'gemessen', note: 'grob gemessen',
  },
  {
    key: 'backWidth', group: 'Raum', label: 'Rückwand: Breite links → rechts',
    value: 2.30, status: 'gemessen',
  },
  {
    key: 'leftDepth', group: 'Raum', label: 'Linke Wand: Länge (hinten → vorne)',
    value: 2.902, status: 'gemessen', note: 'genaues Maß aus den Bauplänen (2902 mm)',
  },
  {
    key: 'rightDepth', group: 'Raum', label: 'Rechte Wand: Länge gesamt',
    value: 2.902, status: 'angenommen',
    note: 'nicht gemessen – vorerst gleich lang wie die linke Wand angenommen',
  },

  // ---------- Fenster (Rückwand) ----------
  {
    key: 'winLeft', group: 'Fenster', label: 'Linke Wand → Fenster',
    value: 0.63, status: 'gemessen',
  },
  {
    key: 'winWidth', group: 'Fenster', label: 'Fenster: Breite',
    value: 1.40, status: 'gemessen',
  },
  {
    key: 'winRight', group: 'Fenster', label: 'Fenster → rechte Wand',
    value: 0.17, status: 'gemessen',
  },
  {
    key: 'winTopGap', group: 'Fenster', label: 'Fenster-Oberkante → Decke',
    value: 0.33, status: 'gemessen',
  },
  {
    key: 'winSill', group: 'Fenster', label: 'Boden → Fenster-Unterkante (Brüstung)',
    value: 1.40, status: 'geschaetzt', note: '„ungefähr 1,40 m“',
  },
  {
    key: 'winReveal', group: 'Fenster', label: 'Fensterlaibung: Tiefe innen',
    value: 0.12, status: 'angenommen',
  },

  // ---------- Rechte Wand ----------
  {
    key: 'fridgeOffset', group: 'Rechte Wand', label: 'Ecke hinten rechts → Kühlschrank-Aussparung',
    value: 0.65, status: 'gemessen',
  },
  {
    key: 'nicheWidth', group: 'Rechte Wand', label: 'Kühlschrank-Aussparung: Breite',
    value: 0.60, status: 'gemessen', note: '„genau 60 cm“',
  },
  {
    key: 'nicheDepth', group: 'Rechte Wand', label: 'Kühlschrank-Aussparung: Tiefe (in die Wand hinein)',
    value: 0.60, status: 'angenommen',
    note: 'nicht gemessen – angenommen, dass der Kühlschrank fast bündig in der Aussparung steht',
  },
  {
    key: 'nicheHeight', group: 'Rechte Wand', label: 'Kühlschrank-Aussparung: Höhe',
    value: 2.42, status: 'angenommen', note: 'angenommen: bis zur Decke',
  },
  {
    key: 'doorGap', group: 'Rechte Wand', label: 'Aussparung → Türöffnung Speisekammer',
    value: 0.10, status: 'geschaetzt', note: '„ein paar Zentimeter“',
  },
  {
    key: 'doorWidth', group: 'Rechte Wand', label: 'Türöffnung Speisekammer: Breite (Mauer)',
    value: 0.885, status: 'angenommen', note: 'Standard-Innentür (Rohbaumaß 88,5 cm)',
  },
  {
    key: 'doorHeight', group: 'Rechte Wand', label: 'Türöffnung Speisekammer: Höhe',
    value: 2.01, status: 'angenommen', note: 'Standard-Innentür',
  },
  {
    key: 'radWidth', group: 'Rechte Wand', label: 'Heizkörper: Breite',
    value: 0.60, status: 'angenommen',
  },
  {
    key: 'radHeight', group: 'Rechte Wand', label: 'Heizkörper: Höhe',
    value: 0.60, status: 'angenommen',
  },
  {
    key: 'radDepth', group: 'Rechte Wand', label: 'Heizkörper: Tiefe (steht von der Wand ab)',
    value: 0.10, status: 'angenommen',
  },
  {
    key: 'radBottom', group: 'Rechte Wand', label: 'Heizkörper: Abstand zum Boden',
    value: 0.15, status: 'angenommen',
  },
];

/** Was laut Gespräch "nach der Tür" noch kommt (zur Plausibilitätsprüfung). */
export const STATED_REST_AFTER_DOOR = 1.0; // „weiß ich nicht, 1 Meter oder so“

export function defaultMeasurementValues() {
  const v = {};
  for (const m of MEASUREMENTS) v[m.key] = m.value;
  return v;
}

export function measurementByKey(key) {
  return MEASUREMENTS.find((m) => m.key === key);
}
