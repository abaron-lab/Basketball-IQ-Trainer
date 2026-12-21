"""Mehrere Browserkontexte gegen Firestore. Navigation über sichtbare Texte.
Nur Netzfehler, Spielzeit, Antworten und Diagnose greifen auf Testhilfen zurück.
"""
import json
import os
import re
import time
from playwright.sync_api import expect
from coach_qa import run, OUT, button, shot, head, assistant, stranger

# Echte Szenen, Spieluhr in 50-ms-Schritten. Ein Fehler ist eine abgelaufene Entscheidung.
PLAY = """count=>{
  warmGL=()=>{};
  const start=G.rounds;
  for(let i=0;i<start;i++){
    for(let n=0;n<1500&&G.phase!=='feedback';n++){
      if(G.phase==='decide')resolve(i<count?G.sc.ans:null);
      else update(.05);
    }
    if(G.phase!=='feedback')throw Error('Runde '+i+': '+G.phase);
    if(G.quiz)quizReveal(true);
    $('nextBtn').click();
  }
  return [G.phase,G.results.length,G.results.filter(r=>r.ok).length,G.task.best];
}"""


def flow(app):
    checks, findings = [], []
    def check(label, result, critical=True):
        print("OK" if result else "FEHLER", label, flush=True)
        checks.append(dict(test=label, passed=bool(result)))
        (OUT/"flow.json").write_text(json.dumps(checks,indent=2,ensure_ascii=False))
        if not result:
            findings.append(label)
            if critical:
                raise AssertionError(label)

    def home(p):
        button(p,"Übersicht").click()

    def create(p,name):
        p.get_by_label("Teamname ohne persönliche Angaben").fill(name)
        button(p,"Team erstellen").click()
        url=p.get_by_label("Einladungslink für Spieler")
        expect(url).to_be_visible()
        return url.input_value()

    def choose(p,label):
        p.get_by_label("Thema",exact=True).select_option(label=label)
        button(p,"5 Runden").click()

    def publish(p,name):
        button(p,"Für „"+name+"“ veröffentlichen").click()
        expect(button(p,"✓ Im Team veröffentlicht")).to_be_visible()

    def join(name,link):
        p=app.page(app.url+"#"+link.split("#")[1])
        p.get_by_label("Wie heißt du?",exact=True).fill(name)
        button(p,"ZUM TEAM").click()
        expect(p.get_by_text("Einladung · U12 Tigers")).to_be_visible()
        button(p,"Beitreten").click()
        expect(p.get_by_role("button",name=re.compile("Backdoor.*Los"))).to_be_visible()
        return p

    def start_homework(p):
        p.get_by_role("button",name=re.compile("Backdoor.*U12 Tigers")).click()
        setup=p.get_by_role("dialog",name="Homework",exact=True)
        setup.get_by_role("button",name=re.compile("U12.*5 gegen 5")).click()
        button(setup,"Spielen").click()

    def play(p,n,best):
        start_homework(p)
        result=p.evaluate(PLAY,n)
        check(f"{n}/5 über Spieluhr, Bestwert {best}", result==["summary",5,n,best])
        expect(p.get_by_text("Dein Bestwert ist nur",exact=False)).to_be_visible()
        check("Kein öffentlicher Eintrag",not button(p,"Eintragen").is_visible()
              and not any(m=="POST" and k.endswith("/scores") for m,k,_ in app.calls))

    t=app.page()
    start=time.monotonic()
    button(t,"Für Trainer").click()
    button(t,"Trainerkonto erstellen").click()
    stops=[]
    for _ in range(12):
        t.keyboard.press("Tab")
        stops.append(t.evaluate("document.activeElement.closest('.overlay')?.id"))
    check("Tastatur erreicht nur den Anmeldedialog", 'acct' in stops and set(stops)<={'acct',None})
    button(t,"Link schicken").click()
    expect(t.get_by_text("Bitte eine E-Mail-Adresse eingeben",exact=False)).to_be_visible()
    app.login(t,head)
    button(t,"Team erstellen").click()
    expect(t.get_by_text("Gib einen Teamnamen ein.")).to_be_visible()
    u10=create(t,"U10")
    check("Einstieg und Team in unter 120 s mit simulierter Mail",time.monotonic()-start<120,False)
    button(t,"Neues Team erstellen").click()
    link=create(t,"U12 Tigers")
    check("Zwei unabhängige Teams",u10!=link)
    button(t,"QR-Code").click()
    canvas=t.get_by_label("QR-Code zum Teambeitritt")
    expect(canvas).to_be_visible()
    t.add_script_tag(path=os.environ["QA_JSQR"])
    check("QR enthält die Spielereinladung",canvas.evaluate("""c=>jsQR(c.getContext('2d')
       .getImageData(0,0,c.width,c.height).data,c.width,c.height)?.data""")==link)
    button(t,"Weiter zur ersten Homework").click()
    choose(t,"Backdoor")
    t.get_by_label("Text für die Kinder").fill("Pass in den Lauf")
    app.fail_once=lambda method,path: method=="PATCH" and "/tasks/" in path
    button(t,"Für „U12 Tigers“ veröffentlichen").click()
    expect(t.get_by_text("Speichern fehlgeschlagen",exact=False)).to_be_visible()
    publish(t,"U12 Tigers")
    check("Netzfehler, Wiederholung und Schutz vor Doppelklick",
          button(t,"✓ Im Team veröffentlicht").is_disabled()
          and len([1 for m,k,s in app.calls if m=="PATCH" and "/tasks/" in k and s==200])==1)
    home(t)
    button(t,"Assistant Coach einladen").click()
    t.get_by_label("E-Mail des Assistant Coaches").fill(assistant+"@example.org")
    button(t,"Einladungslink erstellen").click()
    url=t.get_by_label("Einladungslink für Assistant Coach")
    expect(url).to_be_visible()
    assist_url=app.url+"#"+url.input_value().split("#")[1]
    check("Trainerlink ohne E-Mail", "@" not in assist_url)
    outsider=app.page(assist_url)
    button(outsider,"Mit E-Mail anmelden").click()
    app.login(outsider,stranger)
    expect(outsider.get_by_text("Einladung nicht verfügbar",exact=False)).to_be_visible()
    check("Fremde E-Mail kann nicht beitreten", not button(outsider,"Einladung annehmen").is_visible())
    outsider.context.close()
    a=app.page(assist_url)
    button(a,"Mit E-Mail anmelden").click()
    app.login(a,assistant)
    button(a,"Einladung annehmen").click()
    expect(button(a,"Team verwalten")).to_be_visible()
    check("Assistant Coach sieht nur ein Team",a.get_by_label("Aktives Team").locator("option").count()==1)
    button(a,"Team verwalten").click()
    check("Keine Head-Coach-Aktionen",not button(a,"Team löschen").is_visible() and
          not a.get_by_text("Assistant Coaches",exact=True).is_visible())
    replay=app.page(assist_url,context=a.context)
    expect(replay.get_by_text("Einladung nicht verfügbar",exact=False)).to_be_visible()
    replay.get_by_text("Schließen",exact=True).first.click()
    replay.close()
    check("Einmalige Einladung",True)
    # Zwei Sitzungen, dieselbe Aufgabe. Vier verschiedene Einträge, einer ohne Versuch.
    kids=[]
    for name,n in [("Paul",5),("Emma",4),("Jonas",3),("Ben",None)]:
        c=join(name,link)
        if n is not None:
            play(c,n,n)
        if name=="Paul":
            c.reload(wait_until="domcontentloaded")
            expect(c.get_by_text("Erledigt",exact=True)).to_be_visible()
            play(c,2,5)
        if name=="Ben":
            kids.append(c)
        else:
            c.context.close()
    home(t)
    button(t,"Aktualisieren").click()
    expect(t.get_by_text("2 von 4 erledigt",exact=False)).to_be_visible()
    check("Fortschritt 2 von 4",t.get_by_role("progressbar").evaluate("e=>e.position")==0.5)
    shot(t,"dashboard")
    button(t,"Auswertung ansehen").click()
    for name,expected in [("Paul","5/5"),("Emma","4/5"),("Jonas","3/5"),("Ben","Noch kein Ergebnis")]:
        row=t.get_by_text(name,exact=True).locator("..")
        expect(row).to_contain_text(expected)
        if name!="Ben":
            expect(row).to_contain_text("5 gegen 5")
        check(name+" · "+expected,True)
    shot(t,"auswertung")
    t.get_by_label("Aktives Team").select_option(label="U10")
    expect(t.get_by_text("Head Coach · 0 Spieler")).to_be_visible()
    button(t,"Homework").click()
    check("Kein Aufgabentext aus anderem Team",not t.get_by_label("Text für die Kinder").input_value(),False)
    t.get_by_label("Aktives Team").select_option(label="U12 Tigers")
    expect(button(t,"Auswertung ansehen")).to_be_visible()
    home(a)
    button(a,"Aktualisieren").click()
    button(a,"Auswertung ansehen").click()
    expect(a.get_by_text("Paul",exact=True)).to_be_visible()
    button(t,"Assistant Coach einladen").click()
    button(t.get_by_text(assistant+"@example.org",exact=False).locator(".."),"Entfernen").click()
    expect(t.get_by_text(assistant+"@example.org",exact=False)).to_have_count(0)
    # Schon geöffnete Sitzung prüft Berechtigung erneut bei Rückkehr in den Tab.
    a.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    expect(button(a,"Team erstellen")).to_be_visible()
    check("Nach Entzug keine alte Liste beim Tabwechsel",not a.get_by_text("Paul",exact=True).is_visible())
    check("Nach Entzug kein Zugriff mehr",not a.get_by_label("Aktives Team").is_visible())
    a.context.close()
    ben=kids[0]
    start_homework(ben)
    home(t)
    button(t,"Team verwalten").click()
    t.get_by_text("Homework verwalten (1)", exact=True).click()
    t.get_by_text("Nr. 1 · Backdoor",exact=False).locator("..").get_by_role("button",name="Entfernen").click()
    expect(t.get_by_text("Noch keine Homework.",exact=True)).to_be_visible()
    ben.evaluate(PLAY,4)
    ben.reload(wait_until="domcontentloaded")
    expect(ben.get_by_label("Homework",exact=True).get_by_text("Noch keine aktuelle Homework.",exact=False)).to_be_visible()
    check("Rücknahme während laufender Runde",not ben.get_by_role("button",name=re.compile("Backdoor.*U12 Tigers")).count())
    button(t,"Team löschen").click()
    expect(t.get_by_text("Head Coach · 0 Spieler")).to_be_visible()
    ben.reload(wait_until="domcontentloaded")
    expect(ben.get_by_text("Dein Team wurde aufgelöst.",exact=False).first).to_be_visible()
    check("Beim Löschen bleibt das zweite Team erhalten",t.get_by_label("Aktives Team").locator("option").count()==1)
    assert not findings,findings


if __name__=="__main__":
    run(flow)
