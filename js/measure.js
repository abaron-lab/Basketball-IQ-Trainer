// Messanzeige für echte Geräte, nur mit ?messen in der Adresse: Bilder pro Sekunde und Ruckler, getrennt nach Spiel und Wurfkamera.
// „Takt ohne Grafik“ (COVER in js/main.js) zeigt, ob das System selbst auf 30 Bilder begrenzt.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html. Schickt nichts weg.
if(/[?&]messen\b/.test(location.search)){
  const box=document.createElement('div');box.id='messen';
  box.style.cssText='position:fixed;left:8px;top:104px;z-index:9999;padding:8px 10px;border-radius:8px;background:rgba(10,16,36,.86);color:#fff;font:600 10px/1.4 Nunito,sans-serif;white-space:pre-line;max-width:calc(100vw - 16px);box-sizing:border-box;pointer-events:none';
  document.body.appendChild(box);
  const sum={Spiel:null,Wurfkamera:null};let last=0,shown=0;
  const tick=now=>{
    const d=now-last,active=/approach|outcome/.test(G.phase)&&!document.hidden;last=now;
    if(active&&d<500){const k=document.body.classList.contains('cinema')?'Wurfkamera':'Spiel',s=sum[k]??={n:0,ms:0,late:0,max:0};
      s.n++;s.ms+=d;if(d>25)s.late++;s.max=Math.max(s.max,d);s.cpu=(s.cpu??COVER.cpu)*.95+COVER.cpu*.05;}
    if(now-shown>500){shown=now;const q=window.__perf();
      box.textContent=Object.entries(sum).map(([k,s])=>s?`${k}: ${Math.round(1000*s.n/s.ms)} Bilder/s, ${(100*s.late/s.n).toFixed(1)} % Ruckler, längstes ${Math.round(s.max)} ms, Rechnen ${s.cpu.toFixed(1)} ms`:`${k}: noch nichts gemessen`).join('\n')
        +`\nTakt ohne Grafik: ${COVER.beat?Math.round(1/COVER.beat)+' Bilder/s'+(COVER.capped?' (iOS/Android bremst, z. B. Stromsparmodus oder Wärme)':''):'noch nichts gemessen'}`
        +`\n${venue==='club'?'Vereinshalle':'Arena'} · Auflösung ${q.pr.toFixed(2)} · Effekte ${q.fx?'an':'aus'} · Schatten ${q.shadow?'an':'aus'}`;}
    requestAnimationFrame(tick);};
  requestAnimationFrame(tick);
}
