"""Mehrseitige Daten, parallele Schreibvorgänge und Sitzungswechsel."""
from concurrent.futures import ThreadPoolExecutor
import secrets
import time

from playwright.sync_api import expect
from coach_qa import run, button, shot, head, CORS
from team_rules_test import check, commit, fields, write


def seed():
    check(head, "PATCH", "accounts/"+head, fields(consent=1, teams=""))
    codes = []
    for i in range(10):
        code = "".join(secrets.choice("ABCDEFGHJKMNPQRSTUVWXYZ23456789") for _ in range(12))
        codes.append(code)
        commit(head, write("teams/"+code, fields(board="hw_"+secrets.token_hex(8),name=f"Team {i:02}")),
               write("accounts/"+head+"/coaching/"+code, fields(role="head")))
    base="teams/"+codes[0]
    tasks=[secrets.token_hex(8) for _ in range(101)]

    def publish(i):
        check(head,"PATCH",base+"/tasks/"+tasks[i],
              fields(theme="ecke", txt=f"Aufgabe {i+1}", due="", selection="", level=1, rounds=5, ts=i+1))

    def enroll(i):
        uid="anon"+secrets.token_hex(8)
        row=base+"/roster/"+uid
        check(uid,"PATCH",row,fields(name=f"Kind {i:02}",best={"mapValue":fields()}),anonymous=True)
        task=tasks[-1]
        mask="?updateMask.fieldPaths=task&updateMask.fieldPaths=best.%60"+task+"%60"
        check(uid,"PATCH",row+mask,fields(task=task,best={"mapValue":fields(**{task:4 if i<25 else 3})}),
              anonymous=True)

    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(publish,range(101)))
        list(pool.map(enroll,range(50)))
    return codes


def test(app):
    codes=seed()
    p=app.page()
    button(p,"Für Trainer").click()
    button(p,"Trainerkonto erstellen").click()
    app.login(p,head)
    expect(p.get_by_text("Head Coach · 50 Spieler")).to_be_visible()
    expect(p.get_by_text("Aufgabe 101 · 25 von 50 erledigt")).to_be_visible()
    assert p.get_by_label("Aktives Team").locator("option").count()==10
    button(p,"Auswertung ansehen").click()
    select=p.get_by_label("Auswertung",exact=True)
    expect(select.locator("option")).to_have_count(102)
    assert select.locator("option").last.inner_text().endswith("Nr. 1")
    assert sum(m=="GET" and path.endswith("/tasks") for m,path,_ in app.calls)>=2
    expect(p.get_by_text("✓ Erledigt · 4/5 · 80 % · Spielform unbekannt",exact=True)).to_have_count(25)
    expect(p.get_by_text("In Arbeit · 3/5 · 60 % · Spielform unbekannt",exact=True)).to_have_count(25)
    shot(p,"grosses-team")
    print("OK 10 Teams, 101 Aufgaben, 50 Kinder, 25 erledigt, mehrere Seiten")

    # Verzögerter Abruf während des Beitritts. Keine Mitgliedschaft nach Abbruch.
    c=app.page(app.url+"#beitritt="+codes[0])
    c.get_by_label("Wie heißt du?",exact=True).fill("Gast")
    button(c,"ZUM TEAM").click()
    expect(c.get_by_text("Einladung · Team 00")).to_be_visible()
    # Den bereits gesendeten Request im Browser bis zum Abbruch verzögern.
    c.evaluate("""()=>{
      const read=readTeamTasks;
      readTeamTasks=async team=>{
        const docs=await read(team);
        await new Promise(resolve=>window.releaseTasks=resolve);
        return docs;
      };
      const join=syncMembership;
      syncMembership=raw=>window.joinDone=join(raw);
    }""")
    button(c,"Beitreten").click()
    c.wait_for_function("!!window.releaseTasks")
    button(c,"Abbrechen").click()
    c.evaluate("releaseTasks();window.joinDone")
    assert c.evaluate("!membership&&!store.get('pgt_membership')")
    assert len(check(head,"GET","teams/"+codes[0]+"/roster?pageSize=100")["documents"])==50
    c.context.close()
    print("OK Langsamer Beitritt abgebrochen, keine weitere Person im Team")

    other=app.page(context=p.context)
    other.evaluate("openAcct()")
    button(other,"Abmelden").click()
    expect(button(p,"Trainerkonto erstellen")).to_be_visible()
    expect(p.get_by_text("Kind 01",exact=True)).to_have_count(0)
    print("OK Abmelden löscht die Auswertung im anderen Tab")
    other.close()
    button(p,"Trainerkonto erstellen").click()
    app.login(p,head)
    expect(p.get_by_text("Head Coach · 50 Spieler")).to_be_visible()
    start=time.monotonic()
    button(p,"Neue Homework erstellen").click()
    p.get_by_label("Thema",exact=True).select_option(label="Backdoor")
    button(p,"Für „Team 00“ veröffentlichen").click()
    expect(button(p,"✓ Im Team veröffentlicht")).to_be_visible()
    seconds=time.monotonic()-start
    print(f"OK Erneute Anmeldung, neue Homework in {seconds:.1f} Sekunden automatisiert")
    assert seconds<30
    p.get_by_label("Aktives Team").select_option(label="Team 09")
    expect(p.get_by_text("Head Coach · 0 Spieler")).to_be_visible()
    expect(p.get_by_text("Keine aktuelle Homework")).to_be_visible()
    print("OK Leeres Team bleibt getrennt")
    p.get_by_label("Aktives Team").select_option(label="Team 00")
    expect(p.get_by_text("Head Coach · 50 Spieler")).to_be_visible()
    button(p,"Team verwalten").click()
    expect(p.get_by_text("Kind 01",exact=True)).to_be_visible()
    p.route("https://securetoken.googleapis.com/**",lambda r:r.fulfill(
        status=400,json={"error":{"message":"INVALID_REFRESH_TOKEN"}},headers=CORS))
    p.evaluate("ACC.exp=0;document.dispatchEvent(new Event('visibilitychange'))")
    expect(p.get_by_text("Deine Anmeldung ist abgelaufen.",exact=False)).to_be_visible()
    expect(button(p,"Trainerkonto erstellen")).to_be_visible()
    expect(p.get_by_text("Kind 01",exact=True)).to_have_count(0)
    print("OK Abgelaufene Anmeldung leert die Liste und führt zum Anmelden")


if __name__=="__main__":
    run(test)
