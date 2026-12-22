"""Schilder und Laufwege im Entscheidungsbild: Verdecken sie, wonach gefragt wird?

Baut jede Szene (alle Spielzüge und Varianten, 4 gegen 4 und 5 gegen 5) bis zum Entscheidungsmoment auf und misst
in Bildschirmkoordinaten:
- Schild verdeckt einen wichtigen Spieler (du, Ballführer, Helfer, dH/M/B, Verteidiger der Anspielstationen) zu mehr
  als 40 % (eigenes Pass-Schild bzw. „DU“ über dem eigenen Kopf ausgenommen) oder den Ball,
- Schilder überlappen sich oder liegen außerhalb des Bildes,
- ein Laufweg-Pfeil (blau/orange bzw. lila in der Abwehr) liegt zu mehr als einem Drittel außerhalb des Bildes,
- ein fremdes Schild verdeckt die Schaftmitte oder ein Tipp auf die sichtbare Mitte wählt einen anderen Pfeil,
- ein Pass-Schild steht mehr als eine Körperhöhe über seinem Mitspieler (oder seitlich daneben) bzw. ein Laufweg-/
  Positionsschild mehr als 40 px von seiner Pfeilspitze, ohne dass eine Linie (`.tagLead`) die Zuordnung zeigt,
- Ein Schild liegt an deinen Füßen oder die Schilder verdecken zusammen mehr als 30 % des gelben Rings.
Bekannte, gewollte Fälle: Der geschlagene Verteidiger im Schnellangriff steht hinter dir außerhalb des Bildes; das zählt
hier nicht. Exit-Code 1 bei Funden.

  python3 tools/tag_test.py --three package/build/three.min.js --size 390x844,844x390 [--level 3] [--seed 116] [--gpu]
"""
import argparse, functools, http.server, json, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from browser import launch_kw

ROOT = pathlib.Path(__file__).resolve().parent.parent

