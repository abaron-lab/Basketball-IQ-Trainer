"""Realer Touch auf Schaft, Körper und Schild. Aus dem Projektordner mit lokalem three r149:
python3 tools/touch_target_test.py --three package --chrome /pfad/zu/chrome --gpu
"""
import argparse
import functools
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from browser import launch_kw
from smoke_test import ROOT, Quiet, Server


# Seed 116, Profi. Auch die Wahl einer falschen Antwort muss im Feedback genau diese sein.
CASES = [
    (4, 'dpass', 'top', 'spot:B', 'spot:A'),
    (5, 'dpass', 'top', 'spot:C', 'spot:B'),
    (4, 'dpass', 'post', 'spot:C', 'spot:A'),
    (5, 'dpass', 'post', 'spot:A', 'spot:B'),
    (4, 'dpick', 'wing', 'spot:B', 'spot:C'),
    (5, 'dpick', 'wing', 'spot:A', 'spot:C'),
    *((5, 'wpost', v, 'pass:K', 'pass:OW') for v in ('behind', 'front', 'sag')),
]

START = """([mode,play,variant,choice,neighbor,kind])=>{
  auditStart({mode,play,variant,level:3,seed:116});
  G.noLimit=true;
  for(let i=0;i<1200&&G.phase==='approach';i++)update(.05);
  if(G.phase!=='decide')throw Error('Kein Entscheidungsstopp');
  draw(.03);
  const rect=cv.getBoundingClientRect(), arrow=defenseArrows.find(a=>a.choice===choice);
  const button=c=>document.querySelector('#tags [data-c="'+c+'"]');
  let x,y;
  if(arrow){
    ({x,y}=projectArrowPoint(arrow.shaft[Math.floor(arrow.shaft.length/2)],rect));
  }else{
    const p=role(choice.slice(5)),v=V(p.x,1.05,p.z).project(cam);
    x=rect.left+(1+v.x)*rect.width/2;y=rect.top+(1-v.y)*rect.height/2;
  }
  x=Math.round(x);y=Math.round(y);
  const tag=button(neighbor),r=tag.getBoundingClientRect();
  // Auch nach Kamera- oder Layoutänderungen: fremdes Schild mit unsichtbarem Rand über
  // dem Ziel, knapp außerhalb dieses Randes (Chrome-Touchkorrektur) oder direkt darauf.
  if(['edge','near','inside'].includes(kind)){
    const gap={edge:4,near:10,inside:-8}[kind];
    tag.style.transform='translate('+(x-r.width/2)+'px,'+(y-gap-r.height)+'px)';
  }
  if(kind==='label'||kind==='miss'){
    const b=button(choice).getBoundingClientRect();
    x=Math.round(b.left+b.width/2);y=Math.round(kind==='miss'?b.top-3:b.top+b.height/2);
  }
  if(kind==='Enter'||kind==='Space')button(choice).focus();
  window.touchTarget=null;
  return [x,y,G.sc.ans,document.elementFromPoint(x,y)?.closest('[data-c]')?.dataset.c||'canvas'];
}"""


