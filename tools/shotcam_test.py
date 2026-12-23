"""Prüft die Wurfkamera im Hochformat über alle Spielzüge und Varianten (richtige Wahl und falscher Wurf).

Aufruf: python3 tools/shotcam_test.py --gpu --three package [--root ANDERER_STAND] [--size 390x844]

Misst je Bild: Werfer ganz im Bild (bis zum Schnitt an den Ring), vom Körper eines anderen verdeckt, Ball und Ring im Bild.
Bricht ab, wenn die Mittelwerte unter die Grenzen in LIMITS fallen. --root misst einen anderen Stand (z. B. git archive), ohne Grenzen.
"""
import argparse, functools, os, threading
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from types import SimpleNamespace
from browser import GPU
from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

RUN = """([part,parts,strict])=>{
  const v=new T3.Vector3(),seen=(x,y,z,m=1)=>{v.set(x,y,-z).project(cam);return v.z<1&&Math.abs(v.x)<m&&Math.abs(v.y)<m;};
  const sum={},add=(k,ok)=>{const s=sum[k]??=[0,0];s[1]++;if(ok)s[0]++;};
  const worst=[];let shots=0;
  const cases=auditCases().filter(c=>c.mode===5&&c.level===2).filter((c,i)=>i%parts===part);
  for(const c of cases)for(const seed of [3,116])for(const wrong of [0,1]){
    auditStart({...c,seed});G.noLimit=true;
    if(G.sc.def&&wrong)continue;
    for(let i=0;i<900&&G.phase!=='decide';i++)update(1/30);
    resolve(wrong?'shot':G.sc.ans);
    let hid=0,n=0,lay=false;
    for(let i=0;i<600&&G.phase==='outcome';i++){
      update(1/30);
      const S=shooter;if(!S||!camMode||camMode.run||camMode.celebration)continue;
      cam.updateMatrixWorld();cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      const kind=S.layupAttempt?'Korbleger':'Wurf',air=!!ball.fl?.shot,early=ball.owner===S||air&&ball.fl.t/ball.fl.d<.7;
      if(!air&&ball.owner!==S)continue;
      n++;lay=S.layupAttempt;
      if(early||lay){
        const full=seen(S.x,(S.jy||0)+.1,S.z)&&seen(S.x,(S.jy||0)+1.75,S.z);add(kind+' Werfer im Bild',full);
        const cx=cam.position.x,cz=-cam.position.z,dx=S.x-cx,dz=S.z-cz,l=Math.hypot(dx,dz);
        const block=players.some(q=>{if(q===S)return false;const a=((q.x-cx)*dx+(q.z-cz)*dz)/l;return a>.3&&a<l-.2&&Math.abs((q.x-cx)*dz-(q.z-cz)*dx)/l<.22*(.4+.6*a/l);});
        add(kind+' Werfer frei',!block);if(block)hid++;}
      add(kind+' Ball im Bild',seen(ball.x,ball.y,ball.z));
      add(kind+' Ring im Bild',seen(0,rimHeight(),0));
      if(strict&&(Math.abs(cam.position.x)>9.65||cam.position.z>27.9||cam.position.z<-5.05))throw Error('Kamera außerhalb der Halle '+JSON.stringify(c));
    }
    if(n){shots++;if(hid/n>.3)worst.push([c.play+':'+c.variant,seed,wrong?'falsch':'richtig',lay?'Korbleger':'Wurf',+(hid/n).toFixed(2)]);}
  }
  return {shots,rates:Object.fromEntries(Object.entries(sum).map(([k,[a,b]])=>[k,[a,b]])),worst:worst.sort((a,b)=>b[4]-a[4])};
}"""
LIMITS = {'Werfer im Bild': .93, 'Werfer frei': .85, 'Ball im Bild': .95, 'Ring im Bild': .93}

PARTS = 4  # Browser nebeneinander

def measure(part, three, root, size):
    w, h = map(int, size.split('x'))
    with Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root))) as srv, sync_playwright() as pw:
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(**launch_kw())
        page = setup(browser, srv.server_port, SimpleNamespace(width=w, height=h, three=three))
        out = page.evaluate(RUN, [part, PARTS, root == ROOT])
        browser.close()
        return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--three', type=Path, required=True)
    ap.add_argument('--root', type=Path, default=ROOT)
    ap.add_argument('--size', default='390x844')
    a = ap.parse_args()
    if GPU: os.environ['GPU'] = '1'  # --gpu gilt auch für die Teilprozesse
    with ProcessPoolExecutor(PARTS) as pool:
        outs = list(pool.map(measure, range(PARTS), *[[x]*PARTS for x in (a.three, a.root, a.size)]))
    total = {}
    for o in outs:
        for k, (n, m) in o['rates'].items():
            t = total.setdefault(k, [0, 0]); t[0] += n; t[1] += m
    rates = {k: round(n/m, 3) for k, (n, m) in sorted(total.items())}
    worst = sorted((x for o in outs for x in o['worst']), key=lambda x: -x[4])
    print('Abschlüsse:', sum(o['shots'] for o in outs))
    for k, v in rates.items(): print(f'  {k}: {v:.1%}')
    print('Länger verdeckt:', len(worst), *worst[:12], sep='\n  ')
    if a.root == ROOT:
        bad = {k: v for k, v in rates.items() for e, m in LIMITS.items() if k.endswith(e) and v < m}
        assert not bad, bad

if __name__ == '__main__':
    main()
