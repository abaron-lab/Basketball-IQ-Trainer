"""Prüft Gesicht und Hände im neuen Look: Lidschlag, Augen im Standbild, Blick zum Ball, offene Hände.

Aufruf: python3 tools/face_test.py --gpu --three package
"""
import argparse, functools, threading
from pathlib import Path
from types import SimpleNamespace
from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

BLINKS = """()=>{ // 30 s: Jede Figur blinzelt, aber nie alle zusammen
  auditStart({mode:5,level:2,seed:116,play:'top',variant:'drive'});update(1/60);
  const n=players.map(()=>0),was=[];let together=0,longest=0;const run=players.map(()=>0);
  G.phase='outcome';
  for(let i=0;i<1800;i++){let k=0;players.forEach((q,j)=>{const c=q.rig.cur;c.far=false;c.it+=1/60;faceLife(q,q.rig,c,null,1/60);
    const shut=q.rig.eyes.lid.value>.5;run[j]=shut?run[j]+1:0;longest=Math.max(longest,run[j]);if(shut){k++;if(!was[j])n[j]++;}was[j]=shut;});together=Math.max(together,k);}
  return {n,together,longest:longest/60};}"""
STILL = """()=>{ // Entscheidungsmoment: Augen offen, Finger der Dribbelhand offen
  const shut=[],bad=[];let n=0;
  for(const play of Object.keys(PLAYS)){const variant=PLAYS[play].vars(5,2)[0];
    auditStart({mode:5,level:2,seed:3,play,variant});
    for(let i=0;i<900&&G.phase!=='decide';i++)update(1/30);
    for(const q of players){n++;const e=q.rig.eyes;
      if(e.lid.value>.35)shut.push([play,q.role,+e.lid.value.toFixed(2),+G.t.toFixed(2),G.sc.T]);
      if(![e.gaze.value.x,e.gaze.value.y,e.headC.value.x,e.headC.value.y].every(Number.isFinite))throw Error('Blick '+play);
      if(Math.hypot(e.headC.value.x-q.x,e.headC.value.z+q.z)>.75)throw Error('Kopfmitte '+play+' '+q.role);
      if(!q.rig.cur.far&&q===ball.owner&&!ball.hold&&!q.act){const w=q.rig.cur['fo'+(q.dside>0?1:0)];if(!(w>.6))bad.push([play,q.role,w]);}}
  }
  return {shut,n,bad};}"""

WRISTS = """()=>{ // Jubel: Handgelenk fast gerade, nie mehr als 60° gegen den Unterarm verdreht
  const o={};for(const g of ['cheer','pump','clap','salute','victory','flex','threeUp','threeWide']){auditStart({mode:5,level:2,seed:116,play:'top',variant:'drive'});update(1/60);
    const p=Hd;G.phase='outcome';ball.owner=null;ball.x=6;ball.z=-9;p.path=null;act(p,'cheer',4);p.act.gesture=g;let b=0,t=0;
    for(let i=0;i<90;i++){poseP(p,1/30);if(i<20)continue;for(const a of p.rig.arms){const d=a.hand.quaternion.clone().multiply(a.rest),x=a.axis,k=2*Math.atan2(d.x*x.x+d.y*x.y+d.z*x.z,d.w),w=Math.atan2(Math.sin(k),Math.cos(k));
      const sw=new T3.Quaternion().setFromAxisAngle(x,-k).multiply(d);b=Math.max(b,2*Math.acos(Math.min(1,Math.abs(sw.w)))*57.3);t=Math.max(t,Math.abs(w)*57.3);}}
    o[g]=[Math.round(b),Math.round(t)];}return o;}"""

ap = argparse.ArgumentParser(); ap.add_argument('--three', type=Path, required=True); a = ap.parse_args()
with Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT))) as srv, sync_playwright() as pw:
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(**launch_kw())
    page = setup(browser, srv.server_port, SimpleNamespace(width=390, height=844, three=a.three))
    b = page.evaluate(BLINKS); print(b)
    assert all(4 <= k <= 10 for k in b['n']) and b['together'] < 6 and b['longest'] < .2
    s = page.evaluate(STILL); print(s)
    assert not s['shut'] and not s['bad']
    w = page.evaluate(WRISTS); print(w)
    assert all(b < 30 and t < 60 for b, t in w.values())
    browser.close()
print('Gesicht und Hände: in Ordnung')
