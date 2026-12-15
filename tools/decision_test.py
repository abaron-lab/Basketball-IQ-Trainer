"""Regression cases for #118 and #117. Run with --gpu from the repo root."""
import functools
import threading
from pathlib import Path
from types import SimpleNamespace
from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

CHECK = """spec=>{
  auditStart(spec);
  for(let n=0;n<400&&G.phase==='approach';n++)update(1/60);
  if(G.phase!=='decide')throw Error('Kein Stopp');
  cam.updateMatrixWorld();
  const fail=[],bottom=$('bottom').getBoundingClientRect().top;
  function check(name,v){
    v.project(cam);
    const x=(1+v.x)*W/2,y=(1-v.y)*H/2;
    if(!(x>=0&&x<W&&y>=55&&y<bottom&&Math.abs(v.z)<1))fail.push([name,x,y]);
  }
  check('Ball',ballMesh.position.clone());
  for(const p of players){
    if(p!==Hd&&!p.sel&&p!==ball.owner&&!G.sc.rel?.includes(p.role)&&p.role!==G.sc.helper)continue;
    if(!p.rig.root.visible)fail.push([p.role,'hidden']);
    check(p.role,V(p.x,1.1,p.z));
  }
  for(const b of bubbles)if(b.el.getBoundingClientRect().bottom>bottom)fail.push(['tag',b.p.role]);
  return fail;
}"""
STEAL = """spec=>{
  auditStart(spec);
  let caught=false;
  for(let n=0;n<800&&G.phase!=='feedback';n++){
    if(G.phase==='decide')resolve(G.sc.ans);
    update(1/60);
    for(const p of players)if(p.act?.k==='cheer'&&p.pt<p.path.at(-1)[0]&&p.spd>1)
      throw Error('Jubel im Lauf '+p.role);
    if(ball.owner===Hd){
      caught=true;
      if(Hd.act?.k==='cheer'||Hd.rig.cur.ck)throw Error('Jubel am Ball');
    }
  }
  return caught;
}"""
with Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT)) as srv, sync_playwright() as pw:
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(**launch_kw())
    page = setup(browser, srv.server_port, SimpleNamespace(width=390,height=844,three=Path('package')))
    cases = page.evaluate("auditCases()")
    failures = []
    count = 0
    for w,h,bar in [(390,844,0),(844,390,0),(375,667,0),(390,664,100)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate("h=>cv.style.height=h+'px'",h+bar)
        for case in cases:
            if case['play']+'/'+case['variant'] not in (
                'whelp/come','whelp/busy','p3on1/lay','ptrail/lay','rimrun/run','rimrun/back'):
                continue
            count += 1
            issues = page.evaluate(CHECK,case)
            if issues:
                failures.append((w,h,case,issues))
        print(w,h,count,len(failures),flush=True)
    for play,variant in [('dpass','post'),('dtwo','early'),('dinb','cut')]:
        for mode in [4,5]:
            caught = page.evaluate(STEAL,dict(play=play,variant=variant,mode=mode,seed=116,level=1))
            print(play,mode,'Ballgewinn',caught)
            assert caught == (play!='dtwo')
    browser.close()
    assert not failures, failures[:8]
