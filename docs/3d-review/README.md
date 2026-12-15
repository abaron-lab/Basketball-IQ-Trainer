# 3D-Audit nach der Integration

[Video ansehen](Vergleich.mp4) · [Messwerte aller 857 Varianten](fusskontakte.csv) · [Metal-Messungen](metal.json)

Verglichen wurden der integrierte Stand `390387e` und die Änderungen auf `codex/3d-review`. Die 58 zusätzlichen Varianten gegenüber dem ersten Audit sind auf beiden Seiten enthalten.

## Trefferjubel

[Korbleger und beide Dreiergesten im Hochformat](Trefferjubel.mp4)

Der Werfer spannt nach einem erfolgreichen Korbleger beide Arme an. Nach einem erfolgreichen Dreier zeigt er je nach Runde oder Ballbesitz mit einer oder beiden Händen drei Finger. Die Entscheidung verwendet dieselbe Dreierlinie wie die Matchwertung, einschließlich der Ecken. Die fünf allgemeinen Gesten bleiben für Mitspieler und andere Treffer verfügbar.

Nach der Landung zeigt die Wurfkamera den Werfer. Die feste Ansicht, reduzierte Bewegung und die geführte Wiederholung bleiben ohne diesen Schnitt. Die Vorschau zeigt drei synchronisierte Abschlüsse aus dem Spiel mit 30 Simulationsschritten pro Sekunde, abgespielt bei 20 Bildern pro Sekunde. Die Endbilder werden kurz gehalten.

`tools/gesture_test.py` prüft im Hoch- und Querformat zwei Korblegertreffer, beide Dreiergesten, zwei Fehlwürfe und die Position der Hände im Bild. Die zusätzlichen Gesten sind im 3D-Modell enthalten. Die alte Ersatzfigur nutzt weiterhin ihren bisherigen Jubel.

## Nachprüfung von Füßen, Wurf und Jubel

[Zeitlupe und drei neue Gesten ansehen](Fussarbeit-Wurf-Jubel.mp4)

Der Vergleich beginnt mit dem Stand von `d496628`. Links ist der bisherige Ablauf zu sehen, rechts die überarbeitete Bewegung. Die Kamera zeigt zuerst die Füße von Nummer 4 bei wpost/behind (60 Hz), ab 4,6 Sekunden die Wurfhand bei top/sag (120 Hz). Ab 9,6 Sekunden folgen Armzug, Gruß und Siegespose als separate Vorschau. Die Kamera wurde für diese Aufnahmen dicht an die Figuren gesetzt.

Bei schnellen Drehungen bekam das linke Bein oft den ersten Schritt, obwohl der rechte Fuß weiter vom Ziel entfernt war. Jetzt vergleicht die Figur die Abstände beider Standfüße im selben Bild, dreht sich im Stand langsamer und setzt bei schnellen Drehungen zügiger nach. Das gilt spielzugübergreifend. Für ballführende Spieler, Passempfänger und laufende Aktionsclips bleibt die Ausrichtung direkt an die Spiellogik gekoppelt.

| Prüfung | Bisher | Jetzt |
| --- | ---: | ---: |
| 857 Varianten bei 20 Hz mit mehr als 30 cm Versatz | 56 | 0 |
| Median des größten Versatzes pro Szene | 9,4 cm | 4,7 cm |
| Maximum bei 20 Hz | 39,0 cm | 25,3 cm |
| 56 vormals auffällige Varianten bei 60 Hz über 30 cm | 23 | 0 |
| Maximum dieser 56 bei 60 Hz | 39,8 cm | 16,0 cm |

Der größte verbleibende Versatz bei 20 Hz betrifft dflash/high. Die Messung betrachtet durchgehend belastete Knöchel oder Zehen. Sie erfasst weder jede Schuhdrehung noch Bewegungen zwischen zwei Messpunkten. In allen 857 Vergleichen waren Antworten, Aufstellungen, Kamera beim Stopp, Stoppzeitpunkte, Bilderzahl und Anzahl der Fänge gleich. Die Einzelvarianten liefen mit Startwert 116 und der richtigen Antwort.

