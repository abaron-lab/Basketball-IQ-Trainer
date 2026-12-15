# Halle und räumlicher Ton · #122

[Video mit Stereoton](Halle.mp4) · [Messdaten](metal.json)

Oben läuft der Stand von PR #127 (01ca25d), unten der neue Stand. Der Ton gehört zur unteren Ansicht. Beide zeigen denselben Angriff in der Vereinshalle (5 gegen 5, Stufe 2, top/helpL, Seed 2). Der Pass nach links führt zum Treffer, der nach rechts wird abgefangen. Für die Aufnahme laufen drei Simulationsschritte je Bild bei 20 Bildern pro Sekunde. Der Offline-Audiomix enthält die Spielgeräusche ohne die laufend berechnete Hintergrundschleife.

## Darstellung und Ton

- Parkettmaserung, diffuse Reflexe zweier Lichtreihen, weichere Kontaktschatten und kräftigere Ziffern. Die Reflexe verwenden die Blickrichtung und eine angenommene Deckenhöhe von sieben Metern. Der Boden spiegelt keine Spieler.
- Zwei Trainer und acht Ersatzspieler entstehen in beiden Hallen aus zwei instanzierten Geometrien für Sitzflächen und Figuren. Nach einem Treffer oder Ballgewinn reagieren die Mannschaften zeitversetzt. Die Gesichter der GLB-Spieler wechseln über den vorhandenen Texturatlas. Die vereinfachten Ersatzmodelle behalten ihre bisherige Mimik.
- Feldgeräusche folgen der Kameraprojektion. Bei direkten Pässen über drei Meter im Abschluss ruft der Empfänger kurz. Der synthetische Laut bleibt bei stummem Feld, ausgeschalteter Sprache und laufender Ansage aus. Es gibt keinen akustischen Lösungshinweis vor der Entscheidung.
- Die Halle aktualisiert Zuschauer und Bänke mit höchstens 30, 16 oder 8 Hz in Spielzeit. Touchgeräte starten auf der mittleren Stufe, Lite auf der niedrigsten. Die beiden unteren Stufen verzichten auf Kamerablitze, die niedrigste zusätzlich auf Bodenreflexe. Spielsimulation und Steuerung behalten ihren Takt.

Keine zusätzlichen Downloads im Spiel. Geometrie, Shader und Zuruf wurden im Projekt erzeugt. Die vorhandenen Aufnahmen im Spiel und im Video stammen aus ElevenLabs Sound Effects. Die [Lizenzhinweise](../../lizenzen.html) gelten weiterhin.

## Leistung

MacBook Air M3, Chromium mit ANGLE Metal im sichtbaren Fenster, 390 × 844 CSS-Pixel, DPR 2, lokaler Server. Je drei Läufe mit wechselnder Reihenfolge, Szene top/sag. Angegeben ist jeweils der Median der drei Messwerte.

| Messwert | #127 | #122 |
| --- | ---: | ---: |
| Bildzeit im Anlauf, Median | 16,7 ms | 16,7 ms |
| Bildzeit in der Wurfkamera, Median | 16,7 ms | 16,7 ms |
| 95. Perzentil in beiden Phasen | 17,6 ms | 17,6 ms |
| Erste Meldung des geladenen Spielermodells | 328,4 ms | 354,6 ms |

Der Ladeindikator misst die Zeit bis zur Verfügbarkeit des Spielermodells. Die Messbereiche überschneiden sich (326–445 und 346–382 ms). Aus drei Läufen lässt sich die Ursache der Differenz nicht ableiten. Die Bildzeiten sind Browserintervalle. Ein physisches Smartphone wurde nicht gemessen.

## Wiederholen

Aus dem Projektverzeichnis mit lokal entpacktem three@0.149.0 in package, Playwright und FFmpeg.

```sh
python3 tools/player_perf.py --gpu --three package --base 01ca25d
python3 tools/atmosphere_test.py --gpu
python3 tools/hall_test.py --gpu --out shots/122/halls
python3 tools/finish_test.py --gpu
python3 tools/pass_test.py --gpu
python3 tools/audit_3d.py --gpu --three package --out shots/122/audit
mkdir -p shots/122/base
git archive 01ca25d | tar xf - -C shots/122/base
python3 tools/hall_video.py --gpu
```

Die Auditprotokolle der 799 Szenen sind gegenüber #127 bytegleich, einschließlich Entscheidungsstopps, Kamera, Aufstellungen, Lösungen und Fangabständen. Die zehn Wiederholungen reproduzieren den Ballflug bis auf weniger als einen Mikrometer. Die Stereoprüfung misst die Energie des Zurufs getrennt je Kanal und prüft Stummschaltung und Vorrang laufender Ansagen.
