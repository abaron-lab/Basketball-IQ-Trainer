# Wurfauswahl und Treffer · #121

Bei einem eigenen Sprungwurf im normalen Spielablauf steht die taktische Wertung vor dem Abwurf fest. Die Trefferchance hängt von der Entfernung zum Korb und vom Abstand des nächsten Verteidigers ab. Die Werte sind Spielparameter ohne statistische Kalibrierung. Ein separater Zufallsgenerator nutzt den Startwert der Szene. Die Auswertung erklärt auch einen Treffer trotz ungünstiger Wahl und einen Fehlwurf trotz guter Wahl.

Für denselben Wurf beim Üben oder Vormachen bleiben Abwurfpunkt, Trefferentscheidung und Brettwahl erhalten. War der ursprüngliche Wurf taktisch ungünstig, zeigt „Vormachen“ wie bisher die bessere Aktion. „Selbst spielen“ erlaubt es, den ursprünglichen Wurf zu wiederholen.

## Prüfung

- `python3 tools/shot_grade_test.py --gpu` prüft in `top/sag` und `top/helpL` je einen Treffer und Fehlwurf. Ohne Zeitbonus bleibt die gute Wahl 100 Punkte wert und die ungünstige Wahl 0 Punkte. Der Test vergleicht auch Serie, Lernziele, einen hinterlegten Homework-Bestwert und die Startparameter des Ballflugs bei unterschiedlichen Bildraten.
- `node tools/shot_outcome_test.cjs` prüft bei 400 Würfen die Anzahl der Treffer- und Abschlussaufrufe.

Die neue Trefferentscheidung betrifft bislang eigene Sprungwürfe im Standardablauf. Würfe nach Zuspielen an Mitspieler, spezielle Spielzuganimationen und Korbleger behalten ihre bisherigen Ergebnisse. Weitere Passvarianten, Rebounds und ein vollständiger Vergleich des Ballflugs nach Ring- und Brettberührung bleiben offen.
