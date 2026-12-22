"""Hausaufgaben im echten Spiel mit lokaler Firestore-Attrappe.
CHROME=/usr/bin/chromium python3 tools/homework_test.py three.min.js [qrcode.js]
"""
import functools
import http.server
import os
import pathlib
import sys
import threading
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright
from browser import launch_kw
from smoke_test import Server

ROOT = pathlib.Path(__file__).resolve().parents[1]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, source, outputfile):
        # Bei einem Seitenwechsel bricht Chromium laufende Medienabrufe ab.
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            pass


def test(browser, base):
    errors, posts, queries = [], [], []
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.on("pageerror", lambda e: (errors.append(e), print(e.stack, flush=True)))
    page.route("https://**", lambda r: r.abort())
    page.route("**/three.min.js", lambda r: r.fulfill(path=sys.argv[1], content_type="application/javascript"))
    if len(sys.argv) > 2:
        page.route("**/qrcode.js", lambda r: r.fulfill(path=sys.argv[2], content_type="application/javascript"))
    page.route("**/config.js", lambda r: r.fulfill(body="window.ONLINE_CONFIG={projectId:'test',apiKey:'k'}"))
    # Nur die Render-Schleife pausieren. Die Spiellogik läuft per update() unten.
    page.add_init_script("""const raf=window.requestAnimationFrame;
        window.requestAnimationFrame=f=>f.name==='frame'?(BOOT.open||openMenu(),0):raf(f);""")

    offline = False

    def firestore(route):
        if offline:
            return route.abort()
        req = route.request
        body = req.post_data_json
        if "structuredQuery" in body:
            query = body["structuredQuery"]
            queries.append(query)
            if "where" in query:
                data = [{"document": row} for row in posts]
            else:
                data = [{"document": {"fields": {"name": {"stringValue": "Jo"}}}}]
        else:
            assert "/teams/testteam/scores?" in req.url
            posts.append(body)
            data = {}
        route.fulfill(json=data, headers={"Access-Control-Allow-Origin": "*"})

    page.route("https://firestore.googleapis.com/**", firestore)
    ev = page.evaluate

    def visit(url):
        page.goto(url + "&lite&rig=alt&fx=0", wait_until="domcontentloaded")
        assert not errors, errors
        assert ev("!!window.__G")
        ev("warmGL=()=>{}")

    visit(base + "?team=testteam")
    ev("""$('wSkip').click();$('coachBtn').click();coachTab('hw')""")
    assert page.inner_text('#coachTabs [data-t="hw"]') == "Homework"
    page.select_option("#hwTheme", "ecke")
    assert page.locator("#hwPlays label:visible").count() == 2
    assert "durch die Mitte" in page.inner_text("#hwPlays")
    ev("$('hwMore').click()")
    assert page.locator("#hwPlays label:visible").count() == 5
    assert "5 gegen 5" in page.inner_text("#hwPlays")
    ev("""$('hwRounds').querySelector('[data-r="5"]').click();
        $('hwDue').value=taskToday();$('hwTxt').value='Übung für Freitag';
        for(const box of $('hwPlays').children)box.firstChild.checked=box.firstChild.value==='dkick:kickK';
        hwLink();$('hwCopy').click()""")
    url = page.input_value("#hwLink")
    q = parse_qs(urlparse(url).query)
    assert q["s"] == ["dkick:kickK"] and q["r"] == ["5"] and q["bis"]
    if len(sys.argv) > 2:
        ev("$('hwQR').click()")
        page.wait_for_selector("#hwCanvas:not(.hidden)")
        assert page.input_value("#hwLink") == url
    ev("$('hwNew').click()")
    assert page.input_value("#hwLink") != url
    visit(url)
    assert "aufgabe=" not in page.url
    assert "Übung für Freitag" in page.inner_text("#taskList")
    visit(base + "?team=anderes")
    ev("$('taskList').firstChild.click()")
    assert "4 gegen 4" in page.inner_text("#hwStartMode")
    assert page.is_disabled("#hwStart")
    page.click('#hwAge [data-age="U12"]')
    page.click("#hwStart")
    assert ev("G.bag.length===5&&G.bag.every(([p,v])=>p==='dkick'&&v==='kickK')")
    # Fünf echte Runden, mit einem Zeitablauf.
    ev("""()=>{
      function until(phase){
        for(let i=0;i<800&&G.phase!==phase;i++)update(.05);
        if(G.phase!==phase)throw Error(G.phase+' statt '+phase);
      }
      for(let i=0;i<5;i++){
        until('decide');resolve(i===0?null:G.sc.ans);until('feedback');
        if(G.quiz)quizReveal(true);
        $('nextBtn').click();
      }
    }""")
    assert ev("G.phase==='summary'&&G.task.best===4&&taskDone(G.task)")
    ev("$('againBtn').click()")
    assert "U12 · 5 gegen 5" in page.inner_text("#hwStartMode")
    page.click('#hwAge [data-age="U10"]')
    assert page.is_disabled("#hwStart")
    page.keyboard.press("Escape")
    assert not page.is_visible("#hwSetup") and ev("G.phase==='summary'")
    assert ev("PROFILE.age==='U12' && G.mode===5")
    assert not posts
    ev("$('nameIn').value='Sam';saveScore()")
    assert posts[0]["fields"]["task"]["stringValue"] == q["a"][0]
    assert "Übung" not in str(posts)
    # Bei Netzverlust bleibt der Versuch einschließlich Team und ID erhalten.
    offline = True
    ev("G.saved=false;G.results[1].ok=false;saveScore()")
    ev("flushing.get('testteam')?.catch(()=>{})")
    assert ev("jget('pgt_pending_testteam').length===1")
    assert ev("jget('pgt_results_testteam:'+G.task.id)[0].correct===4")
    offline = False
    ev("flushPending('testteam')")
    assert len(posts) == 2 and posts[1]["fields"]["correct"]["integerValue"] == "3"
    visit(url)
    assert page.locator("#taskList .done").count() == 1
    ev("$('coachBtn').click();coachTab('tm')")
    page.select_option("#tmTask", q["a"][0])
    page.wait_for_function("$('tmList').textContent.includes('80 %')")
    assert "Kein Eintrag" in page.inner_text("#tmList")
    assert "5 gegen 5" in page.inner_text("#tmList")
    assert "limit" not in queries[-1] and queries[-1]["where"]["fieldFilter"]["field"]["fieldPath"] == "task"
    assert ev("""()=>{
      if(parseTask(new URLSearchParams('aufgabe=ecke&s=wspace:gap')))return false;
      for(const rounds of [5,10])for(const mode of [4,5])for(const level of [1,2,3])for(const t of THEMES){
        G.rounds=rounds;
        G.mode=mode;G.level=level;G.plays=playable(themePlays(t.id),mode,level);
        if(!G.plays.length)return false;
        const bag=makeBag();
        if(bag.length!==rounds||bag.some(([p,v])=>!PLAYS[p].vars(mode,level).includes(v)))return false;
      }
      return true;
    }""")
    print(ev("THEMES.length*12"),"Themen- und Rundeneinstellungen OK")
    ev("""$('coachClose').click();$('taskList').firstChild.click();$('hwStart').click();finishHomework(2,5)""")
    assert "Diesmal 2/5 richtig · Dein Bestwert 4/5 · ✓ Homework schon erledigt" in page.inner_text("#taskResult")
    ev("toMenu()")
    assert ev("!G.task&&completedTasks()===1&&homework[0].best===4")
    visit(base + "?aufgabe=hilfe&bis=2000-01-01")
    assert ev("homework.length===1&&!incomingTask")
    ev("useSlot('other')")
    visit(base + "?aufgabe=einseins")
    assert ev("homework.length===1&&incomingTask.theme==='einseins'")
    assert page.is_visible("#wGo") and "HAUSAUFGABE" in page.inner_text("#wGo")
    page.fill("#wName", "Toni")
    page.click("#wGo")
    assert "U10 · 4 gegen 4" in page.inner_text("#hwStartMode")
    page.click("#hwStart")
    ev("finishHomework(6,10)")
    assert ev("store.get('pgt_name')==='Toni'&&!accOn()&&G.phase==='approach'")
    assert ev("G.rounds===10&&!taskDone(G.task)")
    ev("finishHomework(7,10)")
    assert ev("taskDone(G.task)")
    assert ev("""()=>{
      // Erneute Versuche zählen nicht doppelt. Das fünfte Häkchen schaltet das Abzeichen frei.
      finishHomework(9,10);
      if(completedTasks()!==1)return false;
      for(let i=0;i<4;i++){
        G.task={...incomingTask,id:'test000'+i,best:0};homework.push(G.task);finishHomework(7,10);
      }
      recordGame({n:10,ok:7});
      return completedTasks()===5&&!!PROFILE.badges.homework;
    }""")
    assert not errors, errors
    print("Hausaufgaben OK")


if __name__ == "__main__":
    with Server(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT)) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as pw:
            test(pw.chromium.launch(**launch_kw(os.environ.get("CHROME"))),
                 f"http://127.0.0.1:{server.server_port}/index.html")
