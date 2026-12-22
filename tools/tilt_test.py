"""Kippen (js/tilt.js): python3 tools/tilt_test.py --three package [--gpu]

Stellt den Lagesensor nach und prüft: Ausschlag klein und in der richtigen Richtung, Entscheidungsbild unverändert,
Mitte wandert mit, Quer- und Hochformat, Jubelbild ohne Aufsummieren, Erlaubnis erteilt/verweigert, kein Sensor, reduzierte Bewegung.
"""
import argparse, functools, math, threading
from pathlib import Path
from types import SimpleNamespace
from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument('--three', type=Path, required=True)
A = ap.parse_args()

# Spielt eine Runde mit nachgestelltem Sensor. tilt(t) liefert [beta, gamma]; verglichen wird mit derselben Runde ohne Kippen.
RUN = """([play,variant,mode])=>{
 const go=on=>{auditStart({mode:5,level:2,seed:116,play,variant});G.noLimit=true;tiltOn=on;tiltSeen=false;tiltRef=null;tiltW=0;tiltPos=null;tiltOut.x=tiltOut.y=0;camPos=null;updCam(0,true);
  const rows=[];let n=0,decide=null;
  while(G.phase!=='feedback'&&n++<1500){
   const s=n/60,w=mode==='wackeln'?Math.sin(s*4)*12:mode==='rechts'?(s>.5?14:0):0,b=mode==='wackeln'?Math.cos(s*3)*9:0;
   if(on)tiltEvent({alpha:mode==='aufrecht'?s*2:0,beta:(mode==='aufrecht'?90+Math.sin(s*6)*6:60)+b,gamma:w});
   if(G.phase==='decide'){tiltUndo();tiltCam(1/60);cam.updateMatrixWorld();decide=[...cam.position.toArray(),...cam.quaternion.toArray()];resolve(G.sc.ans);}
   update(1/60);rows.push([G.phase,...cam.position.toArray(),...cam.quaternion.toArray()]);}
  tiltOn=false;tiltW=0;tiltUndo();return{rows,decide};};
 const a=go(false),b=go(true);let roll=0,gain=0,shift=0,turn=0,step=0,app=0,out=0,sum=[0,0,0],pd=null,at='';
 const N=Math.min(a.rows.length,b.rows.length),q=(r)=>new T3.Quaternion(...r.slice(4));
 for(let i=0;i<N;i++){const x=a.rows[i],y=b.rows[i],d=[1,2,3].map(k=>y[k]-x[k]),m=Math.hypot(...d);shift=Math.max(shift,m);
  const r=q(x).angleTo(q(y))*180/Math.PI;turn=Math.max(turn,r);{const R=v=>new T3.Vector3(1,0,0).applyQuaternion(q(v)).y;roll=Math.max(roll,Math.abs(R(x)-R(y)),Math.abs(x[2]-y[2]));}
  {const F=v=>new T3.Vector3(0,0,-9).applyQuaternion(q(v)).add(new T3.Vector3(...v.slice(1,4))),R=new T3.Vector3(1,0,0).applyQuaternion(q(x)),g=F(y).sub(F(x)).dot(R);if(Math.abs(g)>Math.abs(gain))gain=g;} // wie weit das Bild in 9 m Entfernung zur Seite rückt
  if(x[0]==='approach')app=Math.max(app,m);if(x[0]==='outcome')out=Math.max(out,m);
  const v=new T3.Vector3(...d).applyQuaternion(q(x).invert()).toArray(),side=v[0]; // aus Sicht der Kamera, sonst zählt jeder Kameraschnitt als Ruck
  if(Math.abs(side)>Math.abs(sum[0]))sum[0]=side;
  if(pd){const j=Math.hypot(v[0]-pd[0],v[1]-pd[1],v[2]-pd[2]);if(j>step){step=j;at=i+' '+x[0];}}pd=v;}
 return{shift,roll,gain,turn,step,at,app,out,side:sum[0],decide:Math.max(...a.decide.map((v,i)=>Math.abs(v-b.decide[i]))),n:[a.rows.length,b.rows.length]};}"""

