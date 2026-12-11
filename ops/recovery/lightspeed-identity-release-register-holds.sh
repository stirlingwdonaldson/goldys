set -Eeuo pipefail
BASE=${GOLDYS_BASE:-https://platform.swd.sh}
RAWS=(
  3a15367c-f116-4f5a-a1bd-c8af272db54d
  b1023b98-430e-49ce-904a-6c6123411e64
)
JAR=$(mktemp)
trap 'rm -f "$JAR"' EXIT

echo "Releases the 260 Lightspeed payment rows held on 9-10 Dec for a register rename."
echo "Run only after the lightspeed-identity release is deployed."
read -rp "Owner email: " EMAIL
read -rsp "Password: " PASSWORD; echo
status=$(curl -sS -o /dev/null -w '%{http_code}' -c "$JAR" -b "$JAR" \
  --data-urlencode "email=$EMAIL" --data-urlencode "password=$PASSWORD" "$BASE/api/auth/login")
unset PASSWORD
[ "$status" = 200 ] || { echo "Login failed ($status)"; exit 1; }

echo "== Outstanding queue before"
curl -sS -c "$JAR" -b "$JAR" "$BASE/api/connectors/lightspeed/payment-recovery?limit=50"; echo
XSRF=$(awk '$6=="XSRF-TOKEN"{print $7}' "$JAR" | tail -1)

for raw in "${RAWS[@]}"; do
  echo "== Held rows before for $raw"
  curl -sS -b "$JAR" "$BASE/api/connectors/lightspeed/payment-recovery/$raw"; echo
  echo "== Retry $raw (register-name-only changes now take the new name)"
  curl -sS -w '\nHTTP %{http_code}\n' -c "$JAR" -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" \
    "$BASE/api/connectors/lightspeed/payment-recovery/$raw/retry"
  echo "== Held rows after for $raw"
  curl -sS -b "$JAR" "$BASE/api/connectors/lightspeed/payment-recovery/$raw"; echo
done

echo "== Outstanding queue after"
curl -sS -b "$JAR" "$BASE/api/connectors/lightspeed/payment-recovery?limit=50"; echo
echo "Check: the retry correction runs carry no PAYMENT_REVISION_HELD note for register_name."
curl -sS -o /dev/null -b "$JAR" -X POST -H "X-XSRF-TOKEN: $XSRF" "$BASE/api/auth/logout" || true
