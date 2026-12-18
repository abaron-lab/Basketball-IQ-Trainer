# Art-Direction-Guide · Basketball IQ Trainer

Kompakter Leitfaden für die einheitliche Bildsprache, Farbpalette, Typografie und das visuelle Asset-Set von **Basketball IQ Trainer**.

## 1. Visuelle Leitidee

- **Stil:** **Modern Stylized 3D Sports Look („knackig & hell“)** — sauber, fröhlich, athletisch und auf den ersten Blick lesbar für Kinder und Jugendliche (10–14 Jahre, U10/U12/U14).
- **Klarheit vor Dekor:** Kräftige Silhouetten, hoher Kontrast auf dunklem Sport-Navy-Hintergrund, keine winzigen unleserlichen Texte in Icons oder Abzeichen. Alle Abzeichen müssen auch bei **48 × 48 px** auf dem Smartphone sofort erkennbar sein.
- **Offline-first & Datenschutz:** Keine externen Bild- oder Schrift-Requests zur Laufzeit. Alle Assets liegen lokal im Repository (`assets/`, `fonts/`, Root-Icons) und sind im Service Worker (`sw.js`) für den Offline-Cache registriert.

## 2. Kern-Farbpalette

| Rolle | Name | Hex | Verwendung |
|---|---|---|---|
| Hintergrund / Basis | Deep Sport-Navy | `#0D1528` | App-Hintergrund, Abzeichen-Hintergrund, Karten-Vignette |
| Spielfeld / Holz | Warm Maple | `#E8B87D` | Hallenparkett, warme Kontrastfläche |
| Spielfeld / Akzent | Court Teal | `#145E68` | Zonen, Spielfeld-Akzente, Mittelkreis-Ring (`#1FB5A3` in Badges) |
| Primär / Basketball | Basketball Orange | `#FF7A2F` | Ball, Mittelkreis-Wappen, App-Icon, Hitze-/Streak-Akzente |
| Belohnung / Highlight | Court Gold | `#FFC83D` | Sterne, Trophäen, Gold-Kartenstufe, Funken/Highlights |
| Aktion / Antrieb | Electric Blue | `#3B82F6` | Primäre Spielaktionen, Drive-/Start-Akzente, Energie-Ringe |
| Pass / Zusammenspiel | Pass Violet | `#7C5CFF` | Pass-Schilder, Assist-Pfeile (`#A66BFF` im Badge) |
| Erfolg / Bestätigung | Success Emerald | `#22C55E` | Richtige Entscheidung, Allrounder-Akzent (`#2ECC71`) |

### Spielerkarten-Stufen (`TIERS`)

| Stufe | Datei | Farbwelt |
|---|---|---|
| Bronze (`BRONZE`) | `assets/cards/bronze.webp` | Gebürstetes Kupfer-Bronze (`#B86B35` / `#E09A60`), diagonale Speed-Streifen |
| Silber (`SILBER`) | `assets/cards/silver.webp` | Kühles Titan-Silber (`#8FA3BF` / `#DCE8F8`), metallische Lichtstreifen |
| Gold (`GOLD`) | `assets/cards/gold.webp` | Leuchtendes Meisterschafts-Gold (`#FFC83D` / `#F5A623`), dezente Starburst-Strahlen |
| Diamant (`DIAMANT`) | `assets/cards/diamond.webp` | Prismatisches Kristall-Cyan-Blau (`#38BDF8` / `#7DD3FC`), facettierte Kanten |

*Wichtig für alle 4 Karten-Hintergründe:* Ruhige, leicht leuchtende Mitte ohne Text oder Figuren, damit der 3D-Avatar und die Werte (`LESEN`, `TEMPO`, `PASS`, `DRIVE`, `WURF`, `OHNE BALL`) klar im Vordergrund stehen.

## 3. Typografie

Beide Schriften liegen lokal als Latin-WOFF2 in `fonts/` (SIL Open Font License 1.1; **kein Google Fonts**):

- **Headlines, Zahlen & Badges:** `Bebas Neue` (`fonts/bebas-neue-latin.woff2`) — prägnante Sport-Display-Schrift für Titel, OVR-Werte, Punktestände und Timer.
- **UI-Texte & Erklärungen:** `Nunito` (`fonts/nunito-latin.woff2`, variable Schrift) — freundliche, runde, auf kleinen Bildschirmen sehr gut lesbare Fließ- und Buttons-Schrift.

## 4. Gestaltungsregeln je Asset-Klasse

1. **Abzeichen (`assets/badges/*.webp`, 256 × 256 px, Ziel 10–25 KB):**
   - Zentriertes rundes 3D-Metall-/Emaille-Sportmedaillon (~82 % Bildfläche) auf einheitlichem `#0D1528`-Hintergrund mit engem, dezentem Randglühen.
   - Abgeschrägter metallischer Außenring in der Akzentfarbe des jeweiligen Abzeichens (`BADGES[i].c` aus `js/state.js`), dunkler vertiefter Emaille-Kern (`#121E3A`) und ein einzelnes klares 3D-Symbol ohne Buchstaben oder Zahlen.
2. **Spielerkarten-Hintergründe (`assets/cards/*.webp`, 512 × 720 px, < 45 KB):**
   - Einheitliche geometrische Foil-/Kristall-Struktur mit dunkler Sport-Navy-Eckvignette und ruhigem Leuchtkern in der Kartenmitte.
3. **Mittelkreis-Wappen (`assets/textures/court_center.webp`, 512 × 512 px, < 45 KB):**
   - Flache, orthografische Draufsicht ohne Perspektivverzerrung und ohne Text — liest sich aus jedem Kamerawinkel auf dem 3D-Spielfeld sauber.
