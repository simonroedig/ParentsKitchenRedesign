// Offene Fragen / was als Nächstes gemessen werden sollte.
// `prio`: 1 = wichtig für die Planung, 2 = hilfreich, 3 = später
export const QUESTIONS = [
  {
    id: 'fenster-summe', prio: 1,
    title: 'Fenster: 63 + 140 + 17 = 220 cm – die Wand hat aber 230 cm',
    text: 'Bitte die drei Maße nochmal auf Höhe der Fensterbank messen (Mauer bis Mauer bzw. Laibung, ohne Fensterrahmen-Überstand). Irgendwo fehlen 10 cm.',
  },
  {
    id: 'fenster-hoehe', prio: 1,
    title: 'Fenster: Höhe direkt messen + Brüstungshöhe genau',
    text: 'Bisher berechnet: 242 − 33 − 140 = 69 cm Fensterhöhe. Bitte Boden → Unterkante Fenster und die Fensterhöhe selbst messen.',
  },
  {
    id: 'fenster-oeffnung', prio: 2,
    title: 'Fenster: Wie öffnet es? (ein-/zweiflügelig, Dreh-Kipp, Griff links/rechts)',
    text: 'Wichtig für die Armatur unter dem Fenster und den Oberschrank links daneben.',
  },
  {
    id: 'nische-tiefe', prio: 1,
    title: 'Kühlschrank-Aussparung: Wie tief und wie hoch ist sie?',
    text: 'Ist es eine echte Nische in der Wand (wie tief?) oder nur der freie Platz zwischen den Möbeln? Geht sie bis zur Decke? Davon hängt ab, wie weit der Kühlschrank in den Raum ragt.',
  },
  {
    id: 'rechte-wand', prio: 1,
    title: 'Rechte Wand: Rest der Maße bis vorne',
    text: 'Aussparung → Türöffnung, Türbreite (Mauer und Rahmen), Tür → vorderes Wandende. Laut Gespräch ca. 1 m nach der Tür – mit 290 cm Wandlänge bleiben rechnerisch nur ca. 67 cm.',
  },
  {
    id: 'tuer-richtung', prio: 2,
    title: 'Speisekammertür: Geht sie in die Küche oder in die Speisekammer auf?',
    text: 'Falls in die Küche, braucht der Schwenkbereich Platz.',
  },
  {
    id: 'heizkoerper', prio: 2,
    title: 'Heizkörper und Regal: Breite, Höhe, Tiefe, Abstand Boden',
    text: 'Bestimmt, wie breit der Durchgang neben der Halbinsel wirklich ist.',
  },
  {
    id: 'anschluesse', prio: 1,
    title: 'Anschlüsse: Wo sind Wasser, Abwasser, Herdanschluss (400 V) und Steckdosen?',
    text: 'Aktuell ist die Spüle hinten links in der Ecke und das Kochfeld in der Halbinsel. Wenn die Spüle unters Fenster wandert, müssen Leitungen ca. 1 m verlegt werden.',
  },
  {
    id: 'koerpergroesse', prio: 2,
    title: 'Körpergröße von Mama und Papa',
    text: 'Für die ideale Arbeitshöhe (unter „Planung“ eintragen).',
  },
  {
    id: 'rechtwinklig', prio: 3,
    title: 'Ist der Raum rechtwinklig? (Diagonalen messen)',
    text: 'Beide Diagonalen von Ecke zu Ecke messen – sind sie gleich lang, ist der Raum rechtwinklig.',
  },
  {
    id: 'deckenhoehe', prio: 3,
    title: 'Deckenhöhe an mehreren Stellen messen',
    text: 'Für deckenhohe Schränke zählt der niedrigste Punkt.',
  },
  {
    id: 'esszimmer', prio: 3,
    title: 'Esszimmer: Wie weit darf die Theke hineinragen?',
    text: 'Abstand von der Küchenkante (vorne) bis zum Esstisch / zu Stühlen.',
  },
];
