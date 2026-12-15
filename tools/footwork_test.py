"""Startbewegung bei 60 Hz und optional die auffälligen Fälle eines vollständigen Audits."""
import argparse
import functools
import json
import statistics
import threading
from pathlib import Path

from audit_3d import ROOT, Quiet, Server, launch_kw, setup
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--root', type=Path, default=ROOT)
parser.add_argument('--audit', type=Path, help='cases.jsonl aus audit_3d.py')
args = parser.parse_args()
args.width, args.height, args.three = 390, 844, ROOT / 'package'


def summarize(rows):
    distances = [r['slide']['m'] for r in rows]
    print(len(rows), 'Szenen, Median und Maximum in cm',
          round(statistics.median(distances)*100, 2), round(max(distances)*100, 2),
          'über 30 cm', sum(d > .30 for d in distances), flush=True)


with Server(('127.0.0.1', 0), functools.partial(Quiet, directory=args.root)) as srv, sync_playwright() as pw:
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(**launch_kw())
    page = setup(browser, srv.server_port, args)
    cases = page.evaluate("auditCases().filter(c=>['top','crun','rimrun','dpass','wing','swing'].includes(c.play))")
    starts = [page.evaluate('c=>auditRun(c,1/60,36)', c) for c in cases]
    summarize(starts)
    if args.audit:
        flagged = []
        for line in args.audit.read_text().splitlines():
            row = json.loads(line)
            if row['slide']['m'] > .30:
                spec = {k: row[k] for k in ('mode','level','play','variant','seed')}
                flagged.append(page.evaluate('c=>auditRun(c,1/60)', spec))
        if flagged:
            summarize(flagged)
            for row in flagged:
                if row['slide']['m'] > .30:
                    print(row['play'], row['variant'], row['mode'], row['level'], row['slide'])
    browser.close()
    if args.root == ROOT:
        assert all(r['slide']['m'] < .10 for r in starts), 'Standfuß rutscht beim Start'