4. **App-Icons (`icon.svg`, `icon-512.png`, `icon-192.png`, `icon-180.png`):**
   - Vollflächiger Deep-Sport-Navy-Verlauf (`maskable`-tauglich für Android & iOS), Hauptmotiv im inneren 76-%-Sicherheitsbereich, kein kleinteiliger Text.

## 5. Vollständiges Asset-Verzeichnis

| Asset-Pfad | Zweck | Auflösung | Dateigröße | Erstellung / Quelle |
|---|---|---:|---:|---|
| `assets/badges/first.webp` | Abzeichen „Erstes Spiel“ (`#4a86ff`) | 256 × 256 | 9.980 B (9,7 KB) | Google Nano Banana 3 (Gemini) → WebP q84 |
| `assets/badges/perfect.webp` | Abzeichen „Perfekt“ (`#f5b800`) | 256 × 256 | 10.594 B (10,3 KB) | Google Nano Banana 3 (Gemini) → WebP q84 |
| `assets/badges/streak5.webp` | Abzeichen „Heiße Hand“ (`#ff8a3d`) | 256 × 256 | 9.796 B (9,6 KB) | Google Nano Banana 3 (Gemini) → WebP q84 |
| `assets/badges/streak10.webp` | Abzeichen „Unaufhaltsam“ (`#ff4d4d`) | 256 × 256 | 9.334 B (9,1 KB) | Google Nano Banana 3 (Gemini) → WebP q84 |
| `assets/badges/fast.webp` | Abzeichen „Blitzschnell“ (`#e8c400`) | 256 × 256 | 9.574 B (9,3 KB) | Google Nano Banana 3 (Gemini) → WebP q84 |
| `assets/badges/passer.webp` | Abzeichen „Passmeister“ (`#a66bff`) | 256 × 256 | 7.676 B (7,5 KB) | Google Nano Banana 3 (Gemini) → WebP q84 |
| `assets/badges/offball.webp` | Abzeichen „Ohne Ball stark“ (`#1fb5a3`) | 256 × 256 | 10.476 B (10,2 KB) | Google Nano Banana 3 (Gemini) → WebP q84 |
| `assets/badges/allpos.webp` | Abzeichen „Allrounder“ (`#2ecc71`) | 256 × 256 | 8.500 B (8,3 KB) | Google Nano Banana 3 (Gemini) → WebP q84 |
| `assets/badges/pro.webp` | Abzeichen „Profi“ (`#ffa000`) | 256 × 256 | 10.694 B (10,4 KB) | Google Nano Banana 3 (Gemini) → WebP q84 |
| `assets/badges/u12.webp` | Abzeichen „Großes Feld“ (`#3f8cff`) | 256 × 256 | 10.956 B (10,7 KB) | Google Nano Banana 3 (Gemini) → WebP q84 |
| `assets/badges/games10.webp` | Abzeichen „Immer dabei“ (`#9aa6bd`) | 256 × 256 | 6.598 B (6,4 KB) | Google Nano Banana 3 (Gemini) → WebP q84 |
| `assets/badges/record.webp` | Abzeichen „Rekordjäger“ (`#ff5a8a`) | 256 × 256 | 10.270 B (10,0 KB) | Google Nano Banana 3 (Gemini) → WebP q84 |
| `assets/badges/homework.webp` | Abzeichen „Fleißig“ (`#1fb5a3`) | 256 × 256 | 8.572 B (8,4 KB) | Nano-Banana-Teal-Medaillon + 3D-schattierte Klemmbrett-Vektorgrafik → WebP q84 |
| `assets/cards/bronze.webp` | Spielerkarte Stufe Bronze | 512 × 720 | 35.822 B (35,0 KB) | Abgeleitet aus Nano-Banana-Foil-Basis (Bronze-Grading & Foil-Streifen) → WebP q84 |
| `assets/cards/silver.webp` | Spielerkarte Stufe Silber | 512 × 720 | 37.364 B (36,5 KB) | Abgeleitet aus Nano-Banana-Foil-Basis (Titan-Grading & Lichtstreifen) → WebP q84 |
| `assets/cards/gold.webp` | Spielerkarte Stufe Gold | 512 × 720 | 42.934 B (41,9 KB) | Abgeleitet aus Nano-Banana-Foil-Basis (Gold-Grading & Starburst) → WebP q84 |
| `assets/cards/diamond.webp` | Spielerkarte Stufe Diamant | 512 × 720 | 37.238 B (36,4 KB) | Google Nano Banana 3 (Gemini) → WebP q81 |
| `assets/textures/court_center.webp` | Mittelkreis-Wappen fürs 3D-Feld | 512 × 512 | 37.824 B (36,9 KB) | Eigene orthografische Vektorgrafik (SVG → 1024px → 512px WebP q86) |
| `icon.svg` | Vektor-App-Icon & Favicon | skalierbar (512²) | 5.811 B (5,7 KB) | Eigene 3D-schattierte Sport-Vektorgrafik |
| `icon-512.png` | PWA-App-Icon (Standard & Maskable) | 512 × 512 | 186.943 B (182,6 KB) | Gerendert aus `icon.svg` (2× Supersampling, Lanczos, PNG opt.) |
| `icon-192.png` | PWA-App-Icon (Home-Bildschirm) | 192 × 192 | 39.208 B (38,3 KB) | Gerendert aus `icon.svg` (Lanczos, PNG opt.) |
| `icon-180.png` | Apple Touch Icon (iOS) | 180 × 180 | 35.025 B (34,2 KB) | Gerendert aus `icon.svg` (Lanczos, PNG opt.) |

**Gesamtgröße der 18 neuen WebP-Assets unter `assets/`:** **314.202 B (~306,8 KB)** — ideal für den mobilen Offline-Cache der PWA.
