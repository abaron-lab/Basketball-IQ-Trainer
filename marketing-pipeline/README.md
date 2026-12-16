# Basketball IQ Trainer – Instagram-Reels Marketing-Pipeline (9:16)

Isolierte Produktions-Pipeline für Instagram Reels (`1080×1920`, 9:16, 60 fps) – komplett getrennt vom Produktiv-Code der App.

## 1. Ordnerstruktur

```text
marketing-pipeline/
├── 01_raw/          # Echtes U12-Video & Trainerfoto
├── 02_captures/     # Automatische 9:16-Screenshots aus der App (1080×1920)
├── 03_keyframes/    # Nano Banana 3 Outputs
├── 04_clips/        # Google Flow Übergänge
├── 05_output/       # Transparente UI-Overlays & finaler Reels-Export
├── capture.mjs      # Playwright-Skript für 9:16-App-Captures
└── ui-overlay/      # Schwebende 3D-Entscheidungs-Buttons (transparent, 60 fps)
    ├── index.html
    ├── style.css
    └── render-overlay.mjs
```

### Einrichtung (einmalig)

```bash
cd marketing-pipeline
npm install
```

Voraussetzungen: Node.js 22+, Chromium (z. B. via Playwright) und `ffmpeg` (für den Alpha-Video-Export). Im Repo-Root sollte `package/` oder `node_modules/three/` vorhanden sein (erledigt das Environment-Setup), sonst lädt Three.js über jsDelivr.

---

## 2. 9:16 App-Captures (`capture.mjs`)

Erzeugt drei exakt aufeinander abgestimmte `1080×1920`-PNGs (`540×960` Viewport × `deviceScaleFactor: 2` für echtes Mobile-Hochformat in voller Full-HD-Schärfe) unter `02_captures/`:

| Datei | Inhalt |
| --- | --- |
| `03_app_3d_clean.png` | 3D-Szene exakt im Entscheidungsmoment eingefroren (Standard: Aufbau an der Dreierlinie von hinten, Arena), **ohne** HUD, UI-Buttons, Vignette und Bodenring |
| `03_app_3d_with_ui.png` | **Exakt derselbe Frame** mit allen Entscheidungs-Buttons, Pass-Schildern und HUD |
| `04_taktikboard.png` | Taktikboard-/Auswertungsansicht (`#feedback` mit `<canvas id="mini">`, Lösungspfeil, Legende, „Merk dir“-Regel und „Warum?“-Erklärung) |

### Wie Kamera und Freeze-State gesteuert werden

Das Skript ändert keinen Produktiv-Code, sondern nutzt die vorhandenen App-Schnittstellen:
- **Kamera & Spielort:** Über die nativen URL-Parameter der App (`?fx=1`, optional `?halle=neu` für Vereinshalle, `?cam=player|broadcast|still`, `?look=comic|stil|klassisch`, `?g=w` für die Mädchen-Version). Die Standard-Third-Person-Kamera (`CP`/`CAM_HI` in `js/game.js`) filmt den Ballführer im Hochformat von hinten Richtung Korb.
- **Exakter Freeze-Moment:** `capture.mjs` baut den Spielzug deterministisch über `buildScenario(seed, play, variant)` auf, startet den Anlauf (`beginApproach()`) und spult über `window.__ffUntil(() => window.__G.phase === 'decide')` exakt bis in `startDecide()` vor. Dort steht die Spielzeit still (`advanceSimulation` bricht in `G.phase === 'decide'` ab), sodass `03_app_3d_with_ui.png` und `03_app_3d_clean.png` pixelidentisch sind.

### Andere Spielzüge auswählen

Alle 44 Spielzüge aus `PLAYS` in `js/playlist.js` lassen sich per `--play <id>:<variante>` steuern:

```bash
# Standard: Aufbau über die Mitte an der Dreierlinie (Hilfe vom linken Flügel, Arena)
node marketing-pipeline/capture.mjs

# Andere Variante desselben Spielzugs (freier Zug zum Korb oder freier Wurf)
node marketing-pipeline/capture.mjs --play top:drive --seed 42
node marketing-pipeline/capture.mjs --play top:sag --seed 42

# Durchbruch & Kick-out im 5-gegen-5 (U12/U14)
node marketing-pipeline/capture.mjs --play dkick:kickL --mode 5 --seed 17

# Angriff über den Flügel in der Vereinshalle
node marketing-pipeline/capture.mjs --play wing:helpTop --halle neu

# Abwehr-Situation (Mann-Mann-Verteidigung)
node marketing-pipeline/capture.mjs --play dball:wing --seed 7

# Mit Mädchen-Version & näherer Schulterkamera
node marketing-pipeline/capture.mjs --play top:helpL --girl --cam player
```

Alle Optionen anzeigen: `node marketing-pipeline/capture.mjs --help`

---

## 3. Schwebende 3D-UI-Buttons (`ui-overlay/`)

Isolierte `1080×1920`-Animation auf **transparentem Hintergrund** mit den Original-Farben, Verläufen, Border-Radien und Schriften (`Nunito` / `Bebas Neue` aus `fonts/`) der App:

- **0,00 s – 1,05 s:** Gestaffelter 3D-Einflug (`perspective` + `rotateX/Y`) mit weichen Schlagschatten und Specular-Glanz.
- **Laufend:** Ruhige Schwebe-Bewegung im 3D-Raum.
- **Ab 1,50 s:** Der richtige Button hebt sich nach vorne hervor (Hover/Glow-Effekt + Lichtsweep).
- **2,12 s – 2,45 s:** Kurze Klick-Animation (Scale-Down + Ripple-Welle).
- **2,34 s – 3,15 s:** Grünes Feedback-Aufleuchten (`#36d07b → #17a55a`) mit Checkmark-Badge und Lichtring.
- **3,15 s – 3,60 s:** Sanfter Ausflug (mit `--hold` abschaltbar).

### Transparentes Video exportieren (60 fps mit Alpha-Kanal)

```bash
# Standard: WebM (VP9 mit Alpha-Kanal yuva420p) -> 05_output/ui_buttons_overlay.webm
node marketing-pipeline/ui-overlay/render-overlay.mjs

# Apple ProRes 4444 mit Alpha (.mov, ideal für Final Cut / Premiere / DaVinci / CapCut)
node marketing-pipeline/ui-overlay/render-overlay.mjs --format mov

# Beide Formate gleichzeitig exportieren
node marketing-pipeline/ui-overlay/render-overlay.mjs --format both

# Anderen richtigen Button wählen (0 = Zum Korb, 1 = Pass, 2 = Selbst werfen)
node marketing-pipeline/ui-overlay/render-overlay.mjs --correct 0
node marketing-pipeline/ui-overlay/render-overlay.mjs --correct 1 --pass-label "Center" --pass-num 5
```

Für eine lokale Live-Vorschau im Browser (mit Schachbrett-Hintergrund) einfach `marketing-pipeline/ui-overlay/index.html?preview=1` über einen lokalen Webserver öffnen.
