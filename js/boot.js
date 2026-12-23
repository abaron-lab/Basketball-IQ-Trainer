// Ladebildschirm: Das Menü kommt erst, wenn Figuren, Korb, Halle und Bildeffekte da sind und die Grafik flüssig läuft.
// Früher verschwand er gleich nach den Skripten; Modelle und Shader blockierten danach das schon sichtbare Menü.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html.

// Teile mit Gewicht (ungefähr Größe in kB). bootPart meldet den Fortschritt, bootDone das Ende, auch nach einem Fehler:
// Fehlt etwas, geht es mit dem Ersatz weiter. BOOT_MAX (ms ab Ende der Skripte): Danach kommt das Menü auf jeden Fall, der Rest lädt im Hintergrund.
const BOOT_KB={player:NEU?1450:1680,hoop:300,hall:1060,fx:200},BOOT_MAX=15000;
const BOOT={open:false,part:{},parts:['player','hoop','fx'],shown:0,warm:0,calm:0,last:0,start:0};
function bootBar(text){
  let sum=0,got=0;for(const k of BOOT.parts){sum+=BOOT_KB[k];got+=BOOT_KB[k]*(BOOT.part[k]||0);}
  // 15 % sind die Skripte, die letzten 10 % das Vorbereiten der Grafik
  BOOT.shown=Math.max(BOOT.shown,BOOT.warm?.95:.15+.75*got/sum);
  $('loadFill').style.transform=`scaleX(${BOOT.shown})`;
  $('loadBar').setAttribute('aria-valuenow',Math.round(BOOT.shown*100));
  if(text)$('loadText').textContent=text;
}
function bootPart(name,loaded){if(BOOT.open||BOOT.part[name]===1)return;BOOT.part[name]=Math.min(.98,loaded/1000/BOOT_KB[name]);bootBar();}
function bootDone(name){if(BOOT.open)return;BOOT.part[name]=1;bootBar();}
// Läuft statt des Spiels in jedem Bild, bis das Menü offen ist (frame in js/main.js); true = jetzt öffnen.
function bootStep(now,render){
  if(now-BOOT.start>BOOT_MAX||G.phase!=='menu')return true;
  if(!BOOT.warm){
    if(BOOT.parts.some(k=>BOOT.part[k]!==1))return false;
    BOOT.warm=1;bootBar('Gleich geht’s los …');return false; // erst den Text zeigen, dann rechnen
  }
  // Einige Bilder hinter dem Ladebildschirm zeichnen, bis zwei nacheinander ohne Hänger kommen (höchstens 20)
  const smoothFrame=BOOT.warm>2&&now-BOOT.last<50;BOOT.calm=smoothFrame?BOOT.calm+1:0;
  BOOT.last=now;
  if(BOOT.calm>=2||BOOT.warm>20)return true;
  render(BOOT.warm++===1);return false;
}
