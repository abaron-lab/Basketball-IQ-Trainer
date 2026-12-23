"""Anlauf mit schräger Hochformat-Kamera (camHi): Bleiben du und dein Verteidiger vom ersten Bild an im Bild?

Spielt für alle Spielzüge mit camHi (wdrive, dkick, inb und TALL_VIEW), alle Varianten, 4 gegen 4 und 5 gegen 5, die gewählten Stufen
und Seeds den Anlauf in Schritten von 0,05 s durch (ohne Rendern) und prüft in jedem Schritt:
- du (H) und dein Verteidiger (dH) ganz im sichtbaren Bild (unter der Kopfzeile, über der Steuerung), sofern camHi
  wirkt (Hochformat; im Querformat steht die Kamera wie bisher hinter dir),
- die Kamera dreht ruhig: höchstens MAX_STEP Grad je Schritt, keine Sprünge in der Drehgeschwindigkeit,
- die letzten REST Sekunden vor der Entscheidung steht sie still,
- das Entscheidungsbild ist dasselbe wie ohne Anlaufführung (fit.ap = null): alle Spieler höchstens 0,5 px versetzt,
- die Führung (fit.ap) hängt nicht von der Variante ab, sonst verriete die Kamera die Lösung.
Beim Schnellangriff wird zusätzlich geprüft, dass Figuren im Anlauf nie ausgeblendet werden.
Exit-Code 1 bei Funden.

  python3 tools/approach_test.py --three package/build/three.min.js [--size 320x568,390x844] [--level 1,2,3] [--seed 116,7] [--club] [--gpu]
"""
import argparse, functools, http.server, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from browser import launch_kw

ROOT = pathlib.Path(__file__).resolve().parent.parent
MAX_STEP, MAX_JERK, REST = 2.0, .6, .3

PROBE = r'''
window.apCases=(levels,seeds)=>{const o=[];for(const level of levels)for(const mode of [4,5])for(const play of ['wdrive','dkick','inb',...Object.keys(TALL_VIEW)])
  for(const variant of new Set(PLAYS[play].vars(mode,level)))for(const seed of seeds)o.push({mode,level,play,variant,seed});return o;};
window.apRun=({mode,level,play,variant,seed},noGuide)=>{
  for(const id of ['welcome','menu','feedback','summary','unlock','who'])$(id)?.classList.add('hidden');
  for(const id of ['hud','bottom'])$(id).classList.remove('hidden');
  PROFILE.age=mode===4?'U10':'U12';showAge(PROFILE.age);
  Object.assign(G,{pos:PLAYS[play].pos,level,round:1,rounds:5,results:[],score:0,streak:0,win:WIN[level-1],noLimit:true,replay:false,quiz:null});
  Math.random=mulberry(seed+1);G.sc=buildScenario(seed,play,variant);G.sc.chainWanted=false;beginApproach();
  const ap=fit.ap&&{th:fit.ap.th,k:fit.ap.k,ta:fit.ap.ta,tb:fit.ap.tb};
  if(noGuide){fit.ap=null;fit.k=1;applyFit();updCam(0,true);}
  const r=cv.getBoundingClientRect(),v=new T3.Vector3(),W0=innerWidth,top=50,bot=VH-($('bottom').offsetHeight||0);
  const pr=(x,y,z)=>{v.set(x,y,-z).project(cam);return[(v.x+1)/2*r.width+r.left,(1-v.y)/2*r.height+r.top,v.z];};
  const out=[],dirs=[],hidden=new Set();
  const check=()=>{cam.updateMatrixWorld();const d=cam.getWorldDirection(new T3.Vector3());dirs.push([G.t,d.x,d.y,d.z]);
    for(const p of players)if(!p.rig.root.visible)hidden.add(p.role);
    for(const ro of ['H','dH']){const p=role(ro);if(!p||!p.rig.root.visible)continue;const f=pr(p.x,0,p.z),h=pr(p.x,1.75,p.z),hw=(f[1]-h[1])*.17;
      if(f[2]>=1||f[0]-hw<0||f[0]+hw>W0||h[1]<top||f[1]>bot)out.push(`${ro} bei ${G.t.toFixed(2)} s nicht ganz im Bild (${Math.round(f[0])}, ${Math.round(f[1])})`);}};
  check();for(let i=0;i<1200&&G.phase==='approach';i++){update(.05);if(G.phase==='approach')check();}
  cam.updateMatrixWorld();
  return{ap,active:!!(G.sc.camHi&&CP.hi>0),follows:!(G.sc.camHi&&CP.hi>0)&&!G.sc.camFix,out,dirs,hidden:[...hidden],T:G.sc.T,pl:players.map(p=>{const f=pr(p.x,0,p.z),h=pr(p.x,1.75,p.z);return[p.role,f[0],f[1],h[1]];})};
};
'''


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128


def ang(a, b):
    import math
    d = max(-1, min(1, a[1] * b[1] + a[2] * b[2] + a[3] * b[3]))
    return math.degrees(math.acos(d))


