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
    id: 'nische-tiefe', prio: 1,
    title: 'Kühlschrank-Aussparung: Wie tief und wie hoch ist sie?',
    text: 'Von der Wandfläche aus gemessen in die Aussparung hinein. Davon hängt ab, wie weit der Kühlschrank in den Raum ragt und ob die offene Spülmaschinentür an ihm vorbeigeht (aktuell nur ca. 3 cm Luft bei angenommenen 60 cm Tiefe).',
  },
  {
    id: 'heizkoerper', prio: 1,
    title: 'Heizkörper: Wo genau sitzt er und wie breit/hoch ist er?',
    text: 'Abstand vom Türrahmen bis zum Heizkörper, Breite, Höhe, Abstand zum Boden. Und: Wurden die „knapp 90 cm“ Durchgang bis zur Wand oder bis zum Heizkörper gemessen?',
  },
  {
    id: 'anschluesse', prio: 1,
    title: 'Anschlüsse: Wo sind Wasser, Abwasser, Herdanschluss (400 V) und Steckdosen?',
    text: 'Aktuell ist die Spüle hinten links in der Ecke und das Kochfeld in der Halbinsel. Wenn die Spüle unters Fenster wandert, müssen Leitungen ca. 1 m verlegt werden.',
  },
  {
    id: 'tuer-richtung', prio: 2,
    title: 'Speisekammertür: Geht sie in die Küche oder in die Speisekammer auf?',
    text: 'Falls in die Küche, braucht der Schwenkbereich Platz.',
  },
  {
    id: 'fenster-oeffnung', prio: 2,
    title: 'Fenster: Wie öffnet es? (ein-/zweiflügelig, Dreh-Kipp, Griff links/rechts)',
    text: 'Wichtig für die Armatur unter dem Fenster und den Oberschrank links daneben.',
  },
  {
    id: 'koerpergroesse', prio: 2,
    title: 'Körpergröße von Mama und Papa',
    text: 'Für die ideale Arbeitshöhe (unter „Planung anpassen“ eintragen).',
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
