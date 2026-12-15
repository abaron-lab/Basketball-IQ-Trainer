"""Reaktionen, Qualitätsstufen, Stereo und getrennte Tonoptionen in Chromium."""
import functools
import threading
from pathlib import Path
from types import SimpleNamespace
from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

args = SimpleNamespace(width=844, height=390, three=Path('package'))
with Server(('127.0.0.1',0),functools.partial(Quiet,directory=ROOT)) as srv, sync_playwright() as pw:
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(**launch_kw())
    page = setup(browser,srv.server_port,args,lite=False)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if 'Shader Error' in m.text else None)
    print(page.evaluate("""async ()=>{
      const check=(v,m)=>{if(!v)throw Error(m)};
      const start=()=>{
        auditStart({mode:5,level:2,seed:2,play:'top',variant:'helpL'});
        G.noLimit=true;
        __ffUntil(()=>G.phase==='decide',10,1/60);
        check(!hallEvent,'alte Reaktion');
      };
      const face=p=>p.rig.lod.find(l=>l.mesh.material.name.startsWith('face')).mesh.material.name;
      let calls=[];
      const call=sfx.call;
      sfx.call=p=>calls.push([G.phase,p.role]);
      for(const win of ['off','def']){
        start();
        check(players.every(p=>face(p).endsWith(':0')),'neutral');
        resolve(win==='off'?'pass:LW':'pass:RW');
        __ffUntil(()=>!!hallEvent,10,1/60);
        check(hallEvent?.winner===win,'Reaktion '+win);
        check(players.every(p=>face(p).endsWith(p.team===win?':1':':-1')),'Mimik');
        check(win==='off'||ball.owner.team==='def'&&ball.owner.act.k==='catch','Fangclip');
      }
      check(JSON.stringify(calls)==='[["outcome","LW"]]','Zurufe '+JSON.stringify(calls));
      start();
      check(hallDetail===2&&gloss.value>0,'volle Qualität');
      reduceHall();check(hallDetail===1&&gloss.value>0,'mittlere Qualität');
      reduceHall();check(hallDetail===0&&gloss.value===0,'reduziert');
      const left=role('LW'),right=role('RW');
      const pan=[spat(left).pan,spat(right).pan];
      check(pan[0]<0&&pan[1]>0,'Panorama '+pan);
      sfx.call=call;
      const render=async (p,mute,voice,busy)=>{
        muted=mute;voiceOn=voice;VQ=busy;
        const a=new OfflineAudioContext(2,24000,48000);
        AC=a;MIX=null;mix();tape(false);call(p);
        const b=await a.startRendering();
        return [0,1].map(i=>b.getChannelData(i).reduce((s,x)=>s+x*x,0));
      };
      const l=await render(left,false,true,false),r=await render(right,false,true,false);
      check(l[0]>l[1]&&r[0]<r[1],'Stereo');
      for(const opts of [[true,true,false],[false,false,false],[false,true,true]]){
        check((await render(left,...opts)).every(v=>v===0),'Stumm/Ansage');
      }
      AC=null;MIX=null;VQ=null;voiceOn=false;muted=false;
      mb.click();
      check(muted&&MIX.field.gain.value===0&&MIX.vin.gain.value===1,'getrennte Busse');
      mb.click();
      return {pan,l,r,calls};
    }"""),flush=True)
    page.wait_for_function('MIX.field.gain.value>.99')
    page.wait_for_function('SMP.step && SMP.dribble && SMP.squeak')
    assert not errors, errors
    browser.close()
