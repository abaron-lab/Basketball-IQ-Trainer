"""Aufnahmen aus beiden Hallen und Messung der Bildzeiten im Browser."""

import argparse
import functools
import json
import threading
from pathlib import Path

from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

REFS = [
    ("dpass", "post", 4, 1, True),
    ("dkick", "kickL", 5, 2, False),
    ("backdoor", "cut", 4, 2, True),
    ("top", "sag", 5, 3, False),
    ("cpost", "helpW", 4, 1, True),
    ("swing", "gap", 5, 3, True),
]
TIMING = """async count=>{
  const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  const frames=[];
  let prev;
  for(let n=0;n<count+6;n++){
    await new Promise(resolve=>requestAnimationFrame(resolve));
    const now=performance.now();
    if(n>=6)frames.push(now-prev);
    prev=now;
    update(1/60);
    draw(1/60);
  }
  return {gpu,frames,canvas:[cv.width,cv.height],settings:__perf()};
}"""


def capture(p, args):
    for play, variant, mode, level, club in REFS:
        spec = {
            "mode": mode,
            "play": play,
            "variant": variant,
            "level": level,
            "seed": 116,
        }
        tag = f"{play}-{variant}"
        p.set_viewport_size(
            {"width": 390 if club else 844, "height": 844 if club else 390}
        )
        p.evaluate("c=>setClubHall(c)", club)
        p.evaluate(
            """s=>{
          if(!PLAYS[s.play].vars(s.mode,s.level).includes(s.variant))throw Error(s.variant);
          auditStart(s);
        }""",
            spec,
        )
        shots = []
        for phase in ("approach", "decide", "outcome"):
            data = p.evaluate(
                """phase=>{
                if(phase==='outcome')resolve(G.sc.ans);
                for(let n=0;n<200;n++){
                  if(phase==='decide'?G.phase==='decide':G.t>=(phase==='approach'?G.sc.T*.6:.55))break;
                  update(.05);
                }
                if(G.phase!==phase)throw Error(G.phase+' statt '+phase);
                draw(.05);
                return {phase,t:G.t,answer:G.sc.ans,camera:cam.position.toArray(),hall:clubHallVisible?'club':'arena',
                  players:players.map(p=>[p.role,p.num,p.x,p.z]),ball:[ball.x,ball.y,ball.z]};
            }""",
                phase,
            )
            shots.append(data)
            p.screenshot(path=args.out / f"{tag}-{phase}.png", animations="disabled")
        print(tag, shots[1]["answer"], flush=True)
        (args.out / f"{tag}.json").write_text(
            json.dumps({"spec": spec, "shots": shots}, indent=2)
        )


def details(p, args):
    for play, variant, focus in [
        ("dpass", "post", "H"),
        ("dtwo", "early", "dB"),
        ("top", "drive", "H"),
    ]:
        spec = {
            "mode": 4,
            "play": play,
            "variant": variant,
            "level": 1,
            "seed": 116,
            "focus": focus,
        }
        for hz in [20, 60]:
            samples = p.evaluate("auditTrace", {"spec": spec, "hz": hz})
            (args.out / f"{play}-{hz}.json").write_text(
                json.dumps({"spec": spec, "hz": hz, "samples": samples})
            )
            print(play, hz, len(samples), flush=True)
    for w, h in [(390, 844), (844, 390)]:
        p.set_viewport_size({"width": w, "height": h})
        for play, variant in [
            ("whelp", "come"),
            ("whelp", "busy"),
            ("rimrun", "run"),
            ("p3on1", "lay"),
            ("ptrail", "lay"),
        ]:
            spec = {
                "mode": 4,
                "play": play,
                "variant": variant,
                "level": 1,
                "seed": 116,
            }
            row = p.evaluate(
                """spec=>{
              auditStart(spec);
              for(let n=0;G.phase==='approach'&&n<200;n++)update(.05);
              if(G.phase!=='decide')throw Error(G.phase);
              draw(.05);
              function project(v){
                v.project(cam);
                return [Math.round(W*(1+v.x)/2),Math.round(H*(1-v.y)/2)];
              }
              return {spec,answer:G.sc.ans,owner:ball.owner?.role,ball:project(ballMesh.position.clone()),
                  bottom:$('bottom').getBoundingClientRect().top,
                  players:players.map(p=>[p.role,...project(V(p.x,1.1,p.z)),p.sel])};
            }""",
                spec,
            )
            tag = f"{play}-{variant}-{w}"
            (args.out / f"{tag}.json").write_text(json.dumps(row, indent=2))
            print(tag, row["owner"], row["ball"], flush=True)
            p.screenshot(path=args.out / f"{tag}.png", animations="disabled")


