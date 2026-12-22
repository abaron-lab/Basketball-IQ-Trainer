"""Trainer und Spieler mit echten App-Seiten und lokal simuliertem Firebase.
CHROME=/usr/bin/chromium python3 tools/team_test.py three.min.js [qrcode.js]
"""
import functools
import os
import sys
import threading
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from browser import launch_kw
from homework_test import ROOT, Quiet, Server

PREFIX = "projects/test/databases/(default)/documents/"


def test(browser, base):
    errors, docs, sent, public = [], {}, {}, []
    offline = False
    old_rules = False
    anon = 0

    def firebase(route):
        nonlocal anon
        req = route.request
        auth = req.headers.get("authorization", "").removeprefix("Bearer ")
        path = urlparse(req.url).path.split("/documents")[-1].lstrip("/")
        headers = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization,content-type",
                   "Access-Control-Allow-Methods": "GET, PATCH, DELETE, POST"}
        if req.method == "OPTIONS":
            return route.fulfill(status=204, headers=headers)
        if offline:
            return route.abort()
        body = req.post_data_json if req.post_data else {}
        data, status = {}, 200
        if path.endswith(":sendOobCode"):
            sent[body["email"]] = body["continueUrl"]
        elif path.endswith((":signUp", ":signInWithEmailLink")):
            anon += 1
            email = body.get("email", "")
            uid = email.split("@")[0] if email else "kid" + str(anon)
            data = dict(localId=uid, idToken=uid, email=email, refreshToken="demo", expiresIn=3600)
        elif path.endswith(":delete"):
            pass
        elif path == ":commit":
            for w in body["writes"]:
                if "delete" in w:
                    docs.pop(w["delete"].removeprefix(PREFIX), None)
                else:
                    d = w["update"]
                    key = d["name"].removeprefix(PREFIX)
                    if "updateMask" in w:
                        assert auth + "@example.org" == docs[key]["fields"]["email"]["stringValue"]
                        docs[key]["fields"].update(d["fields"])
                    else:
                        if "currentDocument" in w:
                            assert key not in docs
                        docs[key] = d
        elif path.endswith(":runQuery"):
            data = []
        elif path.endswith("/scores"):
            public.append(body)
        elif req.method == "GET":
            if path.endswith(("/roster", "/invites", "/coaching")):
                assert auth in ("trainer", "assistant")
            if len(path.split("/")) % 2:
                data = {"documents": [v for k, v in docs.items() if k.rsplit("/", 1)[0] == path]}
            elif path in docs:
                data = docs[path]
            else:
                status = 404
        elif req.method == "PATCH":
            if "/roster/" in path:
                assert path.endswith("/"+auth) and auth.startswith("kid")
                if "updateMask" in req.url:
                    fields = body["fields"]
                    assert "currentDocument.exists=true" in req.url
                    if old_rules and "bestPlay" in fields:
                        return route.fulfill(status=403, json={}, headers=headers)
                    for field in ("best", "bestPlay"):
                        if field in fields:
                            docs[path]["fields"].setdefault(field, {"mapValue": {}})["mapValue"].setdefault(
                                "fields", {}).update(fields[field]["mapValue"]["fields"])
                else:
                    docs[path] = dict(body, name=PREFIX + path)
            else:
                docs[path] = dict(body, name=PREFIX + path)
        elif req.method == "DELETE":
            docs.pop(path, None)
        else:
            raise AssertionError((req.method, path))
        route.fulfill(status=status, json=data, headers=headers)

    def device():
        page = browser.new_page(viewport={"width": 360, "height": 780})
        page.set_default_timeout(12000)
        page.on("pageerror", lambda e: (errors.append(e), print(e.stack, flush=True)))
        page.on("dialog", lambda d: d.accept())
        page.route("https://**", lambda r: r.abort())
        page.route("**/three.min.js", lambda r: r.fulfill(path=sys.argv[1], content_type="application/javascript"))
        if len(sys.argv) > 2:
            page.route("**/qrcode.js", lambda r: r.fulfill(path=sys.argv[2], content_type="application/javascript"))
        page.route("**/config.js", lambda r: r.fulfill(body="window.ONLINE_CONFIG={projectId:'test',apiKey:'k'}"))
        page.route("https://firestore.googleapis.com/**", firebase)
        page.route("https://identitytoolkit.googleapis.com/**", firebase)
        page.add_init_script("""const raf=window.requestAnimationFrame;
            window.requestAnimationFrame=f=>f.name==='frame'?(BOOT.open||openMenu(),0):raf(f);""")
        return page

    def login(page, name):
        email = name+"@example.org"
        page.fill("#acMail", email)
        page.check("#acOk")
        page.click("#acSend")
        page.wait_for_selector("#acPaste")
        assert "konto=trainer" in sent[email]
        page.goto(sent[email]+"&mode=signIn&oobCode=demo", wait_until="domcontentloaded")

    def snapshot(page, name):
        if os.environ.get("TEAM_SHOTS"):
            page.wait_for_timeout(350)
            page.screenshot(animations="disabled", path=os.path.join(os.environ["TEAM_SHOTS"], name+".png"))

    trainer = device()
    trainer.goto(base, wait_until="domcontentloaded")
    snapshot(trainer, "welcome")
    trainer.click("#wCoach")
    snapshot(trainer, "start")
    trainer.click("#coachLogin")
    login(trainer, "trainer")
    trainer.fill("#coachName", "U12 Tigers")
    snapshot(trainer, "create")
    trainer.click("#coachAdd")
    trainer.wait_for_selector("#coachInvite:visible")
    snapshot(trainer, "invite")
    code = trainer.evaluate("coaching.code")
    team = "teams/" + code
    invite = trainer.input_value("#coachUrl")
    assert invite.endswith("#beitritt=" + code) and len(code) == 12
    if len(sys.argv) > 2:
        trainer.click("#coachQR")
        trainer.wait_for_selector("#coachCanvas:visible")
    trainer.click("#coachFirst")
    trainer.select_option("#hwTheme", "ecke")
    trainer.fill("#hwTxt", "Ab in die Ecke!")
    trainer.click('#hwRounds [data-r="5"]')
    trainer.click("#hwPublish")
    trainer.wait_for_function("coaching.tasks.length===1")
    task = trainer.evaluate("HWS.id")
    assert team + "/tasks/" + task in docs
    assert code not in trainer.input_value("#hwLink") and trainer.is_disabled("#hwPublish")
    trainer.click("#coachNew")
    trainer.fill("#coachName", "U14")
    trainer.click("#coachAdd")
    trainer.wait_for_function("coaching?.name==='U14'")
    assert trainer.evaluate("coaching.tasks.length===0")
    trainer.select_option("#coachTeams", code)
    trainer.wait_for_function("coaching?.code==='"+code+"'")
    trainer.set_viewport_size({"width": 320, "height": 640})
    assert trainer.evaluate("Array.from(document.querySelectorAll('#coachTabs button')).every(b=>b.scrollWidth<=b.clientWidth)")
    trainer.set_viewport_size({"width": 360, "height": 780})
    trainer.click("#dashAssistant")
    trainer.fill("#assistEmail", "assistant@example.org")
    trainer.click("#assistAdd")
    trainer.wait_for_selector("#assistUrl:visible")
    coach_link = trainer.input_value("#assistUrl")
    assert "@example.org" not in coach_link
    snapshot(trainer, "assist")
    print("Einrichtung, Teamwechsel, Aufgabe und Einladung OK", flush=True)

    assistant = device()
    assistant.goto(base + "#" + coach_link.split("#")[1], wait_until="domcontentloaded")
    assistant.click("#assistJoin")
    login(assistant, "assistant")
    assistant.wait_for_function("$('assistJoin').textContent==='Einladung annehmen'")
    assistant.click("#assistJoin")
    assistant.wait_for_function("coaching?.role==='assistant'")
    assert not assistant.is_visible("#dashAssistant")
    assistant.click("#dashTeam")
    assert not assistant.is_visible("#coachDelete") and not assistant.is_visible("#assistBox")
    assert assistant.locator("#coachTeams option").count() == 1
    assistant.click('#coachTabs [data-t="hw"]')
    assistant.click("#hwPublish")
    assistant.wait_for_function("coaching.tasks.length===2")
    print("Eigene Anmeldung und Veröffentlichung als Assistant Coach OK", flush=True)

    child = device()
    child.goto(base + "#beitritt=" + code, wait_until="domcontentloaded")
    child.fill("#wName", "Sam")
    child.click("#wGo")
    assert child.input_value("#joinName") == "Sam" and child.input_value("#joinCode") == code
    snapshot(child, "child")
    child.click("#joinBtn")
    child.wait_for_selector("#taskList button")
    assert child.locator("#taskList button").count() == 2 and not child.evaluate("accOn()")
    pid = child.evaluate("membership.uid")
    key = team+"/roster/"+pid
    assert docs[key]["fields"]["name"]["stringValue"] == "Sam"
    child.locator("#taskList button").first.click()
    assert child.inner_text("#hwStartMode") == "U10 · 4 gegen 4"
    child.click('#hwAge [data-age="U12"]')
    assert child.inner_text("#hwStartMode") == "U12 · 5 gegen 5"
    child.click("#hwStart")
    assert child.evaluate("G.mode") == 5
    child.evaluate("toMenu()")
    offline = True
    def try_task(task_id, correct, age):
        child.evaluate("""([id,correct,age])=>{
        document.querySelector('#age [data-age="'+age+'"]').click();
        startHomework(homework.find(x=>x.id===id));finishHomework(correct,G.rounds);
        G.results=Array.from({length:G.rounds},(_,i)=>({ok:i<correct,lz:'luecke'}));
        autoScore();saveScore()
        }""", [task_id, correct, age])

    try_task(task, 4, "U12")
    child.wait_for_function("$('nameHint').innerText.includes('später')")
    assert child.evaluate("Object.keys(membership.pending).length===1")
    assert child.evaluate("Object.values(membership.pendingPlay)[0].mode") == 5
    offline = False
    child.reload(wait_until="domcontentloaded")
    child.wait_for_function("membership && !Object.keys(membership.pending).length")
    assert int(docs[key]["fields"]["best"]["mapValue"]["fields"][task]["integerValue"]) == 4
    plays = docs[key]["fields"]["bestPlay"]["mapValue"]["fields"]
    assert int(plays[task]["mapValue"]["fields"]["mode"]["integerValue"]) == 5
    for correct in (4, 2):
        try_task(task, correct, "U10")
        child.wait_for_function("!Object.keys(membership.pending).length")
        assert int(plays[task]["mapValue"]["fields"]["mode"]["integerValue"]) == 5
    # Legacy-Warteschlange ohne Metadaten und Rollout mit alten Regeln.
    secondary = child.evaluate("id=>homework.find(t=>t.id!==id).id", task)
    offline = True
    child.evaluate("""id=>{membership.pending[id]=0;saveMembership(membership);}""", secondary)
    offline = False
    child.reload(wait_until="domcontentloaded")
    child.wait_for_function("membership && !Object.keys(membership.pending).length")
    assert secondary not in plays
    old_rules = True
    try_task(secondary, 1, "U10")
    child.wait_for_function("!Object.keys(membership.pending).length")
    assert int(docs[key]["fields"]["best"]["mapValue"]["fields"][secondary]["integerValue"]) == 1
    assert secondary not in plays
    old_rules = False
    assert not public
    # Ein zweites Profil auf demselben Gerät darf nicht die Bestwerte des ersten übernehmen.
    child.evaluate("useSlot('other')")
    child.reload(wait_until="domcontentloaded")
    assert child.evaluate("!membership&&!homework.length")
    child.click("#wSkip")
    child.evaluate("openAcct()")
    child.fill("#joinName", "Sam")
    child.fill("#joinCode", "falsch")
    child.click("#joinBtn")
    assert "12 Zeichen" in child.inner_text("#joinNote")
    child.fill("#joinCode", code.lower())
    child.click("#joinBtn")
    child.wait_for_function("membership && homework.length===2")
    assert child.evaluate("!completedTasks() && !accOn()")
    trainer.evaluate('loadCoachTeam()')
    trainer.click('#coachTabs [data-t="home"]')
    trainer.click("#dashTeam")
    assert trainer.locator("#tmBoard option").last.inner_text() == "Öffentliche Einzel-Links · Allgemeine Rangliste"
    trainer.select_option("#tmTask", secondary)
    assert "Spielform unbekannt" in trainer.inner_text("#tmList")
    trainer.select_option("#tmTask", task)
    trainer.wait_for_function("$('tmList').textContent.includes('80 % · 5 gegen 5')")
    labels = trainer.locator("#tmList .coachLine span").all_text_contents()
    assert len(set(labels)) == 2 and "Sam #"+pid[-4:] in labels
    snapshot(trainer, "results")
    trainer.click("#coachTaskCount")
    trainer.locator("#coachTasks button").first.click()
    trainer.wait_for_function("coaching.tasks.length===1")
    trainer.click('#coachTabs [data-t="home"]')
    assert "1 von 2" in trainer.inner_text("#dashText")
    snapshot(trainer, "dashboard")
    print("Private Ergebnisse, Abruf nach Netzverlust, Fortschritt OK", flush=True)

    trainer.click("#dashAssistant")
    trainer.click("#assistList .del")
    trainer.wait_for_function("!coaching.invites.length")
    assert "accounts/assistant/coaching/"+code not in docs
    assistant.evaluate("loadCoachTeam()")
    assert assistant.evaluate("!coaching")
    child.evaluate("syncMembership()")
    assert child.locator("#taskList button").count() == 1
    child.evaluate("openAcct()")
    child.click("#joinLeave")
    child.wait_for_function("!membership")
    assert key in docs
    child.evaluate("useSlot('')")
    child.reload(wait_until="domcontentloaded")
    child.wait_for_function("membership && !$('joinRefresh').disabled")
    child.evaluate("openAcct()")
    assert "Sam #"+pid[-4:] in child.inner_text("#joinTitle")
    child.click("#joinLeave")
    child.wait_for_function("!membership")
    assert key not in docs and child.evaluate("completedTasks()===1")
    trainer.evaluate("accDelete()")
    assert len(docs) == 3 and docs[team]["fields"] == {"closed": {"booleanValue": True}}, list(docs)
    assert not errors, errors
    print("Widerruf, Austritt und Löschung beider Teams OK")
if __name__ == "__main__":
    with Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT)) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as pw:
            test(pw.chromium.launch(**launch_kw(os.environ.get("CHROME"))),
                 f"http://127.0.0.1:{server.server_port}/index.html?lite&rig=alt&fx=0")
