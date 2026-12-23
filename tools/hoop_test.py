"""Aufnahmen aus der laufenden Wurfkamera: python3 tools/hoop_test.py --gpu --three package

--three zeigt auf das ganze three.js-Paket (build und examples/jsm), nicht nur auf three.min.js.
"""
import argparse
import base64
import functools
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from browser import launch_kw
from smoke_test import Quiet, ROOT, Server


CAPTURE = """([age,kind])=>{
  showAge(age);
  const box=kind.startsWith('dbox'), rebound=kind==='creb', lay=kind.startsWith('leger');
  G.sc=buildScenario(4173,box?'dbox':rebound?'creb':'top',box?'wing':rebound?'put':'sag');
  Object.assign(G,{phase:'outcome',t:0,ts:1,slowT:0,timers:[],noLimit:true,replay:false});
  ball.free=null;
  const images=[];
  function take(test){
    window.__ffUntil(test,15,1/120);
    if(!test()||!cordNet.p.every(v=>Number.isFinite(v.x+v.y+v.z)))throw Error(kind+' '+test);
    images.push(renderer.domElement.toDataURL('image/png').split(',')[1]);
  }
  if(box||rebound){
    beginApproach();
    window.__ffUntil(()=>G.phase==='decide',15,1/120);
    if(G.phase!=='decide')throw Error('Entscheidung fehlt');
    const wrong=box&&kind==='dbox-falsch';
    resolve(wrong?'spot:'+G.sc.spots.find(s=>'spot:'+s.id!==G.sc.ans).id:G.sc.ans);
    rimCam(box?role('B'):Hd);
    take(()=>G.phase==='outcome');
    if(box){
      take(()=>G.sc.rimDone);
      take(()=>ball.owner===(wrong?role('M'):Hd));
      if(!wrong)return images;
    }
  }else if(kind==='brett'){
    rimCam(Hd);
    Object.assign(ball,{fl:null,owner:null,x:0,y:rimHeight()+.22,z:-.34,free:{vx:0,vy:-2.7,vz:3.35}});
    take(()=>NET.rim>.8);
    take(()=>ball.z>.19&&ball.free.vz>0);
    take(()=>ball.free.vz<0);
    take(()=>ball.z<.12);
    return images;
  }else if(lay){
    const x=kind==='leger-links'?-.6:.6;
    Hd.x=x;Hd.z=-.9;setPath(Hd,[[0,x,-.9],[2,x,-.9]]);
    layShot(Hd,()=>{});
  }else{
    // Wie im Spiel: erst der Anlauf, geworfen wird von der Position im Entscheidungsmoment.
    beginApproach();
    window.__ffUntil(()=>G.phase==='decide',15,1/120);
    if(G.phase!=='decide')throw Error('Entscheidung fehlt');
    Object.assign(G,{phase:'outcome',ts:1,slowT:0,timers:[]});
    const d=Math.hypot(Hd.x,Hd.z);if(d<3||d>7.5)throw Error('Wurfdistanz '+d.toFixed(2));
    shootFrom(Hd,kind!=='ring-aus',()=>{},kind==='ring-ein');
  }
  take(()=>ball.fl?.motion&&ball.fl.motion.vy<0&&ball.y<rimHeight()+.28);
  if(kind==='ring-ein'||kind==='ring-aus')take(()=>NET.rim>.8);
  if(kind==='ring-aus'){
    take(()=>!!ball.free);
    take(()=>ball.y<rimHeight()-.50);
  }else{
    take(()=>ball.free?.inNet&&ball.y<rimHeight()-.18);
    take(()=>ball.free?.inNet&&ball.y<rimHeight()-.36);
    take(()=>ball.free&&!ball.free.inNet);
  }
  take(()=>cordNet.quiet>=1.6);
  return images;
}"""


# Inspect the actual swept contact solver between rendered frames.
CHECK_RING = """()=>{
  const saved={x:ball.x,y:ball.y,z:ball.z},mount=basketMount.position.y,r=rimFrame();
  let count=0;
  try{
    for(const height of [2.60,3.05])for(const x of [-5,0,4])for(const z of [-1,-4,-8])
      for(const y of [1.35,2.1])for(const kind of ['swish','ring-ein','ring-aus']){
        basketMount.position.y=height-3.05;
        Object.assign(ball,{x,y,z});
        const d=Math.hypot(x,z),f={d:.75+d*.04,h:1.1+d*.13};
        const s=chooseShot(f,kind!=='ring-aus',kind==='ring-ein');
        let result='';
        for(let i=0;i<1800&&!result;i++){
          result=stepShot(s,1/240,r);
          const separation=Math.hypot(Math.hypot(s.x,s.z)-r.r,s.y)-r.tube-BALL_RADIUS;
          if(!(separation>=-.0002))throw Error('Kugel im Ringrohr');
        }
        if(!result||(result==='score')!==(kind!=='ring-aus'))throw Error('Wurftyp '+kind);
        count++;
      }
  }finally{Object.assign(ball,saved);basketMount.position.y=mount;}
  return count;
}"""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--three', type=Path, default=ROOT/'package')
    parser.add_argument('--out', type=Path, default=ROOT/'shots'/'wurfkamera')
    parser.add_argument('--chrome')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    serve = functools.partial(Quiet, directory=str(ROOT))
    with Server(('127.0.0.1', 0), serve) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(**launch_kw(args.chrome))
        page = browser.new_page(viewport={'width': 720, 'height': 960})
        page.route('**/config.js', lambda r: r.abort())
        page.route('https://cdn.jsdelivr.net/npm/three@0.149.0/**', lambda r: r.fulfill(
            path=args.three/r.request.url.split('three@0.149.0/')[1], content_type='application/javascript'))
        url = f'http://127.0.0.1:{server.server_port}/index.html'
        for width,height in [(390,844),(1280,720)]:
            page.set_viewport_size({'width':width,'height':height})
            for age in ['U12','U14']:
                for label in ['swish','ring-ein','leger-links','leger-rechts','ring-aus',
                              'brett','dbox-richtig','dbox-falsch','creb']:
                    page.goto(url+'?look=stil')
                    page.wait_for_function('window.__glb?.() && window.__cordNet?.()')
                    assert page.evaluate("LOOK==='stil' && !!ballMesh.material.normalMap && ballMesh.material.isMeshStandardMaterial")
                    if label=='swish':
                        assert page.evaluate(CHECK_RING)==108
                    images = page.evaluate(CAPTURE,[age,label])
                    for i,image in enumerate(images):
                        (args.out/f'stil-{width}x{height}-{age}-{label}-{i+1}.png').write_bytes(base64.b64decode(image))
        page.goto(url+'?look=comic')
        page.wait_for_function('window.__glb?.() && window.__cordNet?.()')
        assert page.evaluate('COMIC && !!ballMesh.material.normalMap && ballMesh.material.isMeshToonMaterial')
        page.goto(url+'?rig=alt')
        page.wait_for_function('window.__cordNet && !__cordNet() && !GLB.want')
        page.route('**/net_nodes.json',lambda r:r.fulfill(status=404,body=''))
        with page.expect_console_message(predicate=lambda m:'Ersatzmodelle' in m.text):
            page.goto(url)
        assert page.evaluate('!cordNet && ballMesh.scale.x===1 && rimG.children.length===2')
        browser.close()


if __name__ == '__main__':
    main()
