set -Eeuo pipefail
BASE=${GOLDYS_BASE:-https://platform.swd.sh}
API="$BASE/api/connectors/lightspeed/split-tender-correction"
JAR=$(mktemp)
EVIDENCE=$(mktemp -d "${TMPDIR:-/tmp}/goldys-split-tender-XXXXXX")
trap 'rm -f "$JAR"' EXIT

summary() {
  jq -r '"sha256=\(.sha256) sales=\(.plan.sales) lines=\(.plan.lines) dates=\(.plan.tradingDates) amountBefore=\(.plan.amountBefore) amountAfter=\(.plan.amountAfter) heldSales=\(.plan.heldSales|length)"' "$1"
}

echo "Divides Lightspeed sale lines that payment-joined reports multiplied by the payment count."
echo "Expected on 11 Dec 2026: 748 sales, 5,711 lines, 415 dates, sale-line amount down by 218,396.62."
echo "Evidence directory: $EVIDENCE"
read -rp "Owner email: " EMAIL
read -rsp "Password: " PASSWORD; echo
status=$(curl -sS -o /dev/null -w '%{http_code}' -c "$JAR" -b "$JAR" \
  --data-urlencode "email=$EMAIL" --data-urlencode "password=$PASSWORD" "$BASE/api/auth/login")
unset PASSWORD
[ "$status" = 200 ] || { echo "Login failed ($status)"; exit 1; }
curl -sS -o /dev/null -c "$JAR" -b "$JAR" "$BASE/api/connectors/lightspeed/payment-recovery?limit=1"
XSRF=$(awk '$6=="XSRF-TOKEN"{print $7}' "$JAR" | tail -1)

preview() {
  curl -sS --fail-with-body -c "$JAR" -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" \
    "$API/preview" -o "$1"
}

preview "$EVIDENCE/preview-before.json"
echo "== Before"
summary "$EVIDENCE/preview-before.json"
read -rp "Type APPLY to correct these lines: " CONFIRM
[ "$CONFIRM" = APPLY ] || { echo "Stopped before any change."; exit 0; }

for round in 1 2 3 4 5; do
  preview "$EVIDENCE/preview-$round.json"
  lines=$(jq -r '.plan.lines' "$EVIDENCE/preview-$round.json")
  [ "$lines" = 0 ] && break
  sha=$(jq -r '.sha256' "$EVIDENCE/preview-$round.json")
  curl -sS --fail-with-body -c "$JAR" -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" \
    --data-urlencode "approvedPreviewSha256=$sha" "$API/apply" -o "$EVIDENCE/apply-$round.json"
  jq -r '"round '"$round"': planRaw=\(.planRawId) sales=\(.correctedSales) lines=\(.correctedLines) remaining=\(.remaining) failure=\(.failure)"' "$EVIDENCE/apply-$round.json"
  [ "$(jq -r '.failure' "$EVIDENCE/apply-$round.json")" = null ] || { echo "Stopped on failure; keep $EVIDENCE"; exit 1; }
done

preview "$EVIDENCE/preview-after.json"
echo "== After (expect lines=0; held sales stay for review)"
summary "$EVIDENCE/preview-after.json"
curl -sS -o /dev/null -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" "$BASE/api/auth/logout" || true
