# Vereinshalle

Im [Hallenvergleich](../../index.html?halle=vergleich) läuft „Durchbruch & Kick-out“ im 4-gegen-4 mit Hilfe vom linken Flügel. Beim Entscheidungsstopp kannst du zwischen **Arena zeigen** und **Vereinshalle zeigen** umschalten. Ein Pass zu **Flügel links** führt zur Wurfkamera. Sie hält den fallenden Ball kurz vor dem Ring zum Vergleichen fest. Mit **Weiter** läuft der Wurf zu Ende.

Im Hauptmenü wählst du unter **Spielort** zwischen **Arena** und **Vereinshalle**. Die Auswahl wird auf dem Gerät gespeichert. [`?halle=neu`](../../index.html?halle=neu) öffnet das Spiel direkt mit der Vereinshalle.

## Vorher und Nachher

Links steht die Arena, rechts die Vereinshalle. Die Aufnahmen zeigen denselben Spielstand bei U12 mit Korbhöhe 2,60 m. Beim Umschalten bleiben Kameraposition, Bildausschnitt, Figuren, Boden, Ball und Netz deckungsgleich.

### Entscheidung · 390 × 844

![Entscheidungsstopp im Hochformat, Arena links und Vereinshalle rechts](390x844.png)

### Entscheidung · 1280 × 720

![Entscheidungsstopp im Querformat, Arena links und Vereinshalle rechts](1280x720.png)

### Wurfkamera · 720 × 720

![Der Ball fällt zum Ring, Arena links und Vereinshalle rechts](wurfkamera.png)

## Blender-Build

[vereinshalle.blend](../../vereinshalle.blend) enthält die editierbaren Bauteile in sieben Collections. Das Modell nutzt Meter und dieselbe Orientierung wie der Korbexport. Die Halle ist rundum geschlossen: An der Stirnseite flankieren zwei besetzte, dreistufige Tribünen die matte Fläche und die Wandpolster, darüber hängen die Banner „Teamgeist“ und „Fair Play“. Die Seitenwände tragen Prallschutz, Stützen, eine Tür und ein Oberlichtband; an der Mittellinie stehen auf jeder Seite zwei kurze Bankreihen. Hinter der anderen Grundlinie schließt eine zweite Stirnwand ab, und ein durchgehendes Dach mit Leimholzbindern liegt über dem ganzen Feld. Blender exportiert 54 Sitzpositionen als leere Objekte im GLB (30 an der Stirnseite, 24 an den Seiten). Im Browser werden sie mit denselben animierten Figuren wie die Arena-Ränge besetzt. Ist die Vereinshalle gewählt, blendet das Spiel die ganze Arena-Ausstattung aus (`arenaDecor`: Tribünen, Publikum, Schilder, LED-Banden, Videowand, Deckenlichter). Acht Materialien, Fasen und Materialwechsel zeichnen die festen Bauteile. Der Export bündelt sie in einem Mesh mit acht Materialgruppen.

Aus dem Repository-Stamm mit Blender 5.3:

```sh
blender -b -Y --factory-startup --python-exit-code 1 -P tools/blender_hall.py
```

Der Befehl erzeugt `vereinshalle.blend` und das [Browser-Asset `vereinshalle.glb`](../../vereinshalle.glb). Ein anderer Ausgabeordner lässt sich mit `-- --out /pfad/zur/ausgabe` angeben.

Zum lokalen Spielen:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

[Hallenvergleich auf localhost öffnen](http://127.0.0.1:8765/index.html?halle=vergleich)

Der Aufnahmetest verwendet Playwright mit Chromium und das vollständige Paket three.js 0.149.0. Er vergleicht die Weltpositionen und Kamera beim Wechsel und schreibt sechs Einzelbilder mit den angegebenen Maßen.

```sh
python3 tools/hall_test.py --gpu --three /pfad/zu/three/package
```
