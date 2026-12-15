"""Erzeugt einen prüfbaren CSV-Index und eine lokale Galerie aus den Messdaten."""

import argparse
import base64
import csv
import json
import math
import statistics
from pathlib import Path


def summarize(root):
    data = [
        json.loads(line) for line in (root / "cases.jsonl").read_text().splitlines()
    ]
    keys = {(r["play"], r["variant"], r["level"], r["mode"]) for r in data}
    manifest = json.loads((root / "manifest.json").read_text())
    if (
        not data
        or len(data) != manifest["expected"]
        or len(keys) != len(data)
        or not all(0 < r["stop"] < r["frames"] for r in data)
    ):
        raise ValueError("Unvollständige oder doppelte Fälle")
    with (root / "index.csv").open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(
            [
                "play",
                "variant",
                "level",
                "mode",
                "seed",
                "answer",
                "stop_frame",
                "frames",
                "min_distance_m",
                "foot_marker_m",
                "role",
                "frame",
                "catches",
                "max_palm_distance_m",
                "outside",
            ]
        )
        for r in data:
            writer.writerow(
                [
                    r["play"],
                    r["variant"],
                    r["level"],
                    r["mode"],
                    r["seed"],
                    r["answer"],
                    r["stop"],
                    r["frames"],
                    round(r["closest"]["m"], 4),
                    round(r["slide"]["m"], 4),
                    r["slide"].get("role"),
                    r["slide"].get("frame"),
                    r["catches"],
                    round(r["catchGap"]["m"], 4) if r["catches"] else "",
                    " ".join(r["offscreen"]),
                ]
            )
    camera = json.loads((root / "camera-check.json").read_text())
    if len(camera) != 32:
        raise ValueError("Kamerastichprobe unvollständig")

    def outside(w):
        rows = [r for r in camera if r["width"] == w]
        return f"{sum(not 0 <= r['x'] < w for r in rows)} von {len(rows)}"

    stats = {
        "cases": len(keys),
        "plays": len({r["play"] for r in data}),
        "frames": sum(r["frames"] for r in data),
        "offscreen": sum(bool(r["offscreen"]) for r in data),
        "min_distance": min(r["closest"]["m"] for r in data),
        "foot_flags": sum(r["slide"]["m"] > 0.30 for r in data),
        "catches": sum(r["catches"] for r in data),
        "max_palm": max(r["catchGap"]["m"] for r in data),
        "portrait": outside(390),
        "landscape": outside(844),
    }
    if (root / "timing.json").exists():
        t = json.loads((root / "timing.json").read_text())
        stats.update(
            gpu=t["gpu"],
            median_ms=statistics.median(t["frames"]),
            max_ms=max(t["frames"]),
            p95_ms=sorted(t["frames"])[math.ceil(0.95 * len(t["frames"])) - 1],
        )
    (root / "summary.json").write_text(json.dumps(stats, indent=2))
    print(stats)
    return stats


