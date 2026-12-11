set -Eeuo pipefail
BASE=${GOLDYS_BASE:-https://platform.swd.sh}
JAR=$(mktemp)
trap 'rm -f "$JAR"' EXIT

read -rp "Owner email: " EMAIL
read -rsp "Password: " PASSWORD; echo
status=$(curl -sS -o /dev/null -w '%{http_code}' -c "$JAR" -b "$JAR" \
  --data-urlencode "email=$EMAIL" --data-urlencode "password=$PASSWORD" "$BASE/api/auth/login")
unset PASSWORD
[ "$status" = 200 ] || { echo "Login failed ($status)"; exit 1; }

echo "== Connector health before"
curl -sS -c "$JAR" -b "$JAR" "$BASE/api/connectors"; echo
XSRF=$(awk '$6=="XSRF-TOKEN"{print $7}' "$JAR" | tail -1)

echo "== Dry run: failed runs a later run proves (same bytes, or same connector, scope and venue day)"
curl -sS -w '\nHTTP %{http_code}\n' -c "$JAR" -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" \
  "$BASE/api/connectors/runs/close-proven?dryRun=true"

read -rp "Record these closures? Type CLOSE to continue: " CONFIRM
if [ "$CONFIRM" = CLOSE ]; then
  echo "== Closing"
  curl -sS -w '\nHTTP %{http_code}\n' -c "$JAR" -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" \
    "$BASE/api/connectors/runs/close-proven?dryRun=false"
  echo "== Remaining after (dry run)"
  curl -sS -w '\nHTTP %{http_code}\n' -c "$JAR" -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" \
    "$BASE/api/connectors/runs/close-proven?dryRun=true"
else
  echo "Nothing recorded."
fi

echo "== Connector health after"
curl -sS -b "$JAR" "$BASE/api/connectors"; echo
curl -sS -o /dev/null -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" "$BASE/api/auth/logout" || true
