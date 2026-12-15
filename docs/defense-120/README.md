# Reaktive Hilfe beim zweiten Durchbruch · #120

[Dieselbe Aufstellung mit zwei Reaktionszeiten](Hilfe.mp4)

Der Vergleich zeigt `top/drive` im 5 gegen 5 auf Mittel mit Startwert 12. Für den zweiten Anlauf ruft der Vergleich `makeFollow(G.sc,'kick',seed)` mit 55 links und 97 rechts auf. Links bleibt der Korbleger offen, rechts hilft der Verteidiger des rechten Flügels. Das Video läuft im Anlauf mit zwei Simulationsschritten à 1/60 s pro Bild bei 20 Bildern pro Sekunde.

Die Reaktionszeit ist für jeden zugeordneten Verteidiger reproduzierbar. Ballbesitz, Laufrichtung, Entfernung und verbleibende Zeit bestimmen die Hilfe. Die Wertung prüft die tatsächliche Lücke am Stopp. Bei knappem Abstand sind Pass und Durchbruch möglich. Die Schwellen sind Spielparameter und brauchen noch eine Einschätzung aus dem Training.

`python3 tools/reaction_test.py --gpu` prüft 48 Varianten mit je zwölf Startwerten pro Teamgröße und Stufe. Weitere Fälle prüfen unter anderem Ball und Spieler im Querformat, die Gleichwertung beider Lösungen, einen gedeckten Pass, den Rückweg zum Flügel, Backdoor und die Wiedergabe mit unterschiedlichen Bildraten.

Die zweite Entscheidung prüft auch den Passweg. Steht ein Verteidiger näher als 42 cm an der direkten Verbindung, ist der Pass für den schnellen Abschluss zu riskant. Bei dichter Deckung und geschlossenem Weg zum Korb zählt ein Sicherungspass zur am besten erreichbaren Station. Diese Variante endet ohne automatischen Wurf. Bei zwei guten Lösungen zeigt die geführte Wiederholung die gewählte Variante.

Auch bei „Pass und geh“ zählt die Position am Stopp. Die Dauer des Passes und der Rückweg des Helfers beeinflussen den Schritt zum Ball. Die freie Breite neben dem eigenen Verteidiger bestimmt, ob Schneiden oder Platzmachen passt. Der Test prüft beide Reaktionen an zwölf weiteren Startwerten sowie gezielt versetzte Verteidiger. Vorgegebene Einzelübungen behalten ihre Szenarien und Lernziele.
