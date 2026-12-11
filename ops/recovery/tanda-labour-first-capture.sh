set -Eeuo pipefail
BASE=${GOLDYS_BASE:-https://platform.swd.sh}
FROM=2026-11-23
TO=$(TZ=Australia/Melbourne date +%F)
JAR=$(mktemp)
trap 'rm -f "$JAR"' EXIT

read -rp "Owner email: " EMAIL
read -rsp "Password: " PASSWORD; echo
status=$(curl -sS -o /dev/null -w '%{http_code}' -c "$JAR" -b "$JAR" \
  --data-urlencode "email=$EMAIL" --data-urlencode "password=$PASSWORD" "$BASE/api/auth/login")
unset PASSWORD
[ "$status" = 200 ] || { echo "Login failed ($status)"; exit 1; }

tanda_status() {
  curl -sS -b "$JAR" "$BASE/api/connectors" \
    | python3 -c 'import json,sys; print(json.dumps([c for c in json.load(sys.stdin) if c.get("connectorName")=="tanda-api"], indent=1))'
}
labour() {
  curl -sS -b "$JAR" "$BASE/api/labour/summary?from=$FROM&to=$TO" \
    | python3 -c 'import json,sys; d=json.load(sys.stdin); print(json.dumps({k:d.get(k) for k in ("scheduledHours","actualHours","labourCost","fohLabourCostPercent","bohLabourCostPercent","notices")}, indent=1))'
}

echo "== Tanda connector before"
tanda_status
echo "== Labour $FROM..$TO before"
labour
XSRF=$(awk '$6=="XSRF-TOKEN"{print $7}' "$JAR" | tail -1)

echo "== Run Tanda capture now"
curl -sS -w '\nHTTP %{http_code}\n' -c "$JAR" -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" \
  "$BASE/api/connectors/TANDA/run"
for _ in $(seq 1 60); do
  sleep 5
  state=$(curl -sS -b "$JAR" "$BASE/api/connectors" \
    | python3 -c 'import json,sys; print(next((c.get("status","") for c in json.load(sys.stdin) if c.get("connectorName")=="tanda-api"), ""))')
  [ "$state" != running ] && break
done

echo "== Tanda connector after"
tanda_status
echo "== Labour $FROM..$TO after"
labour
curl -sS -o /dev/null -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" "$BASE/api/auth/logout" || true