Beim Sprungwurf kommt die rechte Hand während der Streckung hinter den Ball. Die Finger zeigen beim Loslassen nach oben und danach nach vorn unten. Die Stützhand und die Spur des Ballknotens bleiben erhalten. Bei 30, 60 und 120 Hz lag der Abstand zwischen Mittelfingergrundgelenk und Ballmitte im letzten Bild vor der Freigabe bei 13,2 cm (Ballradius 12,2 cm). Die fünf Jubelclips wechseln mit Spieler und Runde beziehungsweise Ballbesitz. Die drei neuen Clips gehören zum GLB-Modell. Vor der Erweiterung um den Trefferjubel wuchs das Modell um rund 70 KiB. Mit allen Gesten sind es rund 191 KiB gegenüber dem Ausgangsstand.

[Bildzeiten auf dem Apple M3](metal-bewegung.json) wurden in Chromium mit ANGLE Metal für top/sag gemessen. In je drei Läufen vor und nach der Anpassung betrug der Median beim Anlauf und Wurf 16,7 ms. Das 95. Perzentil sank im Anlauf von 17,8 auf 17,4 ms und stieg beim Wurf von 16,8 auf 17,5 ms. Beim Wurf wurden in der mittleren Messung keine Bildabstände über 25 ms erfasst. Ein erneuter Test auf einem physischen iPhone steht aus.

Der Test mit `--all` ermittelt die Varianten aus dem aktuellen Spielzugkatalog. Er schlägt bei mehr als 30 cm Versatz fehl. Zusätzlich prüft er Drehungen in beide Richtungen mit 20, 30, 60 und 120 Hz. Für den Nachtest mit `--audit` stammt die Eingabedatei aus dem Lauf vor dieser Nachprüfung.

```sh
python3 tools/footwork_test.py --gpu --all
python3 tools/footwork_test.py --gpu --audit shots/review/final/cases.jsonl
python3 tools/gesture_test.py --gpu
python3 tools/finish_test.py --gpu
python3 tools/player_perf.py --gpu --three package --base d496628
python3 tools/match_test.py --gpu
```

## Ursprüngliches Audit

### Was beim Start passiert ist

Vor dem ersten Bild zeigten alle Figuren zum Korb. Die Verteidiger drehten sich dann zum Ball, während die Fußkorrektur bereits den Stand fixierte. In der Nahaufnahme ist das an Nummer 4 zu erkennen. Jetzt beginnen die Spieler ohne Ball zum aktuellen Ballführer ausgerichtet. Nach einem Ausgleichsschritt werden alte Fußversätze verworfen. Beim Antritt darf das hintere Bein abdrücken, sobald das vordere wieder sinkt.

Im Video zeigen die ersten drei Sekunden dieselbe halbe Sekunde in Zeitlupe (4 gegen 4, Stufe 1, top/helpL, Startwert 116). Danach zeigt der Vergleich zwei vollständige Ballbesitze bei Startwert 1 im Training (5 gegen 5, Stufe 2). Links beginnt der Angriff wie bisher durch die Mitte, rechts über den Flügel. Die Eingaben erfolgen automatisch. Das Video ist stumm.

## Ergebnisse

In der Vereinshalle liefen alle Einzelvarianten mit den 3D-Modellen, Startwert 116, beiden Teamgrößen und allen drei Stufen bei 390 × 844 mit 20 Simulationsschritten pro Sekunde. Die Messung erfasst je Szene den größten horizontalen Versatz eines als belastet markierten Knöchels oder Zehs.

| Messgröße | Vorher | Nachher |
| --- | ---: | ---: |
| Szenen über 30 cm | 546 | 56 |
| Median der größten Verschiebung | 34,8 cm | 9,4 cm |
| Größte Verschiebung | 51,3 cm | 39,0 cm |
| Relevante Figuren mit Körpermitte außerhalb des Bildes am Stopp | 0 | 0 |
| Fangvorgänge | 854 | 854 |
| Maximaler Abstand Handfläche zu Ballmitte beim Fang | 12,2 cm | 12,2 cm |
| Kleinster Abstand zwischen Spielermitten | 56 cm | 56 cm |

