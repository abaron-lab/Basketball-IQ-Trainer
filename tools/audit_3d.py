"""Reproduzierbarer Szenendurchlauf mit den 3D-Modellen des Spiels."""

import argparse
import functools
import json
import threading
import time
from pathlib import Path
from urllib.parse import urlparse

from browser import launch_kw
from playwright.sync_api import sync_playwright
from smoke_test import ROOT, Quiet, Server


def setup(browser, port, args, query="", *, lite=True):
    p = browser.new_page(
        viewport={"width": args.width, "height": args.height}, service_workers="block"
    )
    p.on("pageerror", lambda e: print("JS:", e, flush=True))
    p.add_init_script("""const raf=requestAnimationFrame.bind(window);
        window.requestAnimationFrame=f=>f.name==='frame'?(BOOT.open||openMenu(),0):raf(f);
        localStorage.setItem('pgt_voice','0');localStorage.setItem('pgt_mute','1');""")

    def route(r):
        u = urlparse(r.request.url)
        if u.path.endswith("/config.js"):
            return r.fulfill(
                body="window.ONLINE_CONFIG=null", content_type="application/javascript"
            )
        if u.hostname == "127.0.0.1":
            return r.continue_()
        if u.hostname == "cdn.jsdelivr.net" and u.path.startswith(
            "/npm/three@0.149.0/"
        ):
            f = args.three / u.path.split("/npm/three@0.149.0/")[1]
            return r.fulfill(path=f, content_type="application/javascript")
        r.abort()

    p.route("**/*", route)
    effects = "lite&fx=0" if lite else "fx=1"
    p.goto(
        f"http://127.0.0.1:{port}/index.html?{effects}&halle=neu{query}",
        wait_until="domcontentloaded",
    )
    p.wait_for_function(
        "window.__glb?.() && clubHall && window.__cordNet()" + ("" if lite else " && FX.on"), timeout=45000
    )
    p.add_script_tag(path=Path(__file__).with_suffix(".js"))
    p.evaluate("warmGL=()=>{};setClubHall(true)")
    return p


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--three", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--chrome")
    parser.add_argument("--width", type=int, default=390)
    parser.add_argument("--height", type=int, default=844)
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    with (
        Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT)) as srv,
        sync_playwright() as pw,
    ):
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        b = pw.chromium.launch(**launch_kw(args.chrome))
        p = setup(b, srv.server_port, args)
        cases = p.evaluate("auditCases()")
        (args.out / "manifest.json").write_text(
            json.dumps(
                {
                    "browser": b.version,
                    "expected": len(cases),
                    "step": 0.05,
                    "seed": 116,
                }
            )
        )
        print(b.version, len(cases), flush=True)
        start = time.monotonic()
        with (args.out / "cases.jsonl").open("w") as f:
            for i, c in enumerate(cases):
                try:
                    row = p.evaluate("c=>auditRun(c)", c)
                except Exception as exc:
                    raise RuntimeError(f"Fehler in {c}") from exc
                print(json.dumps(row, ensure_ascii=False), file=f, flush=True)
                if i % 50 == 0:
                    print(i, c, round(time.monotonic() - start, 1), flush=True)
        b.close()


if __name__ == "__main__":
    main()