def probe(p, args):
    """Prüft die kritischen Spielsituationen unabhängig vom ersten Zufallswert."""
    rows = []
    for w, h in [(390, 844), (844, 390)]:
        p.set_viewport_size({"width": w, "height": h})
        for mode in [4, 5]:
            for seed in [1, 17, 116, 4173]:
                for variant in ["come", "busy"]:
                    spec = {
                        "play": "whelp",
                        "variant": variant,
                        "level": 1,
                        "mode": mode,
                        "seed": seed,
                    }
                    data = p.evaluate(
                        """s=>{
                        auditStart(s);
                        for(let i=0;i<400 && G.phase==='approach';i++)update(1/60);
                        if(G.phase!=='decide'||ball.owner!==role('PG'))throw Error('Aufbau fehlt');
                        cam.updateMatrixWorld();
                        const v=ballMesh.position.clone().project(cam);
                        return {width:W,height:H,x:W*(1+v.x)/2,y:H*(1-v.y)/2,
                                bottom:$('bottom').getBoundingClientRect().top};
                    }""",
                        spec,
                    )
                    rows.append(dict(**spec, **data))
        print(w, len(rows), flush=True)
    (args.out / "camera-check.json").write_text(json.dumps(rows, indent=2))
    p.set_viewport_size({"width": 390, "height": 844})
    p.evaluate(
        """()=>auditStart({play:'dpass',variant:'post',level:1,mode:4,seed:116})"""
    )
    trace = []
    for i in [278, 303, 324, 345, 365]:
        data = p.evaluate(
            """([start,end])=>{
            for(let k=start;k<end;k++){
              if(G.phase==='decide')resolve(G.sc.ans);
              update(1/60);
            }
            draw(.016);
            const palm=Math.min(...Hd.rig.arms.map(a=>a.palm.getWorldPosition(new T3.Vector3()).distanceTo(ballMesh.position)));
            return {frame:end,t:G.t,x:Hd.x,z:Hd.z,action:Hd.act?.k,holder:ball.owner?.role,
                    clip:Hd.rig.cur.ck,palm,ball:ballMesh.position.toArray()};
        }""",
            [trace[-1]["frame"] if trace else 0, i],
        )
        trace.append(data)
        print(data, flush=True)
        p.screenshot(path=args.out / f"steal-{i}.png", animations="disabled")
    (args.out / "steal.json").write_text(json.dumps(trace, indent=2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--three", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--chrome")
    parser.add_argument(
        "--timing",
        type=int,
        default=0,
        help="Nur Bildzeiten messen (Anzahl der Intervalle im Anlauf)",
    )
    parser.add_argument("--headed", action="store_true")
    parser.add_argument("--details", action="store_true")
    parser.add_argument("--probe", action="store_true")
    args = parser.parse_args()
    args.width, args.height = 390, 844
    args.out.mkdir(exist_ok=True, parents=True)
    with (
        Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT)) as srv,
        sync_playwright() as pw,
    ):
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        b = pw.chromium.launch(headless=not args.headed, **launch_kw(args.chrome))
        p = setup(b, srv.server_port, args)
        if args.timing:
            if not 1 <= args.timing <= 160:
                parser.error("Für den Anlauf 1 bis 160 Intervalle wählen.")
            p.evaluate(
                "()=>auditStart({play:'dpass',variant:'post',level:1,mode:4,seed:116})"
            )
            result = p.evaluate(TIMING, args.timing)
            result.update(browser=b.version, headed=args.headed)
            print(result, flush=True)
            (args.out / "timing.json").write_text(json.dumps(result, indent=2))
        elif args.probe:
            probe(p, args)
        elif args.details:
            details(p, args)
        else:
            capture(p, args)
        b.close()


if __name__ == "__main__":
    main()
