"""Berechtigungstests nur für einen lokalen Firestore-Emulator mit firestore.rules.
FIRESTORE_EMULATOR_HOST=127.0.0.1:8904 python3 tools/team_rules_test.py
"""
import base64
import json
import os
import re
import secrets
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen

host = os.environ.get("FIRESTORE_EMULATOR_HOST", "")
if not re.fullmatch(r"(?:localhost|127\.0\.0\.1):\d+", host):
    raise SystemExit("FIRESTORE_EMULATOR_HOST muss auf einen lokalen Emulator zeigen.")
project = "demo-coaching"
root = f"projects/{project}/databases/(default)/documents"
base = f"http://{host}/v1/{root}"
suffix = secrets.token_hex(4)
head, assistant, stranger, kid, sibling = [name+suffix for name in ("head", "coach", "other", "kid", "sib")]


def encoded(data):
    return base64.urlsafe_b64encode(json.dumps(data).encode()).decode().rstrip("=")


def token(uid, anonymous=False):
    # Der lokale Emulator akzeptiert unsignierte Testidentitäten.
    now = int(time.time())
    claims = dict(sub=uid, user_id=uid, iat=now, auth_time=now, exp=now+3600, aud=project,
                  iss="https://securetoken.google.com/"+project,
                  firebase={"sign_in_provider": "anonymous" if anonymous or uid in (kid, sibling) else "password", "identities": {}})
    if not anonymous and uid not in (kid, sibling):
        claims.update(email=uid+"@example.org", email_verified=True)
    return encoded({"alg": "none", "typ": "JWT"})+"."+encoded(claims)+"."


def check(uid, method, path, body=None, denied=False, anonymous=False):
    headers = {"Content-Type": "application/json"}
    if uid:
        headers["Authorization"] = "Bearer "+token(uid, anonymous)
    req = Request(base+("" if path.startswith(":") else "/")+path,
                  json.dumps(body).encode() if body is not None else None, headers, method=method)
    try:
        with urlopen(req, timeout=5) as res:
            data = json.loads(res.read() or "{}")
    except HTTPError as e:
        if e.code == 403 and denied:
            return
        raise AssertionError((uid, method, path, e.code, e.read())) from e
    assert not denied, (uid, method, path, "unerwartet erlaubt")
    return data


def fields(**kw):
    return {"fields": {k: ({"integerValue": str(v)} if isinstance(v, int) else
                           {"stringValue": v} if isinstance(v, str) else v) for k, v in kw.items()}}


def write(path, doc):
    return {"update": dict(doc, name=root+"/"+path)}


def delete(path):
    return {"delete": root+"/"+path}


def commit(uid, *writes, denied=False):
    return check(uid, "POST", ":commit", {"writes": writes}, denied)


