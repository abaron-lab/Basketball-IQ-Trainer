"""Correct shots go in, incorrect shots miss. Replays preserve the original flight."""
import functools
import threading
from pathlib import Path
from types import SimpleNamespace
from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

args = SimpleNamespace(width=390, height=844, three=Path('package'))
with Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT)) as srv, sync_playwright() as pw:
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(**launch_kw())
    page = setup(browser, srv.server_port, args)
    for variant in ['sag','helpL']:
        print(variant,page.evaluate("""variant=>{
          const check=(v,m)=>{if(!v)throw Error(m)};
          const ok=variant==='sag',seeds=ok?40:3;
          const until=(phase,dt)=>{__ffUntil(()=>G.phase===phase,30,dt);check(G.phase===phase,phase);};
          const launch=dt=>{
            __ffUntil(()=>!!ball.fl?.shot,2,dt);
            const f=ball.fl;
            check(f?.shot,'Kein Wurf');
            check(f.make===ok,ok?'Richtiger Wurf geht daneben':'Falscher Wurf kann treffen');
            return JSON.stringify([f.a,f.b,f.d,f.h,f.make,f.bank]);
          };
          let first;
          for(let seed=1;seed<=seeds;seed++){
            auditStart({mode:5,level:2,seed,play:'top',variant});
            G.task={best:42};G.noLimit=true;
            until('decide',1/60);
            resolve('shot');
            const flight=launch(1/60);
            until('feedback',1/30);
            const made=G.sc.finishPlan.make;
            check(made===ok,'Wurfergebnis bei Seed '+seed);
            const r=G.results[0];
            check(G.results.length===1&&r.ok===ok&&G.score===(ok?100:0),'Punkte');
            const grade=()=>JSON.stringify([G.score,G.streak,G.task.best,r.lz,r.lz2,G.results.length]);
            first??=grade();check(first===grade(),'Wurfglück verändert Wertung');
            check(!!G.quiz!==ok,'Quiz');
            check($('fbTitle').textContent===(ok?'Gute Wahl und Treffer!':'Schau noch mal hin'),'Rückmeldung');
            $('replayBtn').click();until('decide',1/30);
            $('orbitControls').lastElementChild.click();
            $('orbitControls').lastElementChild.click();
            if(ok)check(flight===launch(1/20),'Flug im Replay');
            until('feedbackDemo',1/30);
            $('guideRetry').click();until('decide',1/30);resolve('shot');
            check(flight===launch(1/30),'Flug beim Üben');
            until('feedbackDemo',1/30);$('guideSkip').click();
            check(first===grade(),'Übung');
          }
          return {seeds,made:ok};
        }""",variant),flush=True)
    for w,h in [(390,664),(375,667),(844,390),(667,375),(320,568)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate('''()=>{
          for(const [variant,seed] of [['sag',12],['helpL',2],['drive',28]]){
            auditStart({mode:5,level:2,seed,play:'top',variant});
            G.noLimit=true;
            __ffUntil(()=>G.phase==='decide',10,1/30);
            resolve(variant==='drive'?'drive':'shot');__ffUntil(()=>G.phase==='feedback',20,1/30);
            if(G.quiz)quizReveal(true);
            document.querySelectorAll('#feedback *').forEach(e=>e.getAnimations().forEach(a=>a.finish()));
            const body=document.querySelector('#feedback .body');
            if(!!$('fbFinish').textContent!==(G.results[0].ok&&!G.sc.finishPlan.make)||body.scrollHeight>body.clientHeight+1)
              throw Error('Auswertung '+[innerWidth,variant,body.scrollHeight,body.clientHeight]);
            for(const id of ['mini','replayBtn','nextBtn']){
              const r=$(id).getBoundingClientRect();
              if(!r.width||r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1)
                throw Error('Sichtbarkeit '+[innerWidth,id]);
            }
          }
        }''')
    browser.close()
