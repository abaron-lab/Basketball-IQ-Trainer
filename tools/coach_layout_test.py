"""Responsive Screenshots, Fokus, Beschriftungen und horizontale Überläufe."""
import json
import os

from playwright.sync_api import expect
from coach_qa import run, OUT, button, head, shot

SIZES = [(320,568),(375,667),(390,844),(412,915),(768,1024),(1366,768),(1920,1080)]
AUDIT = """el=>{
 const box=el.getBoundingClientRect();
 const items=[...el.querySelectorAll('button,summary,input,select,.cpane,.body,.foot,.coachBlock,.namerow')].filter(e=>e.getClientRects().length);
 const name=e=>e.id||e.className||e.tagName;
 const overflow=items.filter(e=>e.scrollWidth-e.clientWidth>3&&!e.matches('input,select') ||
      e.getBoundingClientRect().left<box.left-2||e.getBoundingClientRect().right>box.right+2);
 const small=items.filter(e=>e.matches('button,summary,input,select')&&Math.min(e.offsetWidth,e.offsetHeight)<24);
 const clipped=items.filter(e=>e.id==='hwPublish' &&
      e.getBoundingClientRect().bottom>e.closest('.body').getBoundingClientRect().bottom+1);
 return {overflow:overflow.map(name),small:small.map(name),clipped:clipped.map(name),
    collapsed:items.filter(e=>e.matches('.cpane,.body')&&e.clientHeight<48).map(name)};
}"""


def test(app):
    report = {}
    def matrix(p, state, overlay):
        dialog = p.locator(overlay)
        expect(dialog).to_be_visible()
        result = report[state] = dict(layout={}, axe={})
        for w,h in SIZES:
            for x,y in [(w,h),(h,w)]:
                p.set_viewport_size({"width":x, "height":y})
                p.evaluate("document.fonts.ready")
                label = f"{x}x{y}"
                result["layout"][label] = dialog.evaluate(AUDIT)
                if os.getenv("QA_ALL_SHOTS") or (x,y) in [(320,568),(568,320),(390,844),(1366,768)]:
                    shot(p, state+"-"+label)
        p.set_viewport_size({"width":390, "height":844})
        if not p.evaluate("!!window.axe"):
            p.add_script_tag(path=os.environ["QA_AXE"])
        result["axe"] = dialog.evaluate("""async el=>{
          const {violations}=await axe.run(el,{runOnly:{type:'rule',values:[
          'button-name','select-name','label','color-contrast','aria-valid-attr','aria-valid-attr-value',
          'aria-allowed-attr','nested-interactive','target-size','scrollable-region-focusable','link-name']}});
          return Object.fromEntries(violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]));
        }""")
        (OUT/"layout.json").write_text(json.dumps(report,indent=2,ensure_ascii=False))
        print(state, [k for k,v in result["layout"].items() if any(v.values())], list(result["axe"]),flush=True)

    p = app.page()
    matrix(p,"welcome","#welcome")
    button(p,"Für Trainer").click()
    matrix(p,"start","#coach")
    button(p,"Trainerkonto erstellen").click()
    matrix(p,"login","#acct")
    app.login(p,head)
    name = p.get_by_label("Teamname ohne persönliche Angaben")
    name.fill("U12 Tigers")
    matrix(p,"create","#coach")
    button(p,"Team erstellen").click()
    link = p.get_by_label("Einladungslink für Spieler")
    expect(link).to_be_visible()
    url = link.input_value()
    matrix(p,"invite","#coach")
    button(p,"Weiter zur ersten Homework").click()
    p.get_by_label("Thema",exact=True).select_option(label="Backdoor")
    p.set_viewport_size({"width":320,"height":568})
    p.evaluate("document.fonts.ready")
    for selector in ("#hwTheme", "#hwLvl", "#hwRounds"):
        expect(p.locator(selector)).to_be_in_viewport(ratio=1)
    matrix(p,"homework","#coach")
    button(p,"Für „U12 Tigers“ veröffentlichen").click()
    expect(button(p,"✓ Im Team veröffentlicht")).to_be_visible()
    button(p,"Übersicht").click()
    matrix(p,"dashboard","#coach")
    button(p,"Assistant Coach einladen").click()
    matrix(p,"assistant","#coach")
    button(p,"Übersicht").click()
    button(p,"Auswertung ansehen").click()
    matrix(p,"report","#coach")
    p.context.close()
    c = app.page(app.url+"#"+url.split("#")[1])
    c.get_by_label("Wie heißt du?",exact=True).fill("Emma")
    button(c,"ZUM TEAM").click()
    expect(c.get_by_text("Einladung · U12 Tigers")).to_be_visible()
    matrix(c,"join","#acct")
    button(c,"Beitreten").click()
    expect(c.get_by_text("Backdoor",exact=True).first).to_be_visible()
    matrix(c,"menu","#menu")
    c.locator("#taskList button").first.click()
    matrix(c,"homework-start","#hwSetup")
    problems=[(s,k,v) for s,r in report.items() for k,v in r['layout'].items() if any(v.values())]
    print("Messungen",sum(len(v['layout']) for v in report.values()),"mit Hinweisen",len(problems))
    assert not problems,problems[:5]
    assert not any(r["axe"] for r in report.values()),"Siehe layout.json"


if __name__=="__main__":
    run(test)
