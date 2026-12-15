"""Gleicht den gespeicherten Variantenkatalog mit dem Spiel ab und wiederholt Stichproben."""

import argparse
import functools
import json
import threading
from pathlib import Path

from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright


def verify(p, args):
    cases = p.evaluate("auditCases()")
    data = [
        json.loads(line) for line in (args.out / "cases.jsonl").read_text().splitlines()
    ]
    if len(data) != len(cases) or not all(
        all(row[k] == v for k, v in c.items()) for c, row in zip(cases, data)
    ):
        raise ValueError("Die gespeicherten Kombinationen passen nicht zum Spiel.")
    checked = []
    for i, (c, row) in enumerate(zip(cases, data)):
        if i % 100 and not (
            c["mode"] == 4
            and c["level"] == 1
            and (row["offscreen"] or c["play"] in ("dpass", "dtwo"))
        ):
            continue
        # faceP liest im ersten Schritt die letzte Ballposition der Vorrunde.
        if i and checked[-1]["index"] != i - 1:
            p.evaluate("c=>auditRun(c)", cases[i - 1])
        new = p.evaluate("c=>auditRun(c)", c)
        diff = {k: [row[k], new[k]] for k in row if row[k] != new[k]}
        print(i, c["play"], c["variant"], list(diff), flush=True)
        checked.append({"index": i, "spec": c, "differences": diff})
    (args.out / "verification.json").write_text(json.dumps(checked, indent=2))
    # Die Fußmarke ist ein Hinweis, kein stabiler Zustandswert. Alle
    # Abweichungen dokumentieren, auch Rundungsfehler bei der Handdistanz.
    for r in checked:
        for key, (before, after) in r["differences"].items():
            if key == "slide":
                continue
            if key == "catchGap" and abs(before["m"] - after["m"]) < 1e-6:
                continue
            raise ValueError(f"Abweichung in {r['spec']} bei {key}")
    print(f"{len(data)} Einträge abgeglichen, {len(checked)} Szenen wiederholt.")
    manifest = args.out / "manifest.json"
    if not manifest.exists():
        manifest.write_text(
            json.dumps(
                {
                    "expected": len(cases),
                    "seed": 116,
                    "step": 0.05,
                    "verification_browser": p.context.browser.version,
                    "source": "Katalog gegen auditCases() geprüft, Manifest rekonstruiert",
                }
            )
        )


def record(p, args):
    """Zwei Sekunden ab Frame 252, jeder vierte Schritt bei 60 Hz."""
    import subprocess
    import tempfile

    with tempfile.TemporaryDirectory() as tmp:
        p.evaluate("""()=>{
            auditStart({play:'dpass',variant:'post',mode:4,level:1,seed:116});
            window.advanceAudit=n=>{
                for(let i=0;i<n;i++){
                    if(G.phase==='decide')resolve(G.sc.ans);
                    update(1/60);
                }
                draw(1/60);
            };
        }""")
        for i in range(30):
            p.evaluate("advanceAudit", 252 if i == 0 else 4)
            p.screenshot(path=Path(tmp) / f"{i:02}.png", animations="disabled")
        subprocess.run(
            [
                "ffmpeg",
                "-v",
                "error",
                "-y",
                "-framerate",
                "15/2",
                "-i",
                tmp + "/%02d.png",
                "-c:v",
                "libx264",
                "-crf",
                "16",
                "-pix_fmt",
                "yuv420p",
                "-movflags",
                "+faststart",
                str(args.out / "Ballgewinn.mp4"),
            ],
            check=True,
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--three", type=Path, required=True)
    parser.add_argument("--chrome")
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--video", action="store_true")
    args = parser.parse_args()
    args.width, args.height = 390, 844
    with (
        Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT)) as srv,
        sync_playwright() as pw,
    ):
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        b = pw.chromium.launch(**launch_kw(args.chrome))
        p = setup(b, srv.server_port, args)
        if args.video:
            record(p, args)
        else:
            verify(p, args)
        b.close()
