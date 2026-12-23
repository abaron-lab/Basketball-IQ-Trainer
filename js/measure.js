// Messanzeige für echte Geräte, nur mit ?messen in der Adresse: Bilder pro Sekunde und Ruckler, getrennt nach Spiel und Wurfkamera.
// „Takt ohne Grafik“ (COVER in js/main.js) zeigt, ob das System selbst auf 30 Bilder begrenzt.
// Teil des Spiels: Alle Dateien in js/ sind normale Skripte (kein Build), Reihenfolge wie in index.html. Schickt nichts weg.
if(/[?&]messen\b/.test(location.search)){
  const btn=document.createElement('button'),box=document.createElement('div');box.id='messen';
  box.style.cssText='position:fixed;left:8px;top:104px;z-index:9999;padding:8px 10px;border-radius:8px;background:rgba(10,16,36,.86);color:#fff;font:600 10px/1.4 Nunito,sans-serif;white-space:pre-line;max-width:calc(100vw - 16px);box-sizing:border-box;pointer-events:none';
  document.body.appendChild(box);
  const sum={Spiel:null,Wurfkamera:null};let last=0,shown=0,seen=0;
  const tick=now=>{
    // Nur wirklich gezeichnete Bilder zählen (fester Takt lässt jedes zweite aus)
    const d=now-last,active=/approach|outcome/.test(G.phase)&&!document.hidden,fresh=COVER.f!==seen;if(fresh){last=now;seen=COVER.f;}
    if(active&&fresh&&d<500){const k=document.body.classList.contains('cinema')?'Wurfkamera':'Spiel',s=sum[k]??={n:0,ms:0,late:0,max:0};
      s.n++;s.ms+=d;if(d>(LOCK.on?42:25))s.late++;s.max=Math.max(s.max,d);s.cpu=(s.cpu??COVER.cpu)*.95+COVER.cpu*.05;}
    if(now-shown>500){shown=now;btn.style.visibility=document.getElementById('menu').classList.contains('hidden')?'hidden':'';const q=window.__perf();
      box.textContent=Object.entries(sum).map(([k,s])=>s?`${k}: ${Math.round(1000*s.n/s.ms)} Bilder/s, ${(100*s.late/s.n).toFixed(1)} % Ruckler, längstes ${Math.round(s.max)} ms, Rechnen ${s.cpu.toFixed(1)} ms`:`${k}: noch nichts gemessen`).join('\n')
        +`\nTakt ohne Grafik: ${COVER.beat?Math.round(1/COVER.beat)+' Bilder/s'+(COVER.capped?' (iOS/Android bremst, z. B. Stromsparmodus oder Wärme)':''):'noch nichts gemessen'}`
        +(q.tried.length?`\nProbiert: ${q.tried.join(', ')}`:'')
        +`\n${venue==='club'?'Vereinshalle':'Arena'} · Auflösung ${q.pr.toFixed(2)} · Effekte ${q.fx?'an':'aus'} · Schatten ${q.shadow?'an':'aus'}`;}
    requestAnimationFrame(tick);};
  requestAnimationFrame(tick);
  // Selbsttest: schaltet nacheinander einzelne Bildteile ab und misst je 2,5 s. So ist auf dem Gerät zu sehen, was bremst.
  btn.textContent='Leistungstest starten (40 s)';
  btn.style.cssText='position:fixed;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:9999;min-height:44px;padding:0 14px;border:0;border-radius:10px;background:#ffc928;color:#101c42;font:800 14px Nunito,sans-serif';
  document.body.appendChild(btn);
  const css=document.createElement('style');css.textContent='.mtest .overlay{display:none!important}';document.head.appendChild(css);
  const beat=ms=>new Promise(ok=>{let t0=0,last=0,n=0,late=0,cpu=0;const f=now=>{
    if(!t0)t0=now;const d=now-last;last=now;
    if(now-t0>500){n++;if(d>25)late++;cpu+=COVER.cpu;}
    if(now-t0<ms+500)requestAnimationFrame(f);else ok([Math.round(1000*n/ms),Math.round(100*late/n),cpu/n]);};requestAnimationFrame(f);});
  const res=v=>{const o=PR_CAP;PR_CAP=v;computeFit();return()=>{PR_CAP=o;computeFit();};};
const smp=n=>{const t=FX.rt,o=t?.samples;if(t){t.dispose();t.samples=n;}return()=>{if(t){t.dispose();t.samples=o;}};};
  const TESTS=[
    ['Leer (nur Takt)',()=>{COVER.skip=true;return()=>{COVER.skip=false;};}],
    ['Alles an',()=>()=>{}],
    ['Auflösung 1',()=>res(1)],
    ['Schatten steht',()=>{const o=SHADOW.every;SHADOW.every=1e9;SHADOW.n=1;return()=>{SHADOW.every=o;SHADOW.n=0;};}],
    ['Ohne Glättung',()=>{const o=FX.on;FX.on=false;return()=>{FX.on=o;};}],
    ['Ohne Zuschauer',()=>{const g=typeof FANS!=='undefined'&&FANS.group,o=g&&g.visible;if(g)g.visible=false;return()=>{if(g)g.visible=o;};}],
    ['Nebenfiguren halb',()=>{const o=HALF.on;HALF.on=true;return()=>{HALF.on=o;};}],
    ['Ohne Figuren',()=>{CULL.hide=true;return()=>{CULL.hide=false;};}],
    ['Alle Notstufen',()=>{const u=res(1.5),o=[SHADOW.every,HALF.on];SHADOW.every=2;HALF.on=true;return()=>{u();SHADOW.every=o[0];HALF.on=o[1];};}],
    ['Glättung 2-fach',()=>smp(2)],
    ['Glättung nur FXAA',()=>smp(0)],
    ['Tiefe behalten',()=>{FX.keep=true;return()=>{FX.keep=false;};}],
    ['Alles an, noch mal',()=>()=>{}]];
  btn.onclick=async()=>{
    btn.style.display='none';document.body.classList.add('mtest');box.style.display='none';
    const out=document.createElement('div');out.style.cssText='position:fixed;left:8px;right:8px;top:22%;z-index:9999;padding:14px;border-radius:10px;background:#101c42;color:#fff;font:700 14px/1.55 Nunito,sans-serif;white-space:pre-line';
    out.onclick=()=>out.remove();document.body.appendChild(out);const rows=[],lock=LOCK.on;LOCK.on=false;
    for(const [name,run] of TESTS){out.textContent=rows.join('\n')+`\n${name} …`;const undo=run();const [f,l,c]=await beat(2500);undo();rows.push(`${name}: ${f} Bilder/s, ${l} % Ruckler, ${c.toFixed(1)} ms`);}
    out.textContent=`Leistungstest · ${venue==='club'?'Vereinshalle':'Arena'} · Auflösung ${renderer.getPixelRatio().toFixed(2)}\n\n${rows.join('\n')}\n\nBitte Bildschirmfoto machen. Antippen schließt.`;
    LOCK.on=lock;document.body.classList.remove('mtest');btn.style.display='';btn.textContent='Test wiederholen';btn.addEventListener('click',()=>out.remove(),{once:true});box.style.display='';
  };
}