def judge(r, ref):
    # Ohne camHi (Querformat) bleibt die Kamera wie bisher hinter dir, die Sichtbarkeit prüfen dort andere Tests.
    out = r['out'] if r['active'] else []
    issues = list(out[:3])
    if len(out) > 3: issues.append(f"… {len(out)} Schritte")
    d = r['dirs']
    steps = [ang(d[i], d[i + 1]) for i in range(len(d) - 1)]
    if steps and max(steps) > MAX_STEP: issues.append(f'Kamera dreht {max(steps):.2f}° in 0,05 s')
    jerk = max((abs(steps[i + 1] - steps[i]) for i in range(len(steps) - 1)), default=0)
    if jerk > MAX_JERK: issues.append(f'Drehung springt um {jerk:.2f}° je Schritt')
    rest = [x for x in d if x[0] >= r['T'] - REST]
    # Ohne schräge und ohne feste Kamera (Querformat) folgt die normale Kamera dir und schwingt noch kurz nach
    if not r['follows'] and len(rest) > 1 and ang(rest[0], rest[-1]) > .05: issues.append(f'Kamera dreht in den letzten {REST} s noch {ang(rest[0], rest[-1]):.2f}°')
    dmax = max(max(abs(a[1] - b[1]), abs(a[2] - b[2]), abs(a[3] - b[3])) for a, b in zip(r['pl'], ref['pl']))
    if dmax > .5: issues.append(f'Entscheidungsbild weicht um {dmax:.1f} px ab')
    return issues, (max(steps) if steps else 0), dmax


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--three', required=True)
    ap.add_argument('--chrome')
    ap.add_argument('--size', default='320x568,390x844')
    ap.add_argument('--level', default='1,2,3')
    ap.add_argument('--seed', default='116,7')
    ap.add_argument('--club', action='store_true')
    ap.add_argument('--reduced-motion', action='store_true', help='Feste Kamera ohne Schwenk oder Zoom prüfen')
    a = ap.parse_args()
    three = pathlib.Path(a.three).read_bytes()
    jsm = pathlib.Path(a.three).resolve().parent.parent / 'examples' / 'jsm'
    srv = Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{srv.server_address[1]}/index.html?fx=0' + ('&halle=neu' if a.club else '')
    found = 0
    with sync_playwright() as p:
        b = p.chromium.launch(**launch_kw(a.chrome))
        for size in a.size.split(','):
            w, h = map(int, size.split('x'))
            mob = w < 900 or h < 500
            pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=mob, is_mobile=mob, service_workers='block')
            if a.reduced_motion:
                pg.emulate_media(reduced_motion='reduce')
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.add_init_script("try{localStorage.setItem('pgt_welcome','1');localStorage.setItem('pgt_voice','0');localStorage.setItem('pgt_mute','1')}catch(e){}")
            pg.route('**/three.min.js', lambda r: r.fulfill(body=three, content_type='application/javascript'))
            if jsm.is_dir():
                pg.route('https://cdn.jsdelivr.net/npm/three@0.149.0/examples/jsm/**', lambda r: r.fulfill(
                    path=jsm / r.request.url.split('examples/jsm/')[1], content_type='application/javascript'))
            pg.route('**/config.js', lambda r: r.abort())
            pg.goto(url, wait_until='domcontentloaded')
            pg.wait_for_function('window.__glb?.()', timeout=120000)
            if a.club:
                pg.wait_for_function('!!clubHall', timeout=120000)
                pg.evaluate('setClubHall(true)')
            pg.add_script_tag(content=PROBE)
            cases = pg.evaluate('([l,s])=>apCases(l,s)', [[int(x) for x in a.level.split(',')], [int(x) for x in a.seed.split(',')]])
            plans, worst, active = {}, [0, 0], 0
            for c in cases:
                ref = pg.evaluate('c=>apRun(c,true)', c)
                r = pg.evaluate('c=>apRun(c,false)', c)
                issues, st, dm = judge(r, ref)
                if a.reduced_motion and (r['ap'] or st > .01):
                    issues.append('Kamera bewegt sich trotz reduzierter Bewegung')
                worst = [max(worst[0], st), max(worst[1], dm)]
                active += r['active']
                key = (c['play'], c['mode'], c['level'], c['seed'])
                plans.setdefault(key, set()).add(json.dumps(r['ap'] and {k: round(v, 4) for k, v in r['ap'].items()}))
                if issues:
                    found += 1
                    print(size, f"{c['play']}:{c['variant']}:{c['mode']}:{c['level']}:{c['seed']}", '|', '; '.join(issues), flush=True)
            for key, s in plans.items():
                if len(s) > 1:
                    found += 1
                    print(size, ':'.join(map(str, key)), '| Anlaufführung hängt von der Variante ab:', ' / '.join(sorted(s)), flush=True)
            print(size, len(cases), f'Anläufe geprüft ({active} mit camHi), stärkste Drehung je Schritt {worst[0]:.2f}°, Abweichung im Entscheidungsbild höchstens {worst[1]:.2f} px', flush=True)
            for mode in [4, 5]:
                for play, variant in [('wbreak', 'drive'), ('ptrail', 'lay')]:
                    case = dict(mode=mode, level=3, play=play, variant=variant, seed=116)
                    hidden = pg.evaluate('c=>apRun(c,false).hidden', case)
                    if hidden:
                        found += 1
                        print(size, f'{play}:{variant}:{mode}', 'Figuren im Anlauf ausgeblendet:', ', '.join(hidden), flush=True)
            assert not errs, errs
            pg.close()
        b.close()
    print('Funde:', found)
    sys.exit(1 if found else 0)


if __name__ == '__main__':
    main()