def run():
    code = "".join(secrets.choice("ABCDEFGHJKMNPQRSTUVWXYZ23456789") for _ in range(12))
    team = "teams/"+code
    task = secrets.token_hex(8)
    task_path = team+"/tasks/"+task
    roster = team+"/roster"
    player = roster+"/"+kid
    invite_id = secrets.token_hex(16)
    invite = team+"/invites/"+invite_id
    role = lambda uid: f"accounts/{uid}/coaching/{code}"
    for uid in (head, assistant, stranger):
        check(uid, "PATCH", "accounts/"+uid, fields(consent=1, teams=""))
    create = write(team, fields(board="hw_"+secrets.token_hex(8), name="U12"))
    commit(head, create, denied=True)
    commit(head, create, write(role(head), fields(role="head")))
    check(head, "GET", "accounts/"+head+"/coaching")
    check(stranger, "GET", role(head), denied=True)
    check(None, "GET", team)
    check(head, "GET", "teams", denied=True)
    commit(stranger, write(role(stranger), fields(role="head")), denied=True)
    print("Team und private Rollenzuordnung OK")
    exp = int(time.time()*1000)+3600000
    invitation = fields(email=assistant+"@example.org", exp=exp, uid="")
    check(head, "PATCH", invite, fields(email=assistant+"@example.org", exp=exp-7200000, uid=""), denied=True)
    check(head, "PATCH", invite, fields(email=assistant+"@example.org", exp=exp+172800000, uid=""), denied=True)
    # Bereits verschickter Link läuft zwischen Abruf und Annahme ab.
    check(head, "PATCH", invite, fields(email=assistant+"@example.org", exp=int(time.time()*1000)+1500, uid=""))
    check(assistant, "GET", invite)
    time.sleep(1.6)
    check(assistant, "GET", invite, denied=True)
    check(head, "DELETE", invite)
    check(head, "PATCH", invite, invitation)
    check(stranger, "GET", invite, denied=True)
    check(assistant, "GET", invite)
    check(assistant, "GET", team+"/invites", denied=True)
    def accept(user, denied):
        claim = write(invite, fields(uid=user))
        claim["updateMask"] = {"fieldPaths": ["uid"]}
        commit(user, claim, write(role(user), fields(role="assistant", token=invite_id)), denied=denied)
    accept(stranger, True)
    check(assistant, "GET", roster, denied=True)
    commit(assistant, write(role(assistant), fields(role="assistant", token=invite_id)), denied=True)
    accept(assistant, False)
    check(assistant, "PATCH", role(assistant), fields(role="head"), denied=True)
    check(head, "DELETE", invite, denied=True)
    check(assistant, "PATCH", team+"/invites/"+secrets.token_hex(16), invitation, denied=True)
    close = write(team, fields(closed={"booleanValue": True}))
    commit(assistant, close, delete(role(head)), denied=True)
    print("Persönliche Einladung und Rollen OK")
    homework = fields(theme="ecke", txt="", due="", selection="", level=1, rounds=5, ts=1)
    check(stranger, "PATCH", task_path, homework, denied=True)
    check(assistant, "PATCH", task_path, homework)
    check(None, "GET", team+"/tasks")
    empty = fields(name="Sam", best={"mapValue": {"fields": {}}})
    check(None, "PATCH", player, empty, denied=True)
    check(kid, "PATCH", player, empty)
    check(kid, "GET", player)
    for uid in (kid, sibling, stranger, None):
        check(uid, "GET", roster, denied=True)
    check(sibling, "GET", player, denied=True)
    check(assistant, "GET", roster)
    check(head, "GET", roster)
    def score(n):
        return fields(task=task, best={"mapValue": fields(**{task: n})})
    mask = "?currentDocument.exists=true&updateMask.fieldPaths=task&updateMask.fieldPaths=best.%60"+task+"%60"
    play_mask = mask+"&updateMask.fieldPaths=bestPlay.%60"+task+"%60"

    def play_score(n, mode, recorded=None):
        body = score(n)
        attempt = {"mapValue": fields(score=n if recorded is None else recorded, mode=mode)}
        body["fields"]["bestPlay"] = {"mapValue": fields(**{task: attempt})}
        return body

    check(kid, "PATCH", player+mask, score(2))
    check(kid, "PATCH", player+play_mask, play_score(2, 4), denied=True)
    check(kid, "PATCH", player+play_mask, play_score(3, 6), denied=True)
    check(kid, "PATCH", player+play_mask, play_score(3, 4, recorded=2), denied=True)
    unexpected = play_score(3, 4)
    extra_task = secrets.token_hex(8)
    unexpected["fields"]["bestPlay"]["mapValue"]["fields"][extra_task] = unexpected["fields"]["bestPlay"]["mapValue"]["fields"][task]
    check(kid, "PATCH", player+play_mask+"&updateMask.fieldPaths=bestPlay.%60"+extra_task+"%60", unexpected, denied=True)
    check(kid, "PATCH", player+play_mask, play_score(4, 5))
    check(kid, "PATCH", player+play_mask, play_score(4, 4), denied=True)
    check(kid, "PATCH", player+play_mask, play_score(3, 4), denied=True)
    check(sibling, "PATCH", player+play_mask, play_score(5, 4), denied=True)
    check(kid, "PATCH", player+mask, score(4))
    check(kid, "PATCH", player+mask, score(5))
    report = check(assistant, "GET", player)["fields"]
    assert report["best"]["mapValue"]["fields"][task]["integerValue"] == "5"
    assert report["bestPlay"]["mapValue"]["fields"][task]["mapValue"]["fields"] == fields(score=4, mode=5)["fields"]
    check(kid, "PATCH", player+mask, score(3), denied=True)
    check(kid, "PATCH", player+mask, score(6), denied=True)
    check(sibling, "PATCH", player+mask, score(5), denied=True)
    check(assistant, "DELETE", player, denied=True)
    check(sibling, "DELETE", player, denied=True)
    check(head, "PATCH", player+mask, score(5), denied=True)
    check(kid, "DELETE", player)
    print("Private Liste, Einzelzugriff und Bestwerte OK")
    check(assistant, "DELETE", task_path)
    commit(head, delete(invite), delete(role(assistant)))
    check(assistant, "GET", roster, denied=True)
    check(assistant, "PATCH", task_path, homework, denied=True)
    check(head, "PATCH", invite, invitation)
    accept(assistant, False)
    commit(assistant, delete(invite), delete(role(assistant)))
    check(assistant, "GET", roster, denied=True)
    commit(head, close, delete(role(head)))
    check(kid, "PATCH", player, empty, denied=True)
    check(None, "GET", team+"/tasks", denied=True)
    print("Widerruf und Auflösen OK")


if __name__ == "__main__":
    run()
