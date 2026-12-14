#!/usr/bin/env bash
# Lokaler Testlauf für Issue 110. Einrichtung siehe docs/QA-110.md.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${FIRESTORE_EMULATOR_HOST:?Lokalen Emulator mit firestore.rules starten}"
if [[ ! $FIRESTORE_EMULATOR_HOST =~ ^(localhost|127\.0\.0\.1):[0-9]+$ ]]; then
  echo 'Nur ein lokaler Firestore-Emulator ist zulässig.' >&2
  exit 1
fi
deps="${QA_DEPS:-node_modules}"
export THREE="${THREE:-$deps/three/build/three.min.js}"
export QA_QR="${QA_QR:-$deps/qrcode-generator/qrcode.js}"
export QA_JSQR="${QA_JSQR:-$deps/jsqr/dist/jsQR.js}"
export QA_AXE="${QA_AXE:-$deps/axe-core/axe.min.js}"
export QA_OUT="${QA_OUT:-$(mktemp -d)}"
export QA_ALL_SHOTS="${QA_ALL_SHOTS:-1}"
for file in "$THREE" "$QA_QR" "$QA_JSQR" "$QA_AXE"; do
  [[ -f $file ]] || { echo "Datei fehlt – $file" >&2; exit 1; }
done
mkdir -p "$QA_OUT"
echo "Ergebnisse in $QA_OUT"
run_test() {
  local name=$1
  shift
  echo "Prüfe $name"
  "$@" 2>&1 | tee "$QA_OUT/$name.log"
}
run_test rules python3 -u tools/team_rules_test.py
run_test flow python3 -u tools/coach_flow_test.py
run_test load python3 -u tools/coach_load_test.py
run_test layout python3 -u tools/coach_layout_test.py
run_test team env TEAM_SHOTS="$QA_OUT/team" python3 -u tools/team_test.py "$THREE" "$QA_QR"
run_test hw python3 -u tools/homework_test.py "$THREE" "$QA_QR"
run_test acc python3 -u tools/account_test.py "$THREE" "$QA_OUT/accounts"
run_test scenarios python3 -u tools/scenarios_test.py --three "$THREE" ${CHROME:+--chrome "$CHROME"}
run_test shot node tools/shot_outcome_test.cjs