PROBE = r'''
window.tagStart=({mode,level,play,variant,seed})=>{
  for(const id of ['welcome','menu','feedback','summary','unlock','who'])$(id)?.classList.add('hidden');
  for(const id of ['hud','bottom'])$(id).classList.remove('hidden');
  PROFILE.age=mode===4?'U10':'U12';showAge(PROFILE.age);
  Object.assign(G,{pos:PLAYS[play].pos,level,round:1,rounds:5,results:[],score:0,streak:0,win:WIN[level-1],noLimit:true,replay:false,quiz:null});
  Math.random=mulberry(seed+1);G.sc=buildScenario(seed,play,variant);G.sc.chainWanted=false;beginApproach();
  for(let i=0;i<1200&&G.phase!=='decide';i++)update(.05);draw(.03);
};
window.tagMeasure=()=>{
  cam.updateMatrixWorld();const r=cv.getBoundingClientRect(),v=new T3.Vector3(),W0=innerWidth,H0=innerHeight;
  const pr=(x,y,z)=>{v.set(x,y,-z).project(cam);return[(v.x+1)/2*r.width+r.left,(1-v.y)/2*r.height+r.top];};
  const sc=G.sc,key=new Set(['H',ball.owner?.role,sc.helper,'dH','M','B',sc.ballAt].filter(Boolean));
  passers().forEach(p=>{key.add(p.role);if(GUARD[p.role])key.add(GUARD[p.role].role);});
  const area=b=>Math.max(0,b[2]-b[0])*Math.max(0,b[3]-b[1]);
  const inter=(a,b)=>[Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])];
  const tags=[...document.querySelectorAll('#tags .tag,.standOption,#meTag:not(.hidden)')].filter(e=>e.offsetParent!==null||e.id==='meTag')
    .flatMap(e=>(e.id==='meTag'?[e.firstElementChild]:e.classList.contains('hoopT')?[...e.children].filter(q=>q.offsetWidth&&!q.classList.contains('tagLead')):[e])
      .map(q=>{const b=q.getBoundingClientRect();return{c:e.dataset.c||'DU',see:q.classList.contains('hring'),r:[b.left,b.top,b.right,b.bottom]};}));
  // Der Korb-Ring (.hring) ist innen durchsichtig: Er verdeckt weder Ball noch Spieler, darf aber kein anderes Schild berühren.
  const solid=tags.filter(t=>!t.see);
  const issues=[];
  players.forEach(p=>{if(!key.has(p.role)||!p.rig.root.visible)return;
    const f=pr(p.x,0,p.z),h=pr(p.x,1.75,p.z),hw=(f[1]-h[1])*.17,body=[f[0]-hw,h[1]+(f[1]-h[1])*.12,f[0]+hw,f[1]];
    if(f[0]<0||f[0]>W0||f[1]<0||f[1]>H0)return;
    solid.forEach(t=>{const own=t.c==='pass:'+p.role||(t.c==='DU'&&p===Hd),a=area(inter(body,t.r))/Math.max(1,area(body));
      if(a>(own?.5:.4))issues.push(`${t.c} verdeckt ${p.role} zu ${Math.round(a*100)} %`);});});
  {const b=pr(ball.x,ball.y,ball.z),bb=[b[0]-8,b[1]-8,b[0]+8,b[1]+8];solid.forEach(t=>{if(area(inter(bb,t.r))>40)issues.push(`${t.c} verdeckt den Ball`);});}
  tags.forEach((a,i)=>tags.slice(i+1).forEach(b=>{if(a.c!==b.c&&area(inter(a.r,b.r))>30)issues.push(`${a.c} und ${b.c} überlappen`);}));
  tags.forEach(t=>{if(t.r[0]<-1||t.r[2]>W0+1||t.r[3]>H0+1||t.r[1]<0)issues.push(`${t.c} außerhalb des Bildes`);});
  // Zuordnung: weit weg nur mit Linie (tagLead in js/ui.js)
  document.querySelectorAll('#tags .tag').forEach(e=>{const b=e.getBoundingClientRect(),c=e.dataset.c||'';if(!b.width||e.classList.contains('center'))return;
    const line=!!e.querySelector('.tagLead:not([hidden])');
    if(c.startsWith('pass:')){const p=role(c.slice(5));if(!p)return;const f=pr(p.x,0,p.z),h=pr(p.x,1.75,p.z),ph=f[1]-h[1];
      const far=h[1]-b.bottom>ph||Math.max(0,b.left-f[0],f[0]-b.right)>20;if(far&&!line)issues.push(`${c} weit weg ohne Linie`);}
    else{const a=defenseArrows.find(q=>q.choice===c);if(!a)return;const t=a.shaft.at(-1),s=pr(t.x,ARROW_Y,t.y);
      const d=Math.hypot(Math.max(0,b.left-s[0],s[0]-b.right),Math.max(0,b.top-s[1],s[1]-b.bottom));if(d>40&&!line)issues.push(`${c} ${Math.round(d)} px von der Pfeilspitze ohne Linie`);}});
  // Ein kurzes Pfeilziel kann genau unter den Füßen liegen (dinb:cut im Querformat).
  const [fx,fy]=pr(Hd.x,0,Hd.z);
  for(const t of tags)if(area(inter([fx-6,fy-4,fx+6,fy+4],t.r))>0)issues.push(`${t.c} liegt direkt an deinen Füßen`);
  {const q=[pr(Hd.x-.7,0,Hd.z),pr(Hd.x+.7,0,Hd.z),pr(Hd.x,0,Hd.z-.7),pr(Hd.x,0,Hd.z+.7)],ring=[Math.min(q[0][0],q[1][0]),Math.min(q[2][1],q[3][1]),Math.max(q[0][0],q[1][0]),Math.max(q[2][1],q[3][1])];
    const cov=tags.reduce((s,t)=>s+area(inter(ring,t.r)),0)/Math.max(1,area(ring));if(cov>.3)issues.push(`Schilder verdecken deinen Ring zu ${Math.round(cov*100)} %`);}
  defenseArrows.forEach(a=>{const pts=a.shaft.map(q=>pr(q.x,ARROW_Y,q.y)),out=pts.filter(q=>q[0]<0||q[0]>W0||q[1]<0||q[1]>H0).length;
    if(out>pts.length/3)issues.push(`Pfeil ${a.choice} außerhalb des Bildes`);});
  // Antippen der sichtbaren Schaftmitte (Touch) muss genau diesen Pfeil wählen (dpick:wing: Schaft C traf A)
  defenseArrows.forEach(a=>{const q=a.shaft[Math.floor(a.shaft.length/2)],s=projectArrowPoint(q,r);
    // wrun/run: Ein fremdes Schild über der Schaftmitte würde den bisherigen Canvas-Test überspringen.
    const x=Math.round(s.x),y=Math.round(s.y);
    for(const t of tags){
      if(t.c==='DU'||t.c===a.choice)continue;
      const [l,top,right,bottom]=t.r,radius=(bottom-top)/2;
      if(Math.hypot(x-clamp(x,l+radius,right-radius),y-top-radius)<=radius)
        issues.push(`${t.c} verdeckt Schaftmitte von ${a.choice}`);
    }
    if(s.x<0||s.x>W0||s.y<0||s.y>H0||document.elementFromPoint(s.x,s.y)!==cv)return;
    const hit=defenseArrowAt(s.x,s.y,r,22);if(hit!==a.choice)issues.push(`Tipp auf Schaft ${a.choice} wählt ${hit}`);});
  return issues;
};
window.tagCases=(level,seed)=>{const o=[];for(const mode of [4,5])for(const [play,p] of Object.entries(PLAYS))
  for(const variant of new Set(p.vars(mode,level)))o.push({mode,level,play,variant,seed});return o;};
'''


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # sonst setzt der Server beim Laden der vielen Skripte gelegentlich Verbindungen zurück


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--three', required=True)
    ap.add_argument('--chrome')
    ap.add_argument('--size', default='390x844,844x390')
    ap.add_argument('--level', type=int, default=3)
    ap.add_argument('--seed', type=int, default=116)
    a = ap.parse_args()
    three = pathlib.Path(a.three).read_bytes()
    jsm = pathlib.Path(a.three).resolve().parent.parent / 'examples' / 'jsm'
    srv = Server(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{srv.server_address[1]}/index.html?fx=0'
    found = 0
    with sync_playwright() as p:
        b = p.chromium.launch(**launch_kw(a.chrome))
        for size in a.size.split(','):
            w, h = map(int, size.split('x'))
            mob = w < 900 or h < 500
            pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=mob, is_mobile=mob, service_workers='block')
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
            pg.add_script_tag(content=PROBE)
            cases = pg.evaluate('([l,s])=>tagCases(l,s)', [a.level, a.seed])
            for c in cases:
                pg.evaluate('c=>tagStart(c)', c)
                pg.wait_for_timeout(120)  # Schilder werden im nächsten Bild gesetzt
                issues = pg.evaluate('tagMeasure()')
                if issues:
                    found += 1
                    print(size, f"{c['play']}:{c['variant']} {c['mode']}v{c['mode']}", '|', '; '.join(issues), flush=True)
            print(size, len(cases), 'Szenen geprüft', flush=True)
            assert not errs, errs
            pg.close()
        b.close()
    print('Funde:', found)
    sys.exit(1 if found else 0)


if __name__ == '__main__':
    main()
