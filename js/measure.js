// Messanzeige für echte Geräte, nur mit ?messen in der Adresse: Bilder pro Sekunde und Ruckler, getrennt nach Spiel und Wurfkamera.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html. Schickt nichts weg.
if(/[?&]messen\b/.test(location.search)){
  const box=document.createElement('div');box.id='messen';
  box.style.cssText='position:fixed;left:8px;top:42%;z-index:9999;padding:8px 10px;border-radius:8px;background:rgba(10,16,36,.86);color:#fff;font:600 12px/1.45 Nunito,sans-serif;white-space:pre;pointer-events:none';
  document.body.appendChild(box);
  const sum={Spiel:null,Wurfkamera:null};let last=0,shown=0;
  const tick=now=>{
    const d=now-last,active=/approach|outcome/.test(G.phase)&&!document.hidden;last=now;
    if(active&&d<500){const k=document.body.classList.contains('cinema')?'Wurfkamera':'Spiel',s=sum[k]??={n:0,ms:0,late:0,max:0};
      s.n++;s.ms+=d;if(d>25)s.late++;s.max=Math.max(s.max,d);}
    if(now-shown>500){shown=now;const q=window.__perf();
      box.textContent=Object.entries(sum).map(([k,s])=>s?`${k}: ${Math.round(1000*s.n/s.ms)} Bilder/s, ${(100*s.late/s.n).toFixed(1)} % Ruckler, längstes ${Math.round(s.max)} ms`:`${k}: noch nichts gemessen`).join('\n')
        +`\n${venue==='club'?'Vereinshalle':'Arena'} · Auflösung ${q.pr.toFixed(2)} · Effekte ${q.fx?'an':'aus'} · Schatten ${q.shadow?'an':'aus'}`;}
    requestAnimationFrame(tick);};
  requestAnimationFrame(tick);
}
