# Pässe, Abschlüsse und Wertung · #121

[Vorher und nachher im Video](Abschluesse.mp4) · [Messwerte auf dem Apple M3](metal.json)

Der Vergleich zeigt einen Bodenpass zum Backdoor-Cut, eine Ablenkung vor dem Ballgewinn, den einhändigen Pass zum Flügel, einen Brettleger und einen freien Sprungwurf. Links läuft der Stand von PR #126 (`fe3630c`), rechts die Weiterentwicklung. Beim letzten Wurf bleibt die Entscheidung auf beiden Seiten 100 Punkte wert. Das Taktikbrett zeigt weiterhin die Stellung beim Stopp.

## Spielverhalten

- Bei Zuspielen zu einem Korbleger aus drei bis neun Metern berührt der Ball einmal den Boden. Die Flugzeit berücksichtigt die Distanz. Abwurf- und Fanghöhe sowie der Rücksprungfaktor bestimmen den Kontaktzeitpunkt. Der Ball verliert am Boden horizontales Tempo und bekommt Vorwärtsdrall.
- Kurze direkte Pässe im Abschluss können aus einer Hand kommen. Die Spielfigur streckt den passenden Arm zum Ziel. Ein Verteidiger kann einen abgefangenen Pass an einer Hand ablenken und anschließend sichern. Die Handflächen der GLB-Figuren bestimmen den Kontaktpunkt. Die Passart ergibt sich aus der Situation. Die Bedienung bleibt gleich.
- Die Wertung steht vor dem Abschluss fest. Bei einer falschen Wurfentscheidung geht der Ball immer daneben. Bei richtig gewählten eigenen Sprungwürfen, freien Durchbrüchen und den Abschlüssen über `passOk` bestimmt ein eigener Zufallsgenerator das Ergebnis. Abstand zum Verteidiger und bei Sprungwürfen die Wurfweite beeinflussen die Chance. Die Werte sind unkalibrierte Spielparameter. Die Brettvariante wird nur gewählt, wenn die Flugvorschau tatsächlich das Glas trifft und das geplante Ergebnis liefert. Bei Fehlwürfen variiert die Richtung des Abprallers.
- Bei gleicher Wahl verwendet die Wiederholung die Zeitschritte des Originals auch nach dem Stopp. Der Impuls auf das Netz folgt der Ballbewegung. Bei einem Fehler zeigt „Vormachen“ die empfohlene Aktion. „Selbst spielen“ erlaubt auch die ursprüngliche Entscheidung ohne zusätzliche Wertung.
- Spezielle Szenen mit fest eingeplantem Block, Rebound oder Verteidigungsergebnis behalten ihre Abläufe. Der Ballgewinn folgt weiter der Spielentscheidung. Die Ablenkung ist eine Animation am Kontaktpunkt. Eine freie Kollisionserkennung für beliebige Eingriffe in die Flugbahn gehört nicht dazu. Die bestehende Flugkorrektur und Zeitgrenze für problematische Ringkontakte bleiben aktiv.

## Prüfungen

Alle Befehle im Projektordner ausführen. Die Umgebung entspricht [Kamera und Bewegung](../camera-motion/README.md).

| Befehl | Ergebnis |
|---|---|
| `python3 tools/pass_test.py --gpu` | Bei 20 und 60 Schritten pro Sekunde beide Hände, Abwurf, Fang, Boden, Drall und Ablenkung geprüft. |
| `python3 tools/finish_test.py --gpu` | Zehn Verläufe inklusive Brett, Ring, Netz und Rebound. Bei 30 Schritten/s im Original und 20 Aufrufen/s in der Wiederholung stimmten alle simulierten Ballpositionen innerhalb von 0,001 mm überein. Beide Hände mit Treffer und Fehlwurf geprüft. |
| `python3 tools/shot_grade_test.py --gpu` | Treffer und Fehlwurf bei guter Wahl, nur Fehlwürfe bei falscher Wahl. Ohne Zeitbonus 100 bzw. 0 Punkte. Serie, Lernziele, Quiz und gespeicherter Homework-Bestwert bleiben erhalten. Auswertung in fünf Fenstergrößen von 320 × 568 bis 844 × 390 geprüft. |
| `node tools/shot_outcome_test.cjs` | 400 Würfe mit gezählten Treffer- und Abschlussaufrufen sowie Sonderfälle am Ring. |
| `python3 tools/homework_test.py --gpu package/build/three.min.js` | 132 Einstellungen und Homework-Ablauf mit lokaler Firestore-Attrappe geprüft. |
| `python3 tools/audit_3d.py --gpu --three package --out shots/121/audit` | Alle 799 Einzelvarianten mit Startwert 116 bis zur Auswertung. Gegenüber dem lokalen Durchlauf zu PR #126 blieben Aufstellung, Stopp, Antwort und Fangzahl je Variante gleich. Kein relevantes Spielerzentrum außerhalb des Bildes. 772 Fänge, maximaler Handabstand 12,2 cm bei 12,2 cm Ballradius. |

Bei 578 Varianten änderte sich die Dauer nach dem Stopp. Die Auswertung wartet auf den jeweiligen Abschluss. Die Zahl der Fälle mit einem Fußmarker über 30 cm sank von 557 auf 503. Das allein erlaubt keine Aussage über sichtbares Rutschen. Der Katalog prüft die Einzelvarianten, die Folgeentscheidungen prüft [der Abwehrtest](../defense-120/README.md).

## Bildzeiten

Sichtbares Chromium-Fenster, ANGLE Metal auf Apple M3, 390 × 844 CSS-Pixel, Pixeldichte 2, U12, `top/sag`. Drei Läufe je Stand in wechselnder Reihenfolge. Die Tabelle zeigt den Median der drei jeweiligen Laufwerte in Millisekunden. Die mediane Bildzeit lag in jedem Lauf bei 16,7 ms. Das sind Browserintervalle für diese Szene. Ein physisches Smartphone wurde nicht gemessen.

| Abschnitt | Mittel vorher | Mittel nachher | P95 vorher | P95 nachher |
|---|---:|---:|---:|---:|
| Anlauf | 16,74 | 16,81 | 17,00 | 16,80 |
| Wurfkamera | 16,67 | 16,67 | 16,80 | 16,80 |

## Vergleich wiederholen

Die Leistungsmessung separat ausführen. Die Videos zeigen feste Simulationsschritte mit 20 Bildern pro Sekunde. Für die ersten Bewegungen nach der Wahl werden zwei Schritte à 1/60 s pro Bild gezeigt, danach vier.

```sh
python3 tools/player_perf.py --gpu --three package --base fe3630c --runs 3
mkdir -p shots/121/base
git archive fe3630c | tar xf - -C shots/121/base
python3 tools/finish_video.py --gpu
```