def check(page):
    page.add_script_tag(path=Path(__file__).with_name('audit_3d.js'))
    page.evaluate("""()=>addEventListener('pointerdown',e=>{
      if(G.phase==='decide'&&e.isTrusted&&e.pointerType==='touch')
        window.touchTarget=e.target.closest('[data-c]')?.dataset.c||'canvas';
    },true)""")
    failures = []
    count = redirected = 0
    for mode, play, variant, choice, neighbor in CASES:
        kinds = ['direct', 'label', 'edge', 'near', 'inside']
        if (play, variant) in [('dpass', 'top'), ('wpost', 'behind')]:
            kinds += ['miss', 'Enter', 'Space']
        for kind in kinds:
            x, y, answer, dom = page.evaluate(START, [mode, play, variant, choice, neighbor, kind])
            expected = neighbor if kind == 'inside' else choice
            keyboard = kind in ('Enter', 'Space')
            if keyboard:
                page.keyboard.press(kind)
            else:
                page.touchscreen.tap(x, y)
            actual, score, n, target = page.evaluate('[G.choice,G.score,G.results.length,touchTarget]')
            if not keyboard:
                # Chrome kann einen Touch einem nahen Schild zuschlagen, obwohl
                # elementFromPoint an denselben Koordinaten das Canvas meldet.
                redirected += dom == 'canvas' and target != 'canvas'
                page.touchscreen.tap(x, y)
                assert page.evaluate('[G.choice,G.score,G.results.length]') == [actual, score, n], (
                    play, variant, kind, 'Doppeltipp')
            count += 1
            if (actual, score, n) != (expected, 100 * (expected == answer), 1) or (not keyboard and not target):
                failures.append((mode, play, variant, kind, x, y, dom, target, expected, actual, score, n))
    print(count, 'Fälle,', redirected, 'Touch-Korrekturen durch den Browser,', len(failures), 'Abweichungen')
    for error in failures:
        print(*error)
    assert not failures


# Vorherige Szene festlegen, damit auch die vom Platzbedarf der Standtaste
# abhängige Kamera und die Touch-Korrektur von Chrome reproduzierbar bleiben.
STAND_CASES = [
    ('dcut', 'cut', 'wcorner', 'shot'),
    ('rimrun', 'run', 'dtwo', 'late'),
    ('rimrun', 'back', 'rimrun', 'run'),
    ('ptrail', 'trail', 'wrun', 'outlet'),
    ('ptrail', 'lay', 'ptrail', 'trail'),
    ('ptrail', 'hold', 'ptrail', 'lay'),
    ('dhelp', 'top', 'dpass', 'wing'),
    ('wrun', 'run', 'cturn', 'base'),
]

STAND_POINT = """([mode,play,variant,prev,pv,kind])=>{
  const stop=(play,variant)=>{
    auditStart({mode,play,variant,level:3,seed:116});
    G.noLimit=true;
    for(let i=0;i<1200&&G.phase==='approach';i++)update(.05);
    if(G.phase!=='decide')throw Error('Kein Entscheidungsstopp');
  };
  stop(prev,pv);
  if(prev==='dpass')resolve(mode===4?'spot:C':'spot:A');
  stop(play,variant);draw(.03);
  document.getAnimations().filter(a=>a.effect.target===$('bottom')).forEach(a=>a.finish());
  window.touchTarget=null;
  const rect=cv.getBoundingClientRect(),ray=new T3.Raycaster(),meshes=[],names=new Map();
  const add=(root,name)=>root.traverseVisible(o=>{
    if(o.isMesh&&o.material.visible&&o.material.opacity!==0){meshes.push(o);names.set(o,name)}
  });
  for(const p of players)add(p.rig.root,p.role);
  for(const a of defenseArrows)add(a.mesh,a.choice);
  add(ballMesh,'ball');
  const front=([x,y])=>{
    ray.setFromCamera(new T3.Vector2(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height),cam);
    return names.get(ray.intersectObjects(meshes,false)[0]?.object);
  };
  const button=play==='wrun'?document.querySelector('#tags [data-c="drive"]'):standOptions.querySelector('[data-c]');
  let expected=button.dataset.c,xy;
  if(kind==='label'){
    const b=button.getBoundingClientRect();
    xy=[Math.round(b.left+b.width/2),Math.round(b.top+b.height/2)];
  }else if(kind==='covered'){
    const a=defenseArrows.find(o=>o.choice==='drive');
    const p=projectArrowPoint(a.shaft[Math.floor(a.shaft.length/2)],rect);
    xy=[Math.round(p.x),Math.round(p.y)];
    if(front(xy)!==Hd.role)throw Error('Schaft nicht hinter eigener Figur '+[mode,play,variant,xy]);
  }else if(kind==='arrow'){
    const a=defenseArrows.find(o=>o.choice==='drive')||defenseArrows[0];
    const pts=a.shaft.map(q=>projectArrowPoint(q,rect)).map(p=>[Math.round(p.x),Math.round(p.y)]);
    const mid=pts[Math.floor(pts.length/2)];
    const dist=([x,y])=>Math.hypot(x-mid[0],y-mid[1]);
    // Bei wrun zählt genau die Mitte. Sonst den nächsten frei sichtbaren Schaft prüfen.
    xy=(play==='wrun'?[mid]:pts.sort((a,b)=>dist(a)-dist(b))).find(p=>
      document.elementFromPoint(...p)===cv&&front(p)===a.choice);
    if(!xy)throw Error('Kein freier Schaft '+[mode,play,variant]);
    expected=a.choice;
  }else{
    // Bei dhelp verdeckt M die Körpermitte. Der untere Rumpf ist sichtbar.
    const v=V(Hd.x,play==='dhelp'?.65:.9,Hd.z).project(cam);
    xy=[Math.round(rect.left+(1+v.x)*rect.width/2),Math.round(rect.top+(1-v.y)*rect.height/2)];
    if(front(xy)!==Hd.role)throw Error('Eigener Körper verdeckt '+[mode,play,variant,xy,front(xy)]);
    if(kind==='inside'){
      const tag=document.querySelector('#tags [data-c="drive"]'),b=tag.getBoundingClientRect();
      tag.style.transform='translate('+(xy[0]-b.width/2)+'px,'+(xy[1]-b.height/2)+'px)';
      expected='drive';
    }
  }
  return [...xy,expected,G.sc.ans];
}"""