Aufstellungen, Kamerapositionen am Stopp, richtige Antworten, Stoppzeitpunkte und Szenenlängen blieben in allen 857 Vergleichen gleich. Der Abstand der Spielermitten schließt Überschneidungen von Armen und Trikots nicht aus. Die Kameraprüfung erkennt keine Verdeckung durch andere Figuren.

Bei 60 Hz wurden die ersten 0,6 Sekunden von 126 Varianten aus top, wing, swing, crun, rimrun und dpass geprüft. Die Anzahl über 30 cm fiel von 74 auf 0, das Maximum von 57,4 auf 5,2 cm. Ein eigener Test prüft hier künftig eine Obergrenze von 10 cm.

## Bildzeiten auf dem Mac

Im sichtbaren Chromium-Fenster mit ANGLE Metal auf dem Apple M3 ergaben je drei Läufe von top/sag vor und nach der Änderung für Anlauf und Wurf einen Median von 16,7 ms. Das 95. Perzentil lag jeweils bei 17,6 ms (Median der drei Messläufe). Im Anlauf lagen im Median zwei Bilder über 25 ms, beim Wurf keines. Drei zusätzliche Ballbesitze mit Startwert 12 erreichten ebenfalls 16,7 ms. Das sind Bildabstände des Browsers. Für die neuen Angriffe liegen keine separaten GPU-Zeitreihen vor.

## Offene Punkte vor der Nachprüfung

1. **Drehungen bei Abspiel und Abschluss.** 56 Varianten lagen bei 20 Hz über 30 cm, darunter fünf neue Fälle. Beim Nachtest dieser 56 mit 60 Hz lagen noch 23 über der Schwelle. Besonders auffällig waren wpost/behind (4 gegen 4, Stufe 1, dH rechts, knapp 40 cm) und swing/swing (4 gegen 4, Stufe 2, dOW rechts, 37 cm). Die fünf neu hinzugekommenen Fälle blieben bei 60 Hz unter der Schwelle. 22 der 23 Fälle betrafen den rechten Fuß. Die Marker dienen der Vorauswahl für eine Sichtprüfung. Die übrigen 801 Szenen wurden nicht vollständig mit 60 Hz nachgemessen.
2. **Schultern und Trikots.** In der Nahaufnahme von Nummer 4 wirken die Übergänge am Armausschnitt bei abgesenkten Armen kantig. Eine Prüfung der Gewichte am Schultergelenk und der Trikotgeometrie wäre sinnvoll.
3. **Variabilität.** Neben dem bisherigen Angriff stehen jetzt Flügel mit Pass zurück zum Aufbau und Seitenwechsel über den Aufbau zur Verfügung. Beide nutzen die Entscheidung zwischen Freilaufen und Schneiden sowie den Rückpass mit anschließender Hilfeentscheidung. Die erste richtige Aktion ist in allen drei Abläufen ein Pass. Ein freier direkter Durchbruch wäre eine sinnvolle weitere Variante. Clutch Time startet weiter fest über die Mitte.

Der Matchtest prüft die neuen Folgen einschließlich Replay, Wertung und Übergängen. Das Taktikbrett bleibt erhalten. Die Bedienung wurde in Chromium bei 320 × 568, 390 × 844, 568 × 320 und 844 × 390 geprüft. Für den integrierten Ausgangsstand liegt eine positive Rückmeldung vom iPhone vor. Diese Änderungen wurden lokal auf dem Mac geprüft.

## Nachvollziehen

Mit lokalem Three.js 0.149 unter package/ und Playwright im Projektverzeichnis ausführen.

```sh
python3 tools/audit_3d.py --gpu --three package --out shots/review/final
python3 tools/footwork_test.py --gpu --audit shots/review/final/cases.jsonl
python3 tools/match_test.py --gpu
python3 tools/guide_test.py --gpu
python3 tools/pass_test.py --gpu
python3 tools/player_perf.py --gpu --three package --base 390387e --possession
```

Für den Startvergleich kann der Test über `--root` auch ein entpacktes Archiv von 390387e laden.
