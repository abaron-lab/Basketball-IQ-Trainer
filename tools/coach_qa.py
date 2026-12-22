"""Interaktion mit der lokalen App. Firestore mit echten Regeln im lokalen
Emulator, E-Mail-Links und Testidentitäten ohne externen Mailversand.
Aufruf und Browser-Abhängigkeiten stehen in docs/QA-110.md.
"""
import functools
import json
import os
from pathlib import Path
import secrets
import threading
from urllib.error import HTTPError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from playwright.sync_api import sync_playwright, expect
from browser import launch_kw
from smoke_test import ROOT, Quiet, Server
from team_rules_test import base, project, token, head, assistant, stranger

OUT = Path(os.environ["QA_OUT"])
OUT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=30000)
CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization,content-type,x-firebase-locale",
        "Access-Control-Allow-Methods": "GET, PATCH, DELETE, POST"}


class LocalApp:
    def __init__(self, browser, port):
        self.browser = browser
        self.url = f"http://127.0.0.1:{port}/index.html?lite&rig=alt&fx=0"
        self.links, self.errors, self.calls = {}, [], []
        self.fail_once = None

    def route(self, route):
        req = route.request
        u = urlparse(req.url)
        if u.hostname == "127.0.0.1":
            if u.path == "/config.js":
                return route.fulfill(body="window.ONLINE_CONFIG={projectId:'demo-coaching',apiKey:'local'}",
                                     content_type="application/javascript")
            return route.continue_()
        if u.hostname == "cdn.jsdelivr.net":
            for name, env in [("three.min.js", "THREE"), ("qrcode.js", "QA_QR")]:
                if u.path.endswith("/"+name):
                    return route.fulfill(path=os.environ[env], content_type="application/javascript")
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers=CORS)
        if u.hostname == "identitytoolkit.googleapis.com":
            op, data = u.path.split(":")[-1], req.post_data_json
            answer = {}
            if op == "sendOobCode":
                self.links[data["email"]] = data["continueUrl"]+"&mode=signIn&oobCode=demo"
            elif op in ("signInWithEmailLink", "signUp"):
                email = data.get("email", "")
                uid = email.split("@")[0] if email else "kid"+secrets.token_hex(8)
                answer = dict(email=email, localId=uid, idToken=token(uid, not email), refreshToken="demo", expiresIn=3600)
            elif op != "delete":
                self.errors.append(op)
            return route.fulfill(json=answer, headers=CORS)
        if u.hostname != "firestore.googleapis.com":
            return route.abort()
        prefix = f"/v1/projects/{project}/databases/(default)/documents"
        assert u.path.startswith(prefix)
        path = u.path[len(prefix):]
        if self.fail_once and self.fail_once(req.method, path):
            self.fail_once = None
            return route.abort()
        headers = {"Content-Type": "application/json"}
        if "authorization" in req.headers:
            headers["Authorization"] = req.headers["authorization"]
        try:
            with urlopen(Request(base+path+"?"+u.query, req.post_data_buffer, headers, method=req.method), timeout=10) as r:
                body, status = r.read(), r.status
        except HTTPError as e:
            body, status = e.read(), e.code
        self.calls.append((req.method, path, status))
        if status >= 400 and status != 404:
            print(req.method, path, status, body[:180], flush=True)
        return route.fulfill(body=body, status=status, headers=CORS, content_type="application/json")

    def page(self, url=None, context=None, init=None):
        ctx = context or self.browser.new_context(viewport={"width": 390, "height": 844}, has_touch=True, locale="de-DE",
                                                   is_mobile=True, reduced_motion="reduce", service_workers="block")
        p = ctx.new_page()
        p.set_default_timeout(30000)
        p.route("**/*", self.route)
        p.on("pageerror", lambda e: self.errors.append(str(e)))
        p.on("dialog", lambda d: d.accept())
        # Die Spieluhr steuern die Spieltests explizit. DOM, Eingaben und Netz bleiben aktiv.
        p.add_init_script("const raf=window.requestAnimationFrame;window.requestAnimationFrame=f=>f.name==='frame'?(BOOT.open||openMenu(),0):raf(f);")
        if init:
            p.add_init_script(init)
        p.goto(url or self.url, wait_until='domcontentloaded')
        return p

    def login(self, p, uid):
        email = uid+"@example.org"
        p.get_by_role("textbox", name="E-Mail-Adresse", exact=True).fill(email)
        p.get_by_role("checkbox", name="Ich bin Elternteil",exact=False).check()
        button(p, "Link schicken").click()
        expect(p.get_by_placeholder("Link aus der E-Mail")).to_be_visible()
        assert "konto=trainer" in self.links[email]
        p.goto(self.links.pop(email), wait_until="domcontentloaded")


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def shot(p, name):
    p.screenshot(animations="disabled", path=OUT/(name+".png"))


def run(fn):
    with Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT)) as srv, sync_playwright() as pw:
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        kw = launch_kw(os.environ.get("CHROME"))
        kw["args"].append("--disable-gpu-compositing")
        b = pw.chromium.launch(**kw)
        app = LocalApp(b, srv.server_port)
        try:
            fn(app)
            assert not app.errors, app.errors
        except Exception:
            for i, ctx in enumerate(b.contexts):
                if ctx.pages:
                    shot(ctx.pages[0], f"error-{i}")
            print("Letzte Anfragen", app.calls[-6:], app.errors)
            raise
        finally:
            b.close()
