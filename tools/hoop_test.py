"""Aufnahmen aus der laufenden Wurfkamera: python3 tools/hoop_test.py --gpu --three package"""
import argparse
import base64
import functools
import http.server
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from browser import launch_kw
from smoke_test import Quiet, ROOT


CAPTURE = """([age,make])=>{
  showAge(age);
  G.sc=buildScenario(1,'top','sag');
  Object.assign(G,{phase:'outcome',t:0,ts:1,slowT:0,timers:[]});
  Object.assign(ball,{fl:null,free:null,owner:Hd,hold:true,spin:0});
  let ended=0;
  shootFrom(Hd,make,()=>ended++);
  const images=[];
  function take(test){
    window.__ffUntil(test,5);
    if(!test()||!cordNet.p.every(v=>Number.isFinite(v.x+v.y+v.z)))throw Error('Netzzustand');
    images.push(renderer.domElement.toDataURL('image/png').split(',')[1]);
  }
  take(()=>ball.fl?.shot&&ball.fl.t/ball.fl.d>.98);
  if(make){
    take(()=>ball.free?.inNet&&ball.y<rimHeight()-.20);
    take(()=>ball.free?.inNet&&ball.y<rimHeight()-.39);
    take(()=>ball.free&&!ball.free.inNet);
  }else{
    take(()=>!ball.fl?.shot&&NET.rim>.8);
    take(()=>NET.rim<.65);
    take(()=>NET.rim<.15);
  }
  take(()=>ended===1&&cordNet.quiet>=1.6);
  return images;
}"""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--three', type=Path, default=ROOT/'package')
    parser.add_argument('--out', type=Path, default=ROOT/'shots'/'wurfkamera')
    parser.add_argument('--chrome')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    serve = functools.partial(Quiet, directory=str(ROOT))
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), serve) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(**launch_kw(args.chrome))
        page = browser.new_page(viewport={'width': 720, 'height': 960})
        page.route('**/config.js', lambda r: r.abort())
        page.route('https://cdn.jsdelivr.net/npm/three@0.149.0/**', lambda r: r.fulfill(
            path=args.three/r.request.url.split('three@0.149.0/')[1], content_type='application/javascript'))
        url = f'http://127.0.0.1:{server.server_port}/index.html'
        for look in ['comic','stil','klassisch']:
            page.goto(url+'?look='+look)
            page.wait_for_function('window.__glb?.() && window.__cordNet?.()')
            assert page.evaluate('!!ballMesh.material.normalMap && !!ballMesh.material.isMeshToonMaterial===COMIC')
            for age in ['U12','U14']:
                for make in [True,False]:
                    label = 'treffer' if make else 'ring'
                    images = page.evaluate(CAPTURE,[age,make])
                    for i,image in enumerate(images):
                        (args.out/f'{look}-{age}-{label}-{i+1}.png').write_bytes(base64.b64decode(image))
        page.goto(url+'?rig=alt')
        page.wait_for_function('window.__cordNet && !__cordNet() && !GLB.want')
        page.route('**/net_nodes.json',lambda r:r.fulfill(status=404,body=''))
        with page.expect_console_message(predicate=lambda m:'Ersatzmodelle' in m.text):
            page.goto(url)
        assert page.evaluate('!cordNet && ballMesh.scale.x===1 && rimG.children.length===2')
        browser.close()


if __name__ == '__main__':
    main()
