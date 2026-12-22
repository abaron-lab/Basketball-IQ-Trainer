"""Guided replay at different frame rates, including a defensive follow-up."""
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
    for play, variant, chain in [('top','helpL',False),('dpass','post',False),('dpass','post',True),('top','helpL',True),('top','drive',True)]:
        print(play,variant,chain,flush=True)
        page.evaluate("""([play,variant,chain])=>{
          const check=(v,m)=>{if(!v)throw Error(m)};
          const until=phase=>{
            for(let i=0;i<1200&&G.phase!==phase;i++)update(i%2?.025:.031);
            check(G.phase===phase,G.phase+' statt '+phase);
          };
          auditStart({mode:5,level:2,seed:116,play,variant});
          G.task={id:'guide',best:75,r:5};
          G.sc.chainWanted=chain;
          if(chain){until('decide');resolve(G.sc.ans);check(G.sc.chainOf,'Keine Folge');}
          const frame=()=>JSON.stringify([players.map(p=>[p.x,p.z]),ball.owner?.role,ball.hold,ball.owner?.drib,G.t]);
          const frames=[];
          while(G.phase==='approach'){update(1/60);frames.push(frame());}
          const answer=G.sc.ans;
          resolve(!chain&&play==='top'?'drive':answer);
          until('feedback');
          const state=()=>JSON.stringify([G.score,G.streak,G.bestStreak,G.task.best,G.results,{...localStorage}]);
          const before=state();
          if(!chain&&play==='top')check(G.quiz,'Kartenfrage fehlt');
          $('replayBtn').click();
          const pause=()=>{
            $('guidePause').click();const t=G.t;update(.05);check(t===G.t,'Pause');$('guidePause').click();
          };
          pause();
          for(let i=0;i<600&&G.phase==='approach';i++){
            update(1/30);
            check(frame()===frames[guide.index-1],'Anlauf '+guide.index);
          }
          check(G.phase==='decide'&&!$('guidePath')&&!bubbles.length&&!defenseArrows.length,'Vorab-Hinweis');
          const [slider,reset,next]=$('orbitControls').children;
          next.click();
          if(answer.startsWith('pass:'))check($('guidePath').querySelectorAll('circle').length===2,'Pass');
          if(G.sc.def)check(defenseArrows.length||bubbles.length,'Abwehr');
          slider.value=30;slider.oninput();next.click();
          check(G.choice===answer,'Lösung');pause();until('feedbackDemo');
          $('guideRetry').click();until('decide');
          check(frame()===frames.at(-1)&&!G.replay,'Übungsstopp');
          const practice=chain&&answer==='drive'&&passers().length?'pass:'+passers()[0].role:answer;
          G.dStart-=10000;
          resolve(practice);
          check(G.choice===practice,'Übung ohne Zeitlimit');
          until('feedbackDemo');
          $('guideSkip').click();
          check(G.phase==='feedback'&&!G.quiz&&!$('feedback').querySelector('.card').classList.contains('quiz')&&state()===before,'Wertung');
          $('replayBtn').click();$('guideSkip').click();
          check(!guide&&G.phase==='feedback'&&state()===before,'Abbruch');
          G.task=null;
          G.bag=[[play,variant],['top','sag']];
          $('nextBtn').click();
          check(G.round===2&&G.phase==='approach'&&!guide&&!G.replay,'Weiter nach Zeitlupe');
        }""",[play,variant,chain])
    for w,h in [(390,844),(844,390),(320,568)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate('''()=>{
          auditStart({mode:5,level:2,seed:116,play:'top',variant:'helpL'});
          __ffUntil(()=>G.phase==='decide');resolve('drive');__ffUntil(()=>G.phase==='feedback');
        }''')
        page.locator('#replayBtn').click()
        page.evaluate("__ffUntil(()=>G.phase==='decide')")
        page.get_by_text('Auflösen',exact=True).click()
        page.evaluate('draw(0)')
        assert page.evaluate('''()=>bubbles.length+passRings.length===1&&[$('guideBar'),$('orbitControls'),...$('orbitControls').children].every(el=>{
          const r=el.getBoundingClientRect();
          return r.width>0&&r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1&&
            el.scrollWidth<=el.clientWidth&&(!el.matches('button')||r.height>=44);
        })'''), (w,h)
        page.get_by_text('Vormachen',exact=True).click()
        page.locator('#guidePause').click()
        page.locator('#guideSkip').click()
    browser.close()
