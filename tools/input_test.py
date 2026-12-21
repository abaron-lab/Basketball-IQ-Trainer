"""Overlapping targets, skipped timer frames and small quiz maps."""
import functools
import threading
from pathlib import Path
from types import SimpleNamespace

from playwright.sync_api import sync_playwright
from audit_3d import ROOT, Quiet, Server, launch_kw, setup


args = SimpleNamespace(width=390, height=844, three=Path('package'))
with Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT)) as srv, sync_playwright() as pw:
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(**launch_kw())
    page = setup(browser, srv.server_port, args)
    page.evaluate("""()=>{
      window.check=(ok,msg)=>{if(!ok)throw Error(msg)};
      window.stopAt=(play='dkick',variant='lay',mode=4)=>{
        auditStart({mode,level:3,seed:116,play,variant});
        __ffUntil(()=>G.phase==='decide');
        check(G.phase==='decide','Stopp');
      };
      for(const play of ['wing','wcatch'])for(const pointerType of ['touch','mouse']){
        for(const target of ['body','rim','button']){
          stopAt(play,'helpC',5);
          G.noLimit=true;
          const p=role('C'),v=(target==='body'?V(p.x,1.05,p.z):V(0,rimHeight(),0)).project(cam);
          const r=cv.getBoundingClientRect(),clientX=r.left+(1+v.x)*r.width/2,clientY=r.top+(1-v.y)*r.height/2;
          const tap=()=>cv.dispatchEvent(new PointerEvent('pointerdown',{pointerType,clientX,clientY}));
          // Korb antippen = Zum Korb, Wurf-Taste unten in der Mitte = Werfen
          if(target==='button')document.getElementById('shootBtn').click();
          else tap();
          check(G.phase==='outcome',target);
          tap();
          const pass=target==='body',want={body:'pass:C',rim:'drive',button:'shot'}[target];
          check(G.results.length===1&&G.choice===want&&G.score===(pass?100:0),
            [play,pointerType,target,G.choice]);
        }
      }
    }""")
    page.evaluate("""()=>{
      let now=10000;
      performance.now=()=>now;
      const hide=hidden=>{
        Object.defineProperty(document,'hidden',{value:hidden,configurable:true});
        document.dispatchEvent(new Event('visibilitychange'));
      };
      try{
        for(const delta of [-1,0,105]){
          stopAt();
          now+=1000*G.win-80;update(.02);
          now+=80+delta;
          resolve('drive');resolve('drive');
          const r=G.results[0];
          check(G.results.length===1&&(delta<0?r.ok&&G.score===100:
            !r.ok&&r.choice===null&&r.rt===null&&G.score===0),'Frist '+delta);
        }
        stopAt();now+=300;hide(true);now+=8000;update(.02);hide(false);now+=200;
        resolve('drive');
        check(G.results[0].ok&&G.results[0].rt===.5&&G.score===136,'Hintergrund');
        stopAt();G.noLimit=true;now+=8000;resolve('drive');
        check(G.results[0].ok&&G.score===100,'Lernmodus');
        stopAt();G.replay=true;now+=8000;update(.02);
        check(G.choice==='drive'&&!G.results.length,'Wiederholung');
      }finally{delete performance.now;delete document.hidden;}
    }""")
    for w,h in [(320,568),(667,375)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate("""()=>{
          const question=(play,variant,choice)=>{
            stopAt(play,variant,5);resolve(choice);__ffUntil(()=>G.phase==='feedback');
            check(G.quiz&&$('fbQs').textContent.includes('Kreis'),'Handlungshinweis');
            $('feedback').querySelector('.card').getAnimations().forEach(a=>a.finish());
            return miniMarkers(true);
          };
          const tap=({x,y},offset=0)=>{
            const m=$('mini'),r=m.getBoundingClientRect(),k=Math.min(r.width/m.width,r.height/m.height);
            m.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',
              clientX:r.left+(r.width-m.width*k)/2+x*k,clientY:r.top+(r.height-m.height*k)/2+y*k+offset}));
          };
          const markers=question('top','helpL','drive'),target=markers.find(t=>t.p.role===G.quiz.r);
          for(const a of markers)for(const b of markers)if(a!==b)
            check(Math.hypot(a.x-b.x,a.y-b.y)>46,'Überdeckte Spielerkreise');
          tap({x:1,y:1});
          check(G.quiz,'Leere Ecke');
          tap(target,-23);
          check(!G.quiz&&$('fbQ').classList.contains('ok'),'Tipp neben dem Kreis');
          for(const role of ['H','dH']){
            tap(question('wcut','deny',null).find(t=>t.p.role===role));
            check(!G.quiz&&$('fbQ').classList.contains(role==='H'?'no':'ok'),'Nachbarkreis '+role);
          }
        }""")
    browser.close()
    print('Zielwahl, Entscheidungszeit und Kartenfrage OK')
