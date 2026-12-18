"""Ballbesitz, Uhr und Replay in Angriff und Abwehr."""
import functools
import threading
from pathlib import Path
from types import SimpleNamespace
from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

out = ROOT / 'shots/123'
out.mkdir(parents=True,exist_ok=True)
args = SimpleNamespace(width=390, height=844, three=Path('package'))
with Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT)) as srv, sync_playwright() as pw:
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(**launch_kw())
    page = setup(browser, srv.server_port, args)
    page.evaluate("""()=>{
      $('welcome').classList.add('hidden');
      window.check=(ok,msg)=>{if(!ok)throw Error(msg)};
      window.until=phase=>{
        for(let i=0;i<800&&G.phase!==phase;i++)update(.04);
        check(G.phase===phase,phase+' statt '+G.phase+' '+G.sc.kind);
      };
      window.runMatch=(mode,def,seed,format='training',level=2)=>{
        G.level=level;G.mode=mode;$('startDefense').checked=def;
        startMatch(format);
        const m=G.match;
        m.seed=seed;m.count=0;beginPossession();
        if(!def)check(G.sc.play===['top','wing','swing'][seed%3],'Auftakt');
        const choices=[];
        for(let i=0;i<3;i++){
          until('decide');
          check(def||ball.owner===(i===1?role(G.sc.give.to):Hd),'Ball '+i);
          const before=players.map(p=>[p.x,p.z]);
          choices.push(G.sc.ans);
          resolve(G.sc.ans);resolve('drive');
          check(m.total===i+1,'doppelt');
          if(i<2){
            check(G.phase==='approach','Folge fehlt');
            check(players.every((p,j)=>p.x===before[j][0]&&p.z===before[j][1]),'Sprung');
          }
        }
        until('feedback');
        check(m.steps.length===3&&m.right===3,'Wertung');
        const result=[...choices,m.result,m.us,m.them,m.seconds];
        for(let i=0;i<3;i++){
          reviewDecision(i);playGuide();until('decide');
          check(G.sc.ans===choices[i],'Replay '+i+' '+G.sc.ans+' '+choices[i]);
          if(i<2&&[1,2,12].includes(seed)){
            const next=$('orbitControls').lastElementChild;
            next.click();next.click();until('feedbackDemo');
            check(guide.continuation===m.steps[i+1],'Anschluss');
            for(const p of players){
              const original=m.steps[i+1].snap.find(s=>s.role===p.role);
              check(Math.hypot(p.x-original.x,p.z-original.z)<.001,'Position '+p.role);
            }
            playGuide(true);until('decide');
            check(G.sc.ans===choices[i],'Erneuter Versuch');
            resolve(G.sc.ans);until('feedbackDemo');
          }
          exitGuide();
          check(m.total===3&&m.us===result[4]&&m.them===result[5],'Replay zählt');
        }
        return result;
      };
    }""")
    for mode in [4,5]:
        for defense in [False,True]:
            print(mode,defense,page.evaluate('([m,d])=>[1,2,6,12].map(s=>runMatch(m,d,s))',[mode,defense]),flush=True)
    print(page.evaluate('''()=>{
      for(const level of [1,3])for(const def of [true,false]){
        for(const seed of [1,2,6])runMatch(4,def,seed,'training',level);
        if(!def)for(const seed of [1,2])runMatch(5,def,seed,'training',level);
        runMatch(5,def,12,'training',level);
      }
      const results=[];
      for(let seed=3;seed<15;seed++){
        const a=runMatch(5,false,seed,'match');
        results.push(a);
        if(results.some(r=>r[1]==='shot'))break;
      }
      // Fehlwurf bei falscher Wahl löst Rebound und Ballbesitzwechsel richtig aus.
      G.level=2;G.mode=5;$('startDefense').checked=false;
      startMatch('match');G.match.seed=1;G.match.count=0;beginPossession();
      until('decide');resolve('shot');until('feedback');
      check(G.match.result.endsWith('rebound'),'Kein Rebound: '+G.match.result);
      const def=G.match.result==='Defensivrebound';
      nextPossession();check(G.match.def===def,'Rebound');
      check(results.some(r=>r[1]==='shot'),'Kein Freilaufen');
      return results.map(r=>r.slice(0,4));
    }'''),flush=True)
    print(page.evaluate("""()=>{
      toMenu();
      const saved=[G.pos,G.noLimit,G.win],results=JSON.stringify(G.results);
      $('startDefense').checked=false;
      startMatch('clutch');
      check(G.match.seconds===12&&matchScore()==='0 : 2','Clutch');
      const seed=G.sc.seed;
      pauseMatch();update(.05);check(G.t===0,'Pause im Anlauf');
      $('matchResume').click();until('decide');
      pauseMatch();G.match.pauseAt-=5000;G.dStart-=5000;
      resolve(G.sc.ans);check(G.match.total===0,'Aktion in Pause');
      $('matchResume').click();update(.02);check(G.phase==='decide','Uhr in Pause');
      G.dStart-=13000;resolve(G.sc.ans);
      check(G.match.done&&G.match.total===1&&G.choice===null,'verspäteter Klick');
      nextPossession();check(G.sc.seed===seed&&G.match.seconds===12,'Wiederholung');
      until('decide');resolve('pass:RW');pauseMatch();const t=G.t;
      update(.05);check(t===G.t,'Pause beim Pass');
      $('matchRestart').click();check(!G.match.total&&G.t===0&&!G.timers.length,'Neustart');
      G.match.seconds=.01;update(.05);
      check($('matchEnd').open&&G.match.total===0,'Spielende ohne Wahl');
      $('matchAgain').click();
      until('decide');resolve(G.sc.ans);G.match.seconds=.01;update(.05);
      check(G.match.done&&G.match.total===1&&G.phase==='feedback','Zeit im Anlauf');
      startMatch('challenge');until('decide');G.dStart-=20000;update(.04);until('feedback');
      check(G.choice===null&&G.match.done&&G.match.total===1,'Challenge');
      startMatch('clutch');
      for(let i=0;i<3;i++){until('decide');resolve(G.sc.ans);}
      for(let i=0;i<100&&!ball.fl?.shot;i++)update(.02);
      check(ball.fl?.shot,'Kein Wurf');
      G.match.seconds=.01;update(.02);until('feedback');
      check(G.match.done&&G.match.us===2&&G.match.them===2,'Abwurf vor Ablauf');
      matchBasket();check(G.match.us===2,'Korb zweimal gezählt');
      const actions=runMatch(5,false,12,'match');
      nextPossession();
      check(G.match.def&&G.match.us===2&&G.match.seconds===actions[6],'Wechsel');
      until('decide');resolve('spot:'+G.sc.spots.find(s=>'spot:'+s.id!==G.sc.ans).id);until('feedback');
      check(G.match.them>0&&!G.match.nextDef,'Gegenkorb');
      nextPossession();until('decide');
      resolve('drive');until('feedback');
      check(G.match.nextDef&&G.match.result==='Ballverlust','Ballverlust');
      toMenu();
      check(JSON.stringify(saved)===JSON.stringify([G.pos,G.noLimit,G.win])&&results===JSON.stringify(G.results),'Kurztraining verändert');
      return 'Uhr, Neustart, Wechsel, Gegenkorb und Ballverlust OK';
    }"""),flush=True)
    for w,h in [(320,568),(390,844),(568,320),(844,390)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.click('#matchOpen',timeout=3000)
        page.click('[data-format="training"]',timeout=3000)
        page.evaluate("until('decide');draw(.04)")
        page.screenshot(path=f'shots/123/{w}.png',animations='disabled')
        page.click('#matchPause',timeout=3000)
        page.click('#matchResume',timeout=3000)
        page.evaluate("resolve(G.sc.ans);until('decide');resolve(G.sc.ans);until('decide');resolve(G.sc.ans);until('feedback')")
        page.screenshot(path=f'shots/123/review{w}.png',animations='disabled')
        page.evaluate('''()=>{
          for(const el of [...$('matchSteps').children,$('nextBtn'),$('mini')]){
            const r=el.getBoundingClientRect();
            check(r.width>0&&r.top>=0&&r.bottom<=innerHeight&&r.right<=innerWidth,'Layout '+el.id+' '+innerWidth);
          }
        }''')
        page.click('#matchSteps button:first-child',timeout=3000)
        page.click('#fbMenu',timeout=3000)
    browser.close()
