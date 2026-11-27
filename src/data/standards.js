// Übliche Küchen-Normmaße und Ergonomie-Richtwerte (Deutschland).
// Grundlage: gängige Herstellermaße (Korpus/Sockel/Platte), DIN 18011/DIN 68881
// sowie die üblichen Empfehlungen der Küchenplaner (AMK etc.).
// Alle Werte in Metern.

export const NORM = {
  baseDepth: 0.60,          // Arbeitsplatten-Tiefe
  carcassDepth: 0.56,       // Korpus-Tiefe Unterschrank
  frontThickness: 0.019,
  wallGap: 0.01,            // Abstand Korpus ↔ Wand (Installationen)
  upperDepth: 0.35,         // Hängeschrank-Tiefe
  tallDepth: 0.60,
  plinthMin: 0.08,
  gola: 0.035,              // Griffmulde bei grifflosen Fronten
  frontGap: 0.003,          // Fuge zwischen Fronten
  ovenNiche: 0.60,          // Einbau-Backofen 60 cm hoch
  compactNiche: 0.455,      // Kompaktgerät (Mikrowelle/Dampfgarer)
  ovenBottomTall: 0.88,     // Backofen-Unterkante im Hochschrank (ergonomisch)
  fridgeWidth: 0.595,       // Standgerät
  fridgeDepth: 0.66,
  fridgeHeight: 1.86,
  dishwasherDoor: 0.76,     // so weit ragt die offene Spülmaschinentür in den Raum
  hobDepth: 0.52,
  sinkBasin: { w: 0.50, d: 0.40, depth: 0.19 },
  faucetHeight: 0.30,
  stoolSeat: 0.65,
};

// Empfehlungen für Abstände (für die automatischen Prüfungen)
export const RULES = {
  walkway: { min: 0.90, ideal: 1.20, label: 'Abstand zwischen gegenüberliegenden Zeilen' },
  passage: { min: 0.80, ideal: 0.90, label: 'Durchgang' },
  hobSide: { min: 0.10, ideal: 0.30, label: 'Abstellfläche neben dem Kochfeld' },
  hobToTall: { min: 0.30, ideal: 0.40, label: 'Kochfeld ↔ Hochschrank' },
  prep: { min: 0.60, ideal: 0.90, label: 'Freie Arbeitsfläche am Stück' },
  sinkHob: { min: 0.30, ideal: 0.60, label: 'Abstand Spüle ↔ Kochfeld' },
  upperGap: { min: 0.50, max: 0.65, label: 'Arbeitsplatte → Unterkante Oberschrank' },
  knee: { min: 0.25, ideal: 0.30, label: 'Knieraum an der Theke' },
  frontDoorSweep: { min: 0.05, label: 'Abstand offene Gerätetür ↔ Hindernis' },
};

/**
 * Ergonomische Arbeitshöhe nach Körpergröße (Faustregel der Küchenplaner):
 * ca. Körpergröße / 2 + 5 … 10 cm  (entspricht Ellenbogenhöhe − 10…15 cm).
 */
export function recommendedWorktopHeight(bodyHeight) {
  const lo = bodyHeight / 2 + 0.05;
  const hi = bodyHeight / 2 + 0.10;
  return { lo, hi, mid: (lo + hi) / 2 };
}

// Planungsparameter (über Schieberegler änderbar)
export const PLAN_DEFAULTS = {
  worktopHeight: 0.91,
  worktopThickness: 0.03,
  upperGap: 0.55,
  sinkPos: 'ecke', // 'ecke' = diagonal hinten links (wie heute), 'fenster' = unter dem Fenster
  peninsulaAngle: 'gerade', // 'gerade' = 90° zur linken Wand, 'schraeg' = entlang der schrägen Vorderkante (wie heute)
  peninsulaLength: 1.30,
  barOverhang: 0.30,
};

export const PLAN_LIMITS = {
  worktopHeight: { min: 0.84, max: 1.02, step: 0.005, label: 'Arbeitshöhe' },
  upperGap: { min: 0.45, max: 0.70, step: 0.01, label: 'Abstand Arbeitsplatte → Oberschrank' },
  peninsulaLength: { min: 1.00, max: 1.70, step: 0.01, label: 'Halbinsel-Länge (ab linker Wand)' },
  barOverhang: { min: 0.0, max: 0.45, step: 0.025, label: 'Theken-Überstand Richtung Esszimmer' },
};