with Server(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)) as srv, sync_playwright() as pw:
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    b = pw.chromium.launch(**launch_kw())
    for w, h in ((390, 844), (844, 390)):
        p = setup(b, srv.server_port, SimpleNamespace(width=w, height=h, three=A.three), '')
        for c in (('top', 'helpL'), ('wrun', 'run'), ('dkick', 'kickL'), ('dball', 'wing'), ('dbox', 'wing')):
            for mode in ('wackeln', 'aufrecht', 'rechts'):
                r = p.evaluate(RUN, [*c, mode])
                print(w, *c, mode, {k: round(v, 4) if isinstance(v, float) else v for k, v in r.items()}, flush=True)
                assert r['decide'] < 1e-9, 'Entscheidungsbild verschoben'
                assert r['shift'] < .31 and r['turn'] < 2.1, 'zu stark'
                assert r['step'] < .03, 'Kamera ruckt'
                assert r['n'][0] == r['n'][1], 'Spielablauf verändert'
                if mode == 'wackeln': assert r['out'] > .05, 'wirkt nach der Entscheidung nicht'
                assert r['roll'] < 1e-6, 'Bild kippt oder Kamera geht hoch/runter'
                assert abs(r['gain']) < .6, 'zu viel Schwenk'
                if mode == 'rechts': assert r['side'] > .03 and r['gain'] > .3, 'falsche Richtung'  # rechte Kante weg → rechts mehr Feld
        # Mitte wandert mit; gedreht gehaltenes Handy rechnet in Bildschirmrichtung
        m = p.evaluate("""()=>{tiltSeen=false;tiltRef=null;const at=(b,g)=>tiltEvent({alpha:0,beta:b,gamma:g});
          at(50,0);tiltRead(1/60);at(50,15);const now=tiltRead(1/60);let r;for(let i=0;i<900;i++)r=tiltRead(1/60);
          const ang=v=>Object.defineProperty(screen.orientation,'angle',{value:v,configurable:true}),q=[];
          for(const v of [0,90,180,270]){ang(v);tiltRef=null;at(0,0);tiltRead(1e-4);at(10,0);const t=tiltRead(1e-4);q.push(Math.sign(+t.toFixed(2)));}
          delete screen.orientation.angle;tiltSeen=false;return{now,later:r,q};}""")
        print(w, m)
        assert abs(m['now']) > .5 and abs(m['later']) < .01
        assert m['q'] == [0, 1, 0, -1]
        p.context.close()

    # Schalter: Erlaubnis, fehlender Sensor, reduzierte Bewegung, Computer
    def page(touch=True, ask=None, reduced=False, saved=None):
        ctx = b.new_context(viewport={'width': 390, 'height': 664}, has_touch=touch, is_mobile=touch,
                            service_workers='block', reduced_motion='reduce' if reduced else 'no-preference')
        q = ctx.new_page()
        q.add_init_script(f"window.asked=0;{'' if ask is None else 'DeviceOrientationEvent.requestPermission=async()=>{asked++;return '+repr(ask)+'};'}"
                          + (f"if(!localStorage.getItem('pgt_tilt'))localStorage.setItem('pgt_tilt','{saved}');" if saved else ''))
        def route(r):
            u = r.request.url
            if u.split('?')[0].endswith('/config.js'): return r.fulfill(body='window.ONLINE_CONFIG=null', content_type='application/javascript')
            if '//127.0.0.1' in u: return r.continue_()
            if '/npm/three@0.149.0/' in u: return r.fulfill(path=A.three / u.split('/npm/three@0.149.0/')[1], content_type='application/javascript')
            r.abort()
        q.route('**/*', route)
        q.goto(f'http://127.0.0.1:{srv.server_port}/index.html?lite'); q.wait_for_selector('#wSkip')
        return q
    fire = "dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:60,gamma:0}))"
    st = "({on:tiltOn,seen:tiltSeen,box:$('tilt').checked,save:localStorage.getItem('pgt_tilt'),note:$('tiltNote').textContent,asked,row:!$('tiltRow').classList.contains('hidden')})"

    q = page(ask='granted'); q.click('#wSkip'); s = q.evaluate(st); assert s['row'] and not s['on'] and s['asked'] == 0, s
    q.click('#tiltRow'); q.wait_for_timeout(100); q.evaluate(fire); q.wait_for_timeout(1700); s = q.evaluate(st)
    assert s['on'] and s['seen'] and s['asked'] == 1 and s['save'] == '1', s
    q.click('#tiltRow'); s = q.evaluate(st); assert not s['on'] and s['save'] == '0', s; q.context.close()
    q = page(ask='denied'); q.click('#wSkip'); q.click('#tiltRow'); q.wait_for_timeout(100); s = q.evaluate(st)
    assert not s['on'] and not s['box'] and 'Erlaubnis' in s['note'], s; q.context.close()
    q = page(ask='granted', saved='1'); s = q.evaluate(st); assert s['asked'] == 0 and s['box'], s
    q.click('#wSkip'); q.wait_for_timeout(100); s = q.evaluate(st); assert s['asked'] == 1 and s['on'], s; q.context.close()
    # Gespeichert an, erstes Antippen ist der Schalter selbst: ausschalten ohne Frage
    q = page(ask='granted', saved='1'); q.evaluate("$('welcome').classList.add('hidden')"); q.click('#tiltRow'); q.wait_for_timeout(100)
    s = q.evaluate(st); assert not s['on'] and s['save'] == '0' and s['asked'] == 0, s
    q.click('#lvl'); s = q.evaluate(st); assert s['asked'] == 0, s; q.context.close()
    q = page(); q.click('#wSkip'); q.click('#tiltRow'); q.wait_for_timeout(1800); s = q.evaluate(st)
    assert not s['on'] and 'keine Bewegung' in s['note'], s; q.context.close()
    for kw in ({'touch': False}, {'reduced': True}):
        q = page(**kw); assert not q.evaluate(st)['row'], kw; q.context.close()
    b.close()
print('Kippen: in Ordnung')
