set -Eeuo pipefail
BASE=https://platform.swd.sh
DELIVERY=575168b9-e1c0-40b8-b728-8973532f4882
REASON="Invoice 73 PDF (Suzan Dlouhy, cfc27d10) is identified by its filename; enrichment no longer rejects the shared number"
JAR=$(mktemp)
trap 'rm -f "$JAR"' EXIT

read -rp "Owner email: " EMAIL
read -rsp "Password: " PASSWORD; echo
status=$(curl -sS -o /dev/null -w '%{http_code}' -c "$JAR" -b "$JAR" \
  --data-urlencode "email=$EMAIL" --data-urlencode "password=$PASSWORD" "$BASE/api/auth/login")
unset PASSWORD
[ "$status" = 200 ] || { echo "Login failed ($status)"; exit 1; }

echo "== Delivery before"
before=$(curl -sS -c "$JAR" -b "$JAR" "$BASE/api/connectors/sftp-deliveries/$DELIVERY")
echo "$before"
state=$(printf '%s' "$before" | jq -r '.delivery.state')
version=$(printf '%s' "$before" | jq -r '.delivery.version')
[ "$state" = HELD ] || { echo "Delivery is $state, not HELD; nothing to retry"; exit 1; }
XSRF=$(awk '$6=="XSRF-TOKEN"{print $7}' "$JAR" | tail -1)

echo "== Authorize retry at version $version"
curl -sS -w '\nHTTP %{http_code}\n' -c "$JAR" -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" \
  -H 'Content-Type: application/json' \
  --data "$(jq -n --argjson v "$version" --arg r "$REASON" '{expectedVersion:$v, reason:$r}')" \
  "$BASE/api/connectors/sftp-deliveries/$DELIVERY/retry"

echo "== Run the CTB SFTP poll now"
curl -sS -w 'HTTP %{http_code}\n' -c "$JAR" -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" \
  "$BASE/api/connectors/ctb/sftp/run"
sleep 60

echo "== Delivery after"
curl -sS -b "$JAR" "$BASE/api/connectors/sftp-deliveries/$DELIVERY" | jq '.delivery'
curl -sS -o /dev/null -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" "$BASE/api/auth/logout" || true
