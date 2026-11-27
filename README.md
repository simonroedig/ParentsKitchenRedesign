# Rödigs Küchen-Redesign

3D-Planer für die neue Küche: echte Raummaße, mehrere Entwürfe zum Vergleichen,
Maßketten zum Ein- und Ausblenden und automatische Prüfungen („Passt das?“).
Läuft im Browser, auch auf Tablet und Handy.

![Entwurf B – Foto-Perspektive](docs/renders/b-foto.jpg)

| Entwurf D – offen + Arbeits-Halbinsel | Entwurf E – Backofen vorne links | Bestand (heute) |
| --- | --- | --- |
| ![D](docs/renders/d-foto.jpg) | ![E](docs/renders/e-foto.jpg) | ![Bestand](docs/renders/bestand-foto.jpg) |

## Bedienung

- **Linke Maustaste**: drehen · **mittlere oder rechte Maustaste** (gedrückt halten): verschieben · **Mausrad**: zoomen
- **Maße**-Knopf oben (oder Taste **H**): alle Maße auf einmal aus/ein – nur die Küche ansehen
- Tasten **1–6**: Varianten wechseln · **M**: Messen · **Esc**: Auswahl/Messen beenden
- Am Handy/Tablet: ein Finger drehen, zwei Finger zoomen/verschieben

## Was die Seite kann

- **Varianten** oben umschalten (Tasten 1–6, Direktlinks `#bestand`, `#a` … `#e`):
  - *Bestand* – heute: Eckspüle, Halbinsel mit Kochfeld + Backofen, runde Theke
  - *Entwurf A* – Halbinsel mit Kochfeld + Backofen darunter
  - *Entwurf B* – Halbinsel mit Kochfeld, Backofen auf Greifhöhe im Hochschrank hinten links
  - *Entwurf C* – offen ohne Halbinsel, Kochfeld an der linken Wand, Hochschränke vorne links
  - *Entwurf D* – wie C, aber vorne eine Arbeits-Halbinsel (ohne Kochfeld) mit offenem Eckregal und Theke
  - *Entwurf E* – Kochfeld in der Halbinsel wie heute, Backofen im Hochschrank vorne links
- **Spüle** wahlweise **in der Ecke** (diagonal wie heute – Standard, Wunsch von Papa) oder **unter dem Fenster**;
  alle Entwürfe passen sich automatisch an. Ebenso die **Halbinsel gerade oder schräg** zur Raumkante.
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

## Die Raummaße (Stand: zweite Messung)

Blick vom Esszimmer in die Küche. Raum ist ein „U“, vorne offen. Die Ecken hinten sind 90°,
die rechte Wand ist aber 51 cm länger als die linke – **die offene Vorderkante läuft schräg**
(vorne links ≈ 102,5°, vorne rechts ≈ 77,5°, berechnet).

| Maß | Wert | Status |
| --- | --- | --- |
| Raumhöhe | 242 cm | gemessen (grob) |
| Breite hinten / vorne (quer) | 230 / 230 cm | gemessen → Seitenwände parallel |
| Linke Wand | ca. 291 cm, 27,5 cm dick (dahinter Wohnzimmer) | gemessen (Bauplan 290,2) |
| Rechte Wand gesamt | ca. 342 cm | gemessen |
| Fenster: links / Breite / rechts | 63 / 140 / 17 cm | gemessen – **Summe 220 ≠ 230 cm!** |
| Fenster: Oberkante → Decke | 33 cm | gemessen |
| Fenster: Brüstung | ≈ 140 cm | ungefähr → Fensterhöhe berechnet 69 cm |
| Fensternische (Wand → Glas) | 23,5 cm | gemessen (tiefe Fensterbank) |
| Rechts: Ecke → Kühlschrank-Aussparung | 66,5 cm | gemessen |
| Kühlschrank-Aussparung Breite | 60 cm | gemessen |
| Aussparung Tiefe / Höhe | 60 cm / bis Decke | **angenommen** |
| Aussparung → Türrahmen | 21,5 cm | gemessen |
| Speisekammertür: Durchgang / Rahmen | 66,5 × 198 cm / je 8 cm | gemessen (mit Rahmen ca. 83 cm) |
| Türrahmen → vorderes Wandende | 112 cm | gemessen |
| Heizkörper | 10 cm tief, Lage/Breite angenommen | teils angenommen |
| Heutiger Durchgang vorne rechts | knapp 90 cm | gemessen |
| Boden | Küche hell, Esszimmer dunkler, Übergangsleiste entlang der schrägen Kante | – |

Die rechte Wand läuft als lange Wand ins Esszimmer weiter (dahinter die Speisekammer).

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

1. Auf [vercel.com](https://vercel.com) mit dem GitHub-Konto anmelden (kostenloser „Hobby“-Plan reicht).
2. **Add New… → Project** → bei „Import Git Repository“ das Repo `ParentsKitchenRedesign` auswählen.
   Taucht es nicht auf: „Adjust GitHub App Permissions“ und dem Vercel-GitHub-App Zugriff auf das Repo geben.
3. Einstellungen so lassen – sie stehen schon in `vercel.json`:
   Framework **Vite**, Build-Befehl `npm run build`, Ausgabeordner `dist`, Root Directory `./`,
   keine Umgebungsvariablen nötig.
4. **Deploy** klicken. Nach ca. 1 Minute gibt es eine Adresse wie `parents-kitchen-redesign.vercel.app`.
   Diese **Produktions-Adresse** an die Eltern schicken – sie ist öffentlich.
   (Die automatischen Vorschau-Links einzelner Commits verlangen dagegen standardmäßig einen Vercel-Login;
   das lässt sich unter *Settings → Deployment Protection* abschalten.)
5. Jeder neue Push auf den Produktions-Branch wird automatisch neu veröffentlicht.
   Der Produktions-Branch steht unter *Settings → Git → Production Branch* – aktuell ist das der Branch
   mit dem Code (`claude/rodigs-kitchen-redesign-nhd7bo`, einziger Branch im Repo). Wird später auf
   `main` gemergt, dort auf `main` umstellen.
