set -Eeuo pipefail
BASE=${GOLDYS_BASE:-https://platform.swd.sh}
API="$BASE/api/connectors/lightspeed/historical-repair"
DIR=${1:-/home/stiring/goldys-lightspeed-handoff-20261126/original-downloads}
MANIFEST="$(cd "$(dirname "$0")/../.." && pwd)/backend/src/main/resources/lightspeed-history-20261126.json"
JAR=$(mktemp)
EVIDENCE=$(mktemp -d "${TMPDIR:-/tmp}/goldys-history-missing-XXXXXX")
trap 'rm -f "$JAR"' EXIT

echo "Inserts missing 2025 Lightspeed sale lines from the 13 reviewed exports (MISSING mode only)."
echo "Expected on 11 Dec 2026: 411,260 identities, 41,743 present, 369,517 missing (6,255,353.64)."
echo "Evidence directory: $EVIDENCE"

mapfile -t FILES < <(jq -r '.files[] | "\(.file) \(.sha256)"' "$MANIFEST")
[ "${#FILES[@]}" = 13 ] || { echo "Manifest must list 13 files"; exit 1; }
for entry in "${FILES[@]}"; do
  read -r name expected <<<"$entry"
  actual=$(sha256sum "$DIR/$name" | cut -d' ' -f1)
  [ "$actual" = "$expected" ] || { echo "Hash mismatch for $name; stopped before login"; exit 1; }
done
echo "All 13 export hashes match the committed manifest."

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
    -F "file=@$DIR/$1" -F "mode=MISSING" "$API/manifest-preview" -o "$2"
}

echo "== Before (pending = missing identities per file)"
total=0
for entry in "${FILES[@]}"; do
  read -r name _ <<<"$entry"
  preview "$name" "$EVIDENCE/before-$name.json"
  pending=$(jq -r '.plan.pending' "$EVIDENCE/before-$name.json")
  total=$((total + pending))
  jq -r '"'"$name"': rows=\(.plan.rows) retained=\(.plan.retained) pending=\(.plan.pending)"' "$EVIDENCE/before-$name.json"
done
echo "Total pending: $total"
read -rp "Type APPLY to insert the missing lines: " CONFIRM
[ "$CONFIRM" = APPLY ] || { echo "Stopped before any change."; exit 0; }

for entry in "${FILES[@]}"; do
  read -r name _ <<<"$entry"
  for round in $(seq 1 40); do
    preview "$name" "$EVIDENCE/preview-$name-$round.json"
    pending=$(jq -r '.plan.pending' "$EVIDENCE/preview-$name-$round.json")
    [ "$pending" = 0 ] && break
    sha=$(jq -r '.sha256' "$EVIDENCE/preview-$name-$round.json")
    curl -sS --fail-with-body -c "$JAR" -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" \
      -F "file=@$DIR/$name" -F "mode=MISSING" -F "approvedPreviewSha256=$sha" \
      "$API/manifest-apply" -o "$EVIDENCE/apply-$name-$round.json" \
      || { echo "Apply outcome unknown for $name round $round; keep $EVIDENCE and reconcile receipts before rerunning"; exit 1; }
    jq -r '"'"$name"' round '"$round"': inserted=\(.inserted) remaining=\(.remaining) failure=\(.failure)"' "$EVIDENCE/apply-$name-$round.json"
    [ "$(jq -r '.failure' "$EVIDENCE/apply-$name-$round.json")" = null ] || { echo "Stopped on failure; keep $EVIDENCE"; exit 1; }
  done
done

echo "== After (expect pending=0 for every file)"
for entry in "${FILES[@]}"; do
  read -r name _ <<<"$entry"
  preview "$name" "$EVIDENCE/after-$name.json"
  jq -r '"'"$name"': retained=\(.plan.retained) pending=\(.plan.pending)"' "$EVIDENCE/after-$name.json"
done
curl -sS -o /dev/null -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" "$BASE/api/auth/logout" || true
