# 3D-Spieltest · Issue #116

**Empfehlung für die erste Änderung**
Bei „Mitspieler in Not“ zuerst die Kamera korrigieren (#118). Kinder sollen sehen, ob der Aufbauspieler unter Druck steht und ob der Center bereits hilft. Auf dem schmalen Bildschirm fehlt ein Teil dieser Information. Direkt danach den Jubel beim Ballgewinn korrigieren (#117).

## 1 · Der Aufbauspieler verschwindet am Bildrand

| Hochformat · 390 × 844 | Querformat · 844 × 390 |
| --- | --- |
| ![Der Aufbauspieler ist am linken Rand abgeschnitten](whelp-come-390.png) | ![Im Querformat sind Ballführer und Verteidiger zu sehen](whelp-come-844.png) |

**Hohe Priorität, reproduziert.** Bei `whelp/come` im 4 gegen 4 auf Stufe 1 liegt die Ballmitte am Entscheidungsstopp bei x = −13 Pixeln. In derselben Szene im Querformat liegt sie bei x = 269. Der Entscheidungsgrund ist der Druck auf den Ballführer. Der Center bleibt bei `come` am Brett. Bei `busy` geht er selbst zum Ball, weshalb das Kind außen Platz lassen sollte.

Die Kontrollmessung umfasst die Startwerte 1, 17, 116 und 4173, beide Teamgrößen und beide Varianten mit 60 Simulationsschritten pro Sekunde. Die Ballmitte lag horizontal in **11 von 16 Hochformatfällen** außerhalb des Bildes, davon 5 bei `come` und 6 bei `busy`. Im Querformat waren es **0 von 16**. Das ist eine gezielte Stichprobe dieses Spielzugs.

**Prüfziel für #118**
Ball, Ballführer, bedrängender Verteidiger, Center und eigene Figur müssen gleichzeitig erkennbar sein. Die Funktion `frameScenario` in `js/playlist.js` filtert auch wichtige Figuren hinter dem Bezugspunkt aus. Bei `buildWHelp` in `js/plays.js` den Bildausschnitt und die tatsächlich verwendeten Punkte aus `fitPts` prüfen. Die Kamera sollte möglichst wenig Hallendecke zeigen und auf beiden Seiten Platz für den Ball lassen.

## 2 · Ein Passziel liegt auf der eigenen Figur

![Die 3 erscheint auf dem Rücken der eigenen Figur](p3on1-lay-390.png)

**Hohe Priorität, visuell bestätigt.** Bei `p3on1/lay` liegt die Projektion des linken Läufers weit außerhalb des Bildes. Seine anklickbare 3 erscheint über dem eigenen Rücken. Bei `ptrail/lay` schwebt die 5 links unten ohne sichtbaren Mitspieler. Die Passziele können so der falschen Figur zugeordnet werden. In `rimrun/run` liegt der Ball weit außerhalb des Hochformats. Hier ist zusätzlich zu klären, ob der zurückliegende Passgeber für die Laufentscheidung sichtbar sein muss.

**Prüfziel für #118**
Bei einem Passziel außerhalb des Bildes entweder den Ausschnitt anpassen oder die Richtung am Rand eindeutig anzeigen. Keine Passmarke darf wie die Nummer eines anderen Spielers wirken. Die Platzierung in `layBubbles` und die Kameraführung zusammen prüfen.

## 3 · Nach dem Steal jubelt der dribbelnde Spieler

![Beide Hände sind oben, der Ball springt weiter](steal-345.png)

**Mittlere Priorität, reproduziert.** Bei `dpass/post` ist im Beispiel Position B richtig. Im Anschluss fängt die eigene Figur den Pass ab und läuft weiter. Ab Schritt 303 der 60-Hz-Kontrolle gehört ihr der Ball. Bei Schritt 345 läuft der Jubelclip, beide Hände sind oben. Die Ballmitte ist rund 1,16 m von der nächsten Handfläche entfernt. Der Abstand allein wäre beim Dribbeln kein Fehler. Entscheidend ist die gleichzeitige Jubelbewegung im Bild.

In `js/defense.js` löst `good()` über `defCheer()` bei allen Verteidigern Jubel aus. Im selben Ablauf setzt `defRun('steal')` den Ballgewinner in Bewegung. Für #117 sollte die ballführende Figur erst nach dem gesicherten Abschluss der Aktion jubeln. Die Mitspieler dürfen sofort reagieren. Auch `dtwo/early` und `dinb/cut` auf laufende Figuren mit Ganzkörperjubel prüfen.

## Messumfang und Grenzen

Die gespeicherte Messreihe umfasst **46 Spielzüge und 799 Kombinationen** aus Spielzug, Variante, Teamgröße und Stufe. Sie enthält 117.945 Simulationsschritte à 50 ms Eingabezeit bis zur jeweiligen Auswertung. Das Spiel nutzt intern Zeitlupe. Gemessen wurde mit den regulären GLB-Figuren, im Hochformat in der Vereinshalle, mit Startwert 116 und jeweils der vorgesehenen richtigen Antwort. Zweite Entscheidungen waren ausgeschaltet. Die Mischung aus Anlauf, Stopp und Ausgang wurde für sechs Beispiele auch als Bildfolge in Vereinshalle oder Arena dokumentiert.

| Messung | Ergebnis | Interpretation |
| --- | --- | --- |
| Relevante Figuren am Entscheidungsstopp | 36 von 799 Fällen mit mindestens einem Punkt außerhalb des Sichtvolumens | Je sechs Fälle für `rimrun/run`, `rimrun/back`, `whelp/come`, `whelp/busy`, `p3on1/lay` und `ptrail/lay`. Gemessen wurde der Punkt 1,10 m über dem Spielerzentrum. Verdeckungen und Schaltflächen erfordern eine eigene Sichtprüfung. |
| Abstand der Spielerzentren | Minimum 0,56 m | Keine Unterschreitung der Prüfschwelle 0,45 m in den abgetasteten Schritten. Arme und Beine können sich trotzdem überschneiden. |
| Übergabe an den Empfänger | 772 erkannte Fangereignisse, höchstens 12,2 cm Abstand von der nächsten Handfläche zur Ballmitte | Entspricht dem Ballradius. Dies prüft den Übernahmezeitpunkt. Die gesamte Fangbewegung ist damit nicht bewertet. |
| Fußbewegung | 549 Fälle über 30 cm Verschiebung eines Kontaktmarkers | Nur ein Suchfilter. Die Markierung kann bei Drehungen und überblendeten Clips aktiv bleiben. Kein Nachweis für 549 sichtbare Rutschfehler. |

**Kontrolllauf.** Der vollständige Durchlauf lag im Arbeitsbereich vor. Der Variantenkatalog wurde mit dem aktuellen Code auf Stand `bfe3b53` abgeglichen. Für 19 Fälle wurden die Szenen erneut berechnet. Die Einzelheiten stehen in `verification.json`. Abweichungen bei Fußmarkern und Rundungsdifferenzen bei Handabständen sind separat erfasst. Für einen Vorher-Nachher-Vergleich identische Reihenfolge und Schrittweite beibehalten.

**Leistung.** Headless Chromium 156 unter Linux, 390 × 844, Pixeldichte 1, reduzierte Effekte, keine dynamischen Schatten. Die Cloud nutzt SwiftShader auf der CPU. Nach sechs Aufwärmframes lagen die 45 Intervalle bei 674 ms im Median, 1.601 ms am 95. Perzentil und 1.791 ms im Maximum. 15 Intervalle überschritten eine Sekunde. Die Datei `timing.json` enthält Browserintervalle, einschließlich möglicher konkurrierender Last. Die Messung ersetzt keinen Leistungstest auf dem Referenzgerät. Diesen nach Projektvorgabe mit `python3 tools/player_perf.py --gpu --three package` im echten Browserfenster durchführen. Die Aufnahme des Videos läuft mit festen Zeitschritten und ist kein FPS-Test.

## Wiederholung

Voraussetzungen sind Python mit Playwright, Chromium, das entpackte npm-Paket three@0.149.0 mit `build` und `examples/jsm` sowie FFmpeg mit libx264 für das optionale Video. Im Projektverzeichnis unter Bash mit eigenem Ausgabeordner ausführen.

```bash
out="$(mktemp -d)"
args=(--three package --chrome /usr/bin/chromium --out "$out")
python3 tools/audit_3d.py "${args[@]}"
python3 tools/audit_verify.py "${args[@]}"
python3 tools/audit_refs.py "${args[@]}"
python3 tools/audit_refs.py "${args[@]}" --details
python3 tools/audit_refs.py "${args[@]}" --probe
python3 tools/audit_refs.py "${args[@]}" --timing 45
python3 tools/audit_verify.py "${args[@]}" --video
python3 tools/audit_summary.py "$out"
```

`Galerie.html` enthält die Bilder und, falls erzeugt, den Zeitlupenclip. `index.csv` eignet sich zum Filtern. `cases.jsonl` enthält Aufstellung und Kameraposition für jede Variante. Die Ausgaben für eine spätere Gegenprobe getrennt aufbewahren.

## Referenzdaten

[Variantenindex](index.csv) · [Messwerte](summary.json) · [Kamerastichprobe](camera-check.json) · [Ballkontakt](steal.json) · [Zeitlupe des Ballgewinns](Ballgewinn.mp4)
