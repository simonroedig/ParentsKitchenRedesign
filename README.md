# Rödigs Küchen-Redesign

3D-Planer für die neue Küche: echte Raummaße, mehrere Entwürfe zum Vergleichen,
Maßketten zum Ein- und Ausblenden und automatische Prüfungen („Passt das?“).
Läuft im Browser, auch auf Tablet und Handy.

![Entwurf B – Foto-Perspektive](docs/renders/b-foto.jpg)

| Entwurf A – Halbinsel klassisch | Entwurf C – offen | Bestand (heute) |
| --- | --- | --- |
| ![A](docs/renders/a-foto.jpg) | ![C](docs/renders/c-foto.jpg) | ![Bestand](docs/renders/bestand-foto.jpg) |

## Was die Seite kann

- **Varianten** oben umschalten: *Bestand*, *Entwurf A* (Halbinsel, Backofen unterm Kochfeld),
  *Entwurf B* (Halbinsel + Backofen auf Greifhöhe im Hochschrank), *Entwurf C* (offen, ohne Halbinsel).
  Direktlinks: `#bestand`, `#a`, `#b`, `#c`.
- **Ansichten** (Leiste unten): Übersicht, vom Esszimmer, Foto-Perspektive, Grundriss (geschnitten),
  Wandansichten (Fensterwand, linke Wand, rechte Wand) und **Begehen** in Augenhöhe
  (ziehen = umschauen, tippen = hingehen, W A S D / Pfeiltasten).
- **Maße einblenden** nach Gruppen: Raum, Fenster, rechte Wand, Abstände & Laufwege,
  Schrankbreiten, Höhen, offene Türen (Spülmaschine, Backofen, Kühlschrank).
- **Farben der Maße zeigen, wie sicher sie sind**: gemessen · ungefähr · berechnet ·
  angenommen (gestrichelt) · Widerspruch (rot, blinkt). So sieht man sofort, was nachgemessen werden muss.
- **Element anklicken** → Infokarte mit Breite/Tiefe/Höhe, Abständen zu den Wänden und eigenen Maßlinien.
- **Messen**: zwei Punkte anklicken (Ecken rasten ein, optional nur waagerecht/senkrecht).
- **Planung anpassen**: Arbeitshöhe, Abstand zu den Oberschränken, Halbinsel-Länge, Theken-Überstand –
  alles rechnet sofort neu. Körpergröße eintragen → empfohlene Arbeitshöhe.
- **Prüfungen**: Laufwege, Durchgang neben der Halbinsel, Abstellflächen neben dem Kochfeld,
  Platz für die Armatur unterm Fenster, Spülmaschinentür vs. Kühlschrank, Knieraum an der Theke …
- **Bitte nachmessen**: Liste der offenen Fragen (abhakbar, als Text kopierbar für WhatsApp).
- **Raummaße bearbeiten**: neue Messwerte direkt im Browser eintragen; „Maße als Text kopieren“
  erzeugt eine Zusammenfassung, die man zurück an Claude schicken kann.
- **Foto**: speichert ein hochauflösendes Bild der aktuellen Ansicht (mit weichen Schatten).

Einstellungen und eingetragene Maße werden nur im eigenen Browser gespeichert.

## Die Raummaße (Stand: erste Messung)

Blick vom Esszimmer in die Küche. Raum ist ein „U“, vorne offen.

| Maß | Wert | Status |
| --- | --- | --- |
| Raumhöhe | 242 cm | gemessen (grob) |
| Rückwand (Breite) | 230 cm | gemessen |
| Linke Wand | 290,2 cm | Bauplan |
| Rechte Wand gesamt | 290,2 cm | **angenommen** |
| Fenster: links / Breite / rechts | 63 / 140 / 17 cm | gemessen – **Summe 220 ≠ 230 cm!** |
| Fenster: Oberkante → Decke | 33 cm | gemessen |
| Fenster: Brüstung | ≈ 140 cm | ungefähr → Fensterhöhe berechnet 69 cm |
| Rechte Wand: Ecke → Kühlschrank-Aussparung | 65 cm | gemessen |
| Kühlschrank-Aussparung Breite | 60 cm | gemessen |
| Aussparung Tiefe / Höhe | 60 cm / bis Decke | **angenommen** |
| Aussparung → Tür, Türbreite | ≈ 10 cm, 88,5 cm | ungefähr / Standardtür |
| Heizkörper | 60 × 60 × 10 cm | **angenommen** |

Alle Werte stehen in [`src/data/room.js`](src/data/room.js) – dort werden neue Messungen eingetragen.

## Technik

- [Three.js](https://threejs.org) (WebGL) + [Vite](https://vite.dev), reines JavaScript, keine externen 3D-Modelle
  oder Bilder (Texturen werden im Browser erzeugt).
- Alles ist **parametrisch**: Raum → `src/model/derive.js`, Entwürfe → `src/model/variants.js`
  (Zeilen mit Modulen im 60er-Raster, Passblenden füllen Reste auf), Prüfungen → `src/model/checks.js`.
- Normmaße & Ergonomie-Richtwerte: `src/data/standards.js`.

```bash
npm install
npm run dev      # lokal entwickeln (http://localhost:5173)
npm run build    # statischer Build nach dist/
```

## Auf Vercel veröffentlichen

1. Auf [vercel.com](https://vercel.com) mit GitHub anmelden → **Add New… → Project**.
2. Dieses Repository importieren. Vercel erkennt **Vite** automatisch
   (Build-Befehl `npm run build`, Ausgabeordner `dist`) – nichts weiter einstellen.
3. **Deploy** → man bekommt einen Link (z. B. `roedigs-kueche.vercel.app`), den man an die Eltern schicken kann.
   Jeder neue Commit wird automatisch neu veröffentlicht; Branches bekommen eigene Vorschau-Links.
