# Ballbesitz und Match · #123

[Vorher und nachher im Hochformat](Ballbesitz.mp4) · [GPU-Messungen](metal.json)

Im Hauptmenü öffnet **Ballbesitz & Match** die neuen Spielarten. **Spielen** startet weiterhin die bisherigen Übungen. Mannschaftsgröße und Schwierigkeitsgrad gelten auch für den neuen Modus. Über „In der Abwehr starten“ lässt sich die erste Rolle wählen.

| Spielart | Ablauf |
| --- | --- |
| Training | Ein Ballbesitz mit markierter Lösung und ohne Zeitlimit |
| Challenge | Ein Ballbesitz mit dem Zeitlimit der gewählten Stufe pro Entscheidung |
| Match | 60 Sekunden Spielzeit mit wechselndem Ballbesitz |
| Clutch Time | 12 Sekunden, 0 zu 2, immer derselbe erste Angriff bei gleichen Einstellungen |

## Was passiert auf dem Feld?

- Der Angriff beginnt über die Mitte, über den Flügel mit Pass zurück zum Aufbau oder mit einem Seitenwechsel über den Aufbau. In Clutch Time bleibt der Start über die Mitte fest. Nach dem Pass entscheidet die Stellung des eigenen Verteidigers, ob ein Schnitt zum Korb oder Platzmachen sinnvoll ist. Der Rückpass kommt in den Lauf. Die Hilfe bestimmt die Wahl zwischen Korbleger, Abspiel und Ballsicherung.
- In der Abwehr beginnt die Sequenz einen Pass vom Ball entfernt. Nach jeder richtigen Position läuft die eigene Figur dorthin, während der Gegner weiterspielt. Zwei weitere Pässe können die Aufgabe zwischen Passweg und Hilfe wechseln lassen. Fehler können den Ballbesitz vorzeitig beenden.
- Treffer zählen nach der eingezeichneten Zweier- und Dreierlinie. Die taktische Wahl wird getrennt gewertet. Ballverlust, erfolgreicher Stopp und Treffer wechseln den Angriff. Bei Fehlwürfen wird der Rebound anhand des nächsten Spielers zum freien Ball bei der Auswertung zugeteilt. Beim Offensivrebound oder einer Ballsicherung beginnt dieselbe Mannschaft den nächsten Aufbau. Der Rebound wird nicht separat ausgespielt.
- Die Uhr misst Bewegungen in Spielzeit und Entscheidungen in Echtzeit. Pause, App-Wechsel, Auswertung und Replay kosten keine Zeit. Ein vor Ablauf der Uhr losgelassener Wurf darf noch zählen. Bei Gleichstand endet das Spiel unentschieden.
- Die Nummern über dem Taktikbrett zeigen die einzelnen Entscheidungen. „Nochmal“ startet das zugehörige 3D-Replay. Bei einer richtigen Zwischenentscheidung zeigt „Vormachen“ die Bewegung bis zum nächsten Stopp. Das Match bleibt lokal und schreibt keine XP, Ranglisten- oder Hausaufgabenergebnisse.

## Reproduktion

Der stumme Vergleich zeigt links die bisherige Kurzübung mit erzwungener Folgeentscheidung auf Stand 6b6dc3d und rechts den Trainingsmodus. Beide beginnen mit top/helpL, Seed 12, 5 gegen 5, Stufe 2. Die Eingaben erfolgen automatisch. Je drei Simulationsschritte bei 60 Hz ergeben ein Bild des Videos mit 20 Hz.

```sh
python3 tools/match_test.py --gpu
python3 tools/guide_test.py --gpu
python3 tools/homework_test.py --gpu package/build/three.min.js
mkdir -p shots/123/base
git archive 6b6dc3d | tar xf - -C shots/123/base
python3 tools/match_video.py --gpu
python3 tools/player_perf.py --gpu --three package --base 6b6dc3d --possession
```

## Leistung

MacBook Air M3 mit ANGLE Metal im sichtbaren Chromium-Fenster, 390 × 844 CSS-Pixel, DPR 2. Die Tabelle zeigt jeweils den Median aus drei Läufen. Für den direkten Vergleich lief dieselbe Kurzübung (top/sag) in wechselnder Reihenfolge. Die letzte Spalte misst separat den vollständigen Trainingsangriff aus dem Video.

| Bildzeit | Kurzübung vor #123 | Kurzübung mit #123 | Drei Entscheidungen |
| --- | ---: | ---: | ---: |
| Anlauf, Median | 16,7 ms | 16,7 ms | 16,7 ms |
| Anlauf, 95. Perzentil | 17,6 ms | 17,7 ms | 16,8 ms |
| Wurfkamera, Median | 16,7 ms | 16,7 ms | 16,7 ms |
| Wurfkamera, 95. Perzentil | 17,7 ms | 17,6 ms | 16,8 ms |

Die Layouttests laufen in Chromium bei 320 × 568, 390 × 844, 568 × 320 und 844 × 390. Die Messwerte stammen vom Mac. Ein physisches Smartphone wurde nicht getestet.