def check_stand_targets(page):
    failures = []
    count = 0
    for mode in [4, 5]:
        for play, variant, prev, pv in STAND_CASES:
            kinds = ['label', 'arrow']
            if play != 'wrun':
                kinds.append('body')
            if play in ('ptrail', 'rimrun'):
                kinds.append('covered')
            if play == 'rimrun' and variant == 'back':
                kinds.append('inside')
            for kind in kinds:
                x, y, expected, answer = page.evaluate(STAND_POINT, [mode, play, variant, prev, pv, kind])
                page.touchscreen.tap(x, y)
                result = page.evaluate('[G.choice,G.score,G.results.length,G.results[0]?.choice,touchTarget]')
                choice, score, n, recorded, target = result
                page.touchscreen.tap(x, y)
                repeat = page.evaluate('[G.choice,G.score,G.results.length,G.results[0]?.choice,touchTarget]')
                count += 1
                print(mode, play, variant, kind, x, y, target, expected, choice, score)
                if (not target or (choice, score, n, recorded) != (expected, 100*(expected == answer), 1, expected)
                        or result != repeat):
                    failures.append((mode, play, variant, kind, x, y, expected, result, repeat))
    print(count, 'Stand-, Schild- und Pfeilprüfungen,', len(failures), 'Abweichungen')
    assert not failures, failures


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--three', type=Path, default=Path('package'))
    parser.add_argument('--chrome')
    args = parser.parse_args()
    with Server(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)) as srv, sync_playwright() as pw:
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(**launch_kw(args.chrome))
        try:
            page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True,
                                    is_mobile=True, service_workers='block')
            origin = f'http://127.0.0.1:{srv.server_port}/'
            cdn = 'https://cdn.jsdelivr.net/npm/three@0.149.0/'
            page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin) else r.abort())
            page.route(cdn+'**', lambda r: r.fulfill(path=args.three / r.request.url[len(cdn):],
                                                      content_type='application/javascript'))
            page.route('**/config.js', lambda r: r.fulfill(body='window.ONLINE_CONFIG=null',
                                                           content_type='application/javascript'))
            page.add_init_script("""const raf=requestAnimationFrame.bind(window);
                window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f);
                localStorage.setItem('pgt_voice','0');localStorage.setItem('pgt_mute','1');""")
            page.goto(origin+'index.html', wait_until='domcontentloaded')
            page.wait_for_function('window.__glb?.() && window.__cordNet()', timeout=60000)
            check(page)
            check_stand_targets(page)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
