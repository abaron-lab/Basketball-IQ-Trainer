# Kamera und Bewegung · #118 und #117

[Video zur Kamera](Kamera.mp4) · [Video zur Bewegung](Bewegung.mp4)

Ausgangspunkt ist der [Audit #116](../audit-116/README.md) auf Branchstand `2201b3a`. Die Coach Cam bleibt voreingestellt. Der Bildausschnitt berücksichtigt auch zurückliegende Passziele, Ballführer und ausdrücklich für den Spielzug markierte Verteidiger. Der Nachläufer und sein Verteidiger bleiben beim Entscheidungsstopp sichtbar.

## Geführte Wiederholung · #119

[Video mit Auflösung und Übungsversuch](Wiederholung.mp4)

„Nochmal“ öffnet die letzte Entscheidung auch bei offener Quizfrage. Der Anlauf beginnt rund 1,25 Spielsekunden vor dem Stopp. Am Stopp lässt sich die Kamera drehen. „Zurück“ neben dem Regler stellt die Ansicht wieder her. Erst „Auflösen“ zeigt bei einem Pass den Helfer in Gold und das Ziel mit Passweg in Grün. „Vormachen“ spielt die Lösung in Zeitlupe. „Selbst spielen“ wiederholt die Entscheidung ohne Zeitdruck und Wertung. Beim Verlassen bleibt die ursprüngliche Auswertung mit ihrem Quiz erhalten.

`python3 tools/guide_test.py --gpu` vergleicht die Spielerpositionen, Ballbesitz, Dribbling und Spielzeit bei unterschiedlichen Bildraten. Die Tests umfassen einen geblockten Durchbruch, eine Abwehrentscheidung und drei zweite Entscheidungen. Dazu kommen Pause, Überspringen, Auswertung, Homework-Bestwert und lokaler Speicher.

## Perspektiven ausprobieren

Die Parameter an die lokale Spieladresse anhängen. Die geführte Wiederholung ist über „Nochmal“ ohne Parameter verfügbar.

| Parameter | Verhalten |
|---|---|
| `?cam=broadcast` | Seitlicher Blick von oben |
| `?cam=player` | Tiefe Schulterkamera nach #85. Bei weit zurückliegenden Zielen weicht sie für mehr Übersicht zurück. |
| `?cam=still` | Fester Blick auf die Laufwege, kein Schnitt zur Wurfkamera. Auch bei reduzierter Bewegung im Betriebssystem aktiv. |

Die zusätzlichen Perspektiven sind Prototypen. Geprüft wurden Aufbau, Hilfe, Nachläufer und Rim Run in 5 gegen 5 mit vier Drehwinkeln und Rückkehr. Bei extremen Winkeln können sich Figuren verdecken.

## Messung

MacBook Air M3, acht GPU-Kerne, 16 GB. Chromium 148 im sichtbaren Fenster, ANGLE Metal auf Apple M3, 390 × 844 CSS-Pixel, Pixeldichte 2. Drei Läufe je Stand, wechselnde Reihenfolge, U12, `top/sag`, Seed 4173. [Rohdaten](metal.json). Die Tabelle zeigt den Median der drei jeweiligen Laufwerte in Millisekunden. Kleinere Werte sind besser.

| Abschnitt | Mittel vorher | Mittel nachher | P95 vorher | P95 nachher |
|---|---:|---:|---:|---:|
| Anlauf | 16,74 | 16,81 | 17,10 | 17,00 |
| Wurfkamera | 16,67 | 16,67 | 16,80 | 16,80 |

Die mediane Bildzeit lag durchgehend bei 16,7 ms. Gemessen wurden Browserintervalle. Die Videos laufen mit festem Zeitschritt und sind keine Leistungsmessung. Ein physisches Smartphone und schwächere GPUs wurden nicht getestet.

## Vergleich wiederholen

Python mit Playwright, Chromium, FFmpeg mit libx264 und das entpackte Paket three@0.149.0 unter `package/` werden benötigt. Alle Befehle im Projektordner ausführen. Für die Zeitmessung andere Tests vorher beenden.

```sh
python3 tools/player_perf.py --gpu --three package --base 2201b3a
python3 tools/decision_test.py --gpu
python3 tools/view_test.py --gpu
python3 tools/audit_refs.py --gpu --three package --out shots/nachher --probe
python3 tools/audit_3d.py --gpu --three package --out shots/audit
mkdir -p shots/base
git archive 2201b3a | tar xf - -C shots/base
python3 tools/compare_3d.py --gpu shots/vorher --root shots/base
python3 tools/compare_3d.py --gpu shots/nachher
python3 tools/join_3d.py
```

Die lokalen Dateien `shots/Kamera.mp4` und `shots/Bewegung.mp4` zeigen links die Referenz und rechts den Arbeitsstand. Die acht Szenen laufen mit Seed 116, 4 gegen 4, Stufe 1, Vereinshalle und regulären GLB-Figuren. Der Ballgewinn läuft mit halbem Tempo. Die anderen Clips zeigen fünf Simulationsschritte je Videobild bei 15 Bildern pro Sekunde, also 1,25-faches Tempo.

## Ergebnisse der Gegenprobe

- Mitspieler in Not, je 16 Fälle pro Format mit Seeds 1, 17, 116 und 4173. Im Hochformat sank die Zahl der Ballmitten außerhalb des Bildes von 11 auf 0. Der kleinste horizontale Abstand zum Bildrand betrug 23,4 px. Im Querformat blieb die Zahl bei 0. Die Projektion allein erkennt keine Verdeckung durch Hände oder Körper.
- Die sechs Varianten aus #116 bestanden die 144 Prüfungen mit beiden Teamgrößen, allen drei Stufen und vier Fenstergrößen einschließlich simulierter Browserleisten. Der Test prüft Spielerzentren, Sichtbarkeit der Modelle, Ball und Unterkante der Passmarken. Der ursprüngliche Mehrfenstertest blieb beim zweiten Menü hängen. Der neue Test verwendet die Audit-Szenen direkt.
- Beim Steal in `dpass/post` bleibt der Fangclip aktiv. In Bild 345 sank der Abstand von der Handfläche zur Ballmitte von 1,160 m auf 0,126 m. Bei `dinb/cut` bleibt der Ballgewinner ebenfalls ohne Jubel. Bei `dtwo/early` gewinnt die Abwehr Zeit, ohne den Ball zu erobern.
- Im Hochformat mit Seed 116 lagen in 0 von 799 Varianten relevante Spielerzentren außerhalb des Bildes. Vorher waren es 36. Alle Antworten, Entscheidungszeitpunkte und Fangzahlen stimmen je Variante mit dem Audit überein. Bei 772 Fangereignissen betrug der größte Handabstand 12,2 cm. Der kleinste Abstand zwischen Spielerzentren blieb bei 56 cm.
- Der Test mit 400 Würfen prüft die Aufrufe für Punkte und Abschluss. Der Szenariotest prüfte 3.995 Aufstellungen und zwölf Sprachwechsel. Der mobile Spieltest durchlief vier Runden im 5 gegen 5 inklusive Folgeentscheidung mit lokaler Offline-Konfiguration ohne JavaScript-Fehler.

### Offene Beobachtungen zu #117

Die Zahl der Varianten mit einem Fußmarker über 30 cm stieg von 549 auf 557. 40 kamen hinzu, 32 fielen weg. Die Marker sind keine verlässliche Zählung sichtbarer Rutschfehler. Belastete Füße und Überschneidungen bei Richtungswechseln brauchen weitere Sichtprüfung.

Der neue Durchlauf umfasste 117.797 statt 117.945 Schritte. In 30 Varianten wich die Dauer nach dem Entscheidungsstopp um bis zu 33 Schritte à 50 ms ab. Die Ursache ist nicht vollständig geklärt. Auch beim Nachspielen einzelner Fälle auf dem unveränderten Stand gab es Abweichungen zur Cloud. Die Aufnahmen zeigen einzelne Referenzszenen und ersetzen keine Abnahme aller Ballkontakte in Zeitlupe.

Eine gezielte lokale Nachmessung umfasste die 30 auffälligen Fälle und die übrigen Varianten von Aufbau, Backdoor, Durchbruch mit Kick-out und Passwegverteidigung. Von 118 Fällen unterschieden sich 9 im unveränderten lokalen Stand vom Cloud-Audit und 33 im neuen Durchlauf vom lokalen Altstand. Die Stichprobe ist gezielt ausgewählt. Sie erlaubt keine Hochrechnung auf alle Varianten.
