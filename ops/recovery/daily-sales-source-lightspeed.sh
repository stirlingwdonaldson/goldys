set -Eeuo pipefail
BASE=${BASE:-https://platform.swd.sh}
FROM=${FROM:-2026-01-01}
TO=${TO:-2026-11-01}
CORRECTION="$BASE/api/reconciliation/daily-sales/lightspeed-correction?from=$FROM&to=$TO"
JAR=$(mktemp)
trap 'rm -f "$JAR"' EXIT

read -rp "Owner email: " EMAIL
read -rsp "Password: " PASSWORD; echo
status=$(curl -sS -o /dev/null -w '%{http_code}' -c "$JAR" -b "$JAR" \
  --data-urlencode "email=$EMAIL" --data-urlencode "password=$PASSWORD" "$BASE/api/auth/login")
unset PASSWORD
[ "$status" = 200 ] || { echo "Login failed ($status)"; exit 1; }

months() {
  curl -sS -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" -H 'Content-Type: application/json' \
    --data "{\"metric\":\"sales.gross\",\"range\":{\"from\":\"2026-01-01\",\"to\":\"$TO\",\"calendar\":\"CALENDAR\"},\"grain\":\"MONTH\"}" \
    "$BASE/api/metrics/query"; echo
}

curl -sS -o /dev/null -c "$JAR" -b "$JAR" "$BASE/api/reconciliation/rules"
XSRF=$(awk '$6=="XSRF-TOKEN"{print $7}' "$JAR" | tail -1)

echo "== Current daily-sales rule"
curl -sS -b "$JAR" "$BASE/api/reconciliation/rules"; echo
echo "== Monthly gross sales before"
months
echo "== Dry run $FROM..$TO"
curl -sS -b "$JAR" "$CORRECTION"; echo

read -rp "Apply this correction? Type APPLY: " CONFIRM
[ "$CONFIRM" = APPLY ] || { echo "Not applied"; exit 0; }

echo "== Apply"
curl -sS -w '\nHTTP %{http_code}\n' -c "$JAR" -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" "$CORRECTION"

echo "== Dry run after (expect no retractions or derivations)"
curl -sS -b "$JAR" "$CORRECTION"; echo
echo "== Monthly gross sales after"
months
curl -sS -o /dev/null -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" "$BASE/api/auth/logout" || true
