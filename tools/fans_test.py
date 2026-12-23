"""Zuschauer und Bänke der Vereinshalle prüfen (js/fans.js).

python3 tools/fans_test.py --gpu --three package

- Kein Zuschauer steht im Entscheidungsmoment oder im Anlauf vor einem Spieler, und keiner ist dicht vor der Kamera.
- Im Anlauf sitzen alle, im Entscheidungsbild bewegt sich nichts.
- Nach dem eigenen Korb springt die eigene Bank auf; verliert das Kind den Ball, zeigt auf der eigenen Seite niemand Enttäuschung.
- In der Arena sind Zuschauer und Bänke ausgeblendet.
"""
import argparse
import functools
import sys
import threading
from pathlib import Path
from types import SimpleNamespace

from audit_3d import Quiet, ROOT, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

CHECK = """size => {
  const out=[],v=new T3.Vector3(),box=(x,y,z,h,w)=>{const a=v.set(x,y,-z).project(cam).clone(),b=v.set(x,y+h,-z).project(cam).clone();
      const d=cam.position.distanceTo(v.set(x,y+h/2,-z)),r=w/d/Math.tan(cam.fov*Math.PI/360)/cam.aspect;return {x0:a.x-r,x1:a.x+r,y0:a.y,y1:b.y,d,front:a.z<1&&b.z<1};};
  const look=(where)=>{cam.updateMatrixWorld();for(const f of FANS.list){const b=box(f.x,f.y,f.z,1.5,.3);
      if(b.front&&b.d<2.2&&b.x1>-1&&b.x0<1)out.push(`${where}: ${f.kind} ${b.d.toFixed(1)} m vor der Kamera`);
      if(!b.front)continue;
      for(const p of players){const q=box(p.x,0,p.z,1.7,.22);
        if(q.front&&b.d<q.d-.3&&b.x0<q.x1&&b.x1>q.x0&&b.y0<q.y1&&b.y1>q.y0&&Math.abs(q.x0+q.x1)<2&&q.y1>-1)out.push(`${where}: ${f.kind} verdeckt ${p.role}`);}}};
  const calm=()=>FANS.sets.every(s=>s.who.every((f,i)=>s.mixer.getX(i)===(f.kind==='coach'?FANS.pose.stand:FANS.pose.sit)));
  let n=0;
  for(const play of Object.keys(PLAYS))for(const variant of new Set(PLAYS[play].vars(5,2))){
    auditStart({mode:5,level:2,seed:3,play,variant});const id=play+':'+variant,had=out.length;
    for(let i=0;i<900&&G.phase!=='decide';i++){update(1/30);if(G.phase==='approach'&&i%15===0)look(id+' Anlauf');}
    if(!calm())out.push(id+': nicht ruhig im Entscheidungsmoment');
    const before=FANS.sets.map(s=>[...s.mixer.array].join()).join();for(let i=0;i<5;i++)update(1/30);
    if(before!==FANS.sets.map(s=>[...s.mixer.array].join()).join())out.push(id+': bewegt sich im Entscheidungsbild');
    look(id);n++;
  }
  return {n,out:[...new Set(out)]};
}"""

REACT = """() => {
  const out=[],pose=(kind,side)=>FANS.sets.flatMap(s=>s.who.map((f,i)=>[f,s.mixer.getX(i),s.mixer.getY(i)])).filter(([f])=>f.kind===kind&&(!side||f.side===side)).flatMap(([,a,b])=>[a,b]);
  const run=(winner,team,age)=>{HTEAM=team;hallEvent={winner,at:gclock-age};fansTick(gclock,.02);};
  const P=FANS.pose,seen=new Set();
  auditStart({mode:5,level:2,seed:3,play:'top',variant:'drive'});
  run('off','off',.8);if(!pose('bench',-1).some(k=>k===P.up))out.push('Eigene Bank jubelt nicht nach dem Korb');
  if(!pose('fan').some(k=>k===P.up))out.push('Tribüne jubelt nicht nach dem Korb');
  for(const [w,t] of [['def','off'],['off','def']])for(let a=0;a<4;a+=.1){run(w,t,a);[...pose('fan'),...pose('bench',-1),...pose('coach',-1)].forEach(k=>seen.add(k));}
  if(seen.has(P.slump))out.push('Eigene Seite zeigt Enttäuschung');
  if(!seen.has(P.clapA))out.push('Eigene Seite muntert nicht auf');
  run('off','off',9);if(pose('bench').some(k=>k===P.up))out.push('Bank sitzt danach nicht wieder');
  setClubHall(false);fansTick(gclock,.02);if(FANS.group.visible)out.push('Zuschauer in der Arena sichtbar');
  setClubHall(true);fansTick(gclock,.02);if(!FANS.group.visible)out.push('Zuschauer fehlen in der Vereinshalle');
  hallEvent=null;return out;
}"""


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--three', type=Path, required=True)
    ap.add_argument('--chrome')
    ap.add_argument('--gpu', action='store_true')
    ap.add_argument('--size', default='390x844,844x390')
    a = ap.parse_args()
    bad = 0
    with Server(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)) as srv, sync_playwright() as pw:
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        b = pw.chromium.launch(**launch_kw(a.chrome))
        for size in a.size.split(','):
            w, h = map(int, size.split('x'))
            p = setup(b, srv.server_port, SimpleNamespace(width=w, height=h, three=a.three.resolve()))
            p.wait_for_function('FANS.sets.length', timeout=20000)
            r = p.evaluate(CHECK, size)
            r['out'] += p.evaluate(REACT)
            print(f"{size}: {r['n']} Situationen, {len(r['out'])} Befunde", flush=True)
            for line in r['out']:
                print('  ', line)
            bad += len(r['out'])
            p.close()
        b.close()
    sys.exit(bool(bad))


if __name__ == '__main__':
    main()