def gallery(root, stats):
    blocks = []

    def group(title, note, files):
        figures = []
        for name, label in files:
            raw = base64.b64encode((root / (name + ".png")).read_bytes()).decode(
                "ascii"
            )
            figures.append(
                f'<figure><img alt="{label}" src="data:image/png;base64,{raw}"><figcaption>{label}</figcaption></figure>'
            )
        blocks.append(
            f"<section><h2>{title}</h2><p>{note}</p><div>{''.join(figures)}</div></section>"
        )

    group(
        "01 · Mitspieler in Not",
        f"Wie gut ist der Aufbauspieler links zu erkennen? Bei vier Startwerten, zwei Teamgrößen und zwei Varianten liegt die Ballmitte im Hochformat in {stats['portrait']} Fällen seitlich außerhalb des Bildes, im Querformat in {stats['landscape']}.",
        [
            ("whelp-come-390", "Zum Ball kommen · Hochformat"),
            ("whelp-come-844", "Zum Ball kommen · Querformat"),
        ],
    )
    group(
        "02 · Nach dem Ballgewinn",
        "Verfolge die Hände und den Ball des Spielers mit dem gelben Ring. Die Zeit bezieht sich auf den Spielverlauf nach der Entscheidung.",
        [
            ("steal-" + str(s["frame"]), f"{s['t']:.2f} s".replace(".", ","))
            for s in json.loads((root / "steal.json").read_text())
        ],
    )
    video = root / "Ballgewinn.mp4"
    if video.exists():
        src = base64.b64encode(video.read_bytes()).decode("ascii")
        blocks.append(
            f'<section><h2>Ballgewinn in Zeitlupe</h2><p>Der Ball gehört weiter der Figur mit dem gelben Ring. Sie hebt beide Arme zum Jubeln und bewegt sich dabei weiter.</p><video controls muted playsinline style="max-height:68vh;max-width:100%" src="data:video/mp4;base64,{src}"></video></section>'
        )
    for tag, label in [
        ("backdoor-cut", "Backdoor-Cut"),
        ("dkick-kickL", "Durchbruch und Pass nach links"),
        ("dpass-post", "Passweg am Brett"),
        ("cpost-helpW", "Doppeln am Brett"),
        ("top-sag", "Freier Wurf"),
        ("swing-gap", "Ball umkehren"),
    ]:
        info = json.loads((root / (tag + ".json")).read_text())
        spec = info["spec"]
        hall = "Arena" if info["shots"][0]["hall"] == "arena" else "Vereinshalle"
        group(
            label,
            f"{hall} · {spec['mode']} gegen {spec['mode']} · Stufe {spec['level']} · {tag}",
            [
                (tag + "-" + k, title)
                for k, title in [
                    ("approach", "Anlauf"),
                    ("decide", "Entscheidung"),
                    ("outcome", "Fortsetzung"),
                ]
            ],
        )
    for play, title in [
        ("whelp-busy", "Hilfe durch den Center"),
        ("rimrun-run", "Sprint zum Korb"),
        ("p3on1-lay", "Überzahl"),
        ("ptrail-lay", "Nachrücken"),
    ]:
        group(
            title,
            {
                "whelp-busy": "Der Center geht zum Ball. Ist er als Helfer zu erkennen?",
                "rimrun-run": "Beachte den Abstand des Aufbauspielers zur linken Bildkante.",
                "p3on1-lay": "Im Hochformat liegt das Passziel 3 auf dem eigenen Spieler.",
                "ptrail-lay": "Im Hochformat steht die 5 links unten ohne sichtbaren Mitspieler.",
            }[play],
            [(play + "-390", "Hochformat"), (play + "-844", "Querformat")],
        )
    html = """<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Basketball IQ Trainer · 3D-Audit</title>
<style>
*{box-sizing:border-box}body{background:#0b1528;color:#f6f7fa;font:16px/1.5 system-ui;margin:auto;max-width:1220px;padding:4vw}
h1,h2{line-height:1.15;margin:0}h1{font-size:clamp(34px,5vw,66px);letter-spacing:-.04em}small{color:#ffcb54;letter-spacing:.13em;font-weight:800}
section{padding:32px 0;border-top:1px solid #354258}p,figcaption{color:#bacbe2}p{max-width:76ch}div{display:flex;gap:12px;flex-wrap:wrap;align-items:center}
figure{margin:0;flex:1 1 173px}figure:has(img[src]){min-width:0}img{width:100%;max-height:590px;object-fit:contain;display:block;cursor:zoom-in}
figcaption{text-align:center;margin-top:8px;font-size:14px}dialog{border:none;background:#111e33;padding:10px;max-width:96vw;color:white}
dialog::backdrop{background:#000c}dialog img{max-height:86vh;max-width:92vw;cursor:zoom-out}
@media(max-width:600px){div{display:block}figure{margin:20px auto}}
</style><body><small>BASKETBALL IQ TRAINER &nbsp; / &nbsp; #116</small>
<h1>3D-Spielzüge im Vergleich</h1><p>Aufnahmen aus Chromium mit den regulären 3D-Figuren, reduzierten Grafikeffekten und Startwert 116. Tippe auf ein Bild, um es zu vergrößern. Punkte und Timer hängen von der Aufnahmezeit ab.</p>"""
    html += (
        "".join(blocks)
        + """<dialog aria-label="Detailansicht"><img alt=""><figcaption></figcaption></dialog>
<script>
const modal=document.querySelector('dialog');
for(const image of document.querySelectorAll('figure img')){
  image.onload=()=>{if(image.naturalWidth>image.naturalHeight)image.parentElement.style.flexGrow=2};
  if(image.complete)image.onload();
  image.tabIndex=0;
  image.onclick=()=>{modal.firstElementChild.src=image.src;modal.firstElementChild.alt=image.alt;
    modal.lastElementChild.textContent=image.alt+' · Zum Schließen tippen';modal.showModal()};
  image.onkeydown=e=>{if(e.key==='Enter')image.click()};
}
modal.onclick=()=>modal.close();
</script></body></html>"""
    )
    (root / "Galerie.html").write_text(html, encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    gallery(args.out, summarize(args.out))
