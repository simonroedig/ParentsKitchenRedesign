// Raummaße der Küche – so wie sie (grob) gemessen bzw. angegeben wurden.
// Alle Werte in METERN. Jede Angabe hat einen Status, damit in 3D sichtbar ist,
// wie verlässlich ein Maß ist.
//
// Blickrichtung für alle Angaben: Man steht im Esszimmer und schaut in die Küche.
//   - "hinten"  = Rückwand mit Fenster (Ecken hinten links/rechts sind 90°)
//   - "links"   = linke Wand (ca. 2,91 m)
//   - "rechts"  = rechte Wand mit Kühlschrank-Aussparung und Tür zur Speisekammer (ca. 3,42 m)
//   - "vorne"   = offene Seite zum Esszimmer – läuft SCHRÄG (rechts tiefer als links).
//                 Am Boden: Übergangsleiste, Küche heller Boden, Esszimmer dunkler.
//   Hinter der linken Wand liegt das Wohnzimmer, die rechte Wand läuft als lange Wand
//   ins Esszimmer weiter (dahinter die Speisekammer).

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
    key: 'frontWidth', group: 'Raum', label: 'Vorne (Eingang): Breite links → rechts, quer gemessen',
    value: 2.30, status: 'gemessen', note: 'gleich wie hinten → Seitenwände laufen parallel',
  },
  {
    key: 'leftDepth', group: 'Raum', label: 'Linke Wand: Länge (hinten → vorne)',
    value: 2.91, status: 'gemessen', note: 'nachgemessen ca. 2,91–2,92 m (Bauplan: 2902 mm)',
  },
  {
    key: 'leftWallThickness', group: 'Raum', label: 'Linke Wand: Dicke (zum Wohnzimmer)',
    value: 0.275, status: 'gemessen', note: 'ca. 27,5 cm',
  },
  {
    key: 'rightDepth', group: 'Raum', label: 'Rechte Wand: Länge gesamt (hinten → vorne)',
    value: 3.42, status: 'gemessen', note: 'ca. 3,42 m – länger als links, die Vorderkante läuft schräg',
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
    key: 'winReveal', group: 'Fenster', label: 'Fensternische: Wand → Glasscheibe (Tiefe)',
    value: 0.235, status: 'gemessen', note: 'tiefe Fensterbank als Ablage',
  },

  // ---------- Rechte Wand (von hinten nach vorne) ----------
  {
    key: 'fridgeOffset', group: 'Rechte Wand', label: 'Ecke hinten rechts → Kühlschrank-Aussparung',
    value: 0.665, status: 'gemessen', note: 'ca. 66,5 cm',
  },
  {
    key: 'nicheWidth', group: 'Rechte Wand', label: 'Kühlschrank-Aussparung: Breite',
    value: 0.60, status: 'gemessen', note: '„genau 60 cm“',
  },
  {
    key: 'nicheDepth', group: 'Rechte Wand', label: 'Kühlschrank-Aussparung: Tiefe (in die Wand hinein)',
    value: 0.60, status: 'angenommen',
    note: 'noch nicht gemessen – angenommen, dass der Kühlschrank fast bündig in der Aussparung steht',
  },
  {
    key: 'nicheHeight', group: 'Rechte Wand', label: 'Kühlschrank-Aussparung: Höhe',
    value: 2.42, status: 'angenommen', note: 'angenommen: bis zur Decke',
  },
  {
    key: 'doorGap', group: 'Rechte Wand', label: 'Aussparung → Türrahmen (Außenkante)',
    value: 0.215, status: 'gemessen', note: 'ca. 21,5 cm',
  },
  {
    key: 'doorFrame', group: 'Rechte Wand', label: 'Türrahmen: Breite (links, rechts, oben)',
    value: 0.08, status: 'gemessen', note: 'ca. 8 cm; mit Rahmen knapp 83 cm breit',
  },
  {
    key: 'doorWidth', group: 'Rechte Wand', label: 'Speisekammertür: Durchgangsbreite (ohne Rahmen)',
    value: 0.665, status: 'gemessen', note: 'ca. 66,5 cm',
  },
  {
    key: 'doorHeight', group: 'Rechte Wand', label: 'Speisekammertür: Durchgangshöhe (ohne Rahmen)',
    value: 1.98, status: 'gemessen', note: '198 cm + 8 cm Rahmen oben',
  },
  {
    key: 'restAfterDoor', group: 'Rechte Wand', label: 'Türrahmen (Außenkante) → vorderes Wandende',
    value: 1.12, status: 'gemessen', note: 'ca. 112 cm – hier sitzen Heizkörper und Regal',
  },
  {
    key: 'radOffset', group: 'Rechte Wand', label: 'Türrahmen → Heizkörper (Anfang)',
    value: 0.26, status: 'angenommen', note: 'nicht gemessen – Heizkörper mittig im Wandstück angenommen',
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
    value: 0.10, status: 'geschaetzt', note: '„ungefähr 10 cm“, bleibt wo er ist',
  },
  {
    key: 'radBottom', group: 'Rechte Wand', label: 'Heizkörper: Abstand zum Boden',
    value: 0.15, status: 'angenommen',
  },

  // ---------- Bestand ----------
  {
    key: 'entrancePassage', group: 'Bestand', label: 'Heutiger Durchgang rechts (ganz vorne)',
    value: 0.90, status: 'gemessen', note: '„knapp 90 cm“ zwischen heutiger Halbinsel und rechter Seite',
  },
];

export function defaultMeasurementValues() {
  const v = {};
  for (const m of MEASUREMENTS) v[m.key] = m.value;
  return v;
}

export function measurementByKey(key) {
  return MEASUREMENTS.find((m) => m.key === key);
}
