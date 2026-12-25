#!/usr/bin/env bash
# Tests a running shop from the outside, like a customer: pages, products, and a demo order.
#   ./scripts/smoke-test.sh http://localhost:8080
#   ./scripts/smoke-test.sh http://<ALB address>
set -euo pipefail
URL="${1:?usage: $0 <url>}"
URL="${URL%/}"

check() { # check <description> <expected text> <curl arguments...>
  local name="$1" expected="$2" body
  shift 2
  if body="$(curl -sS -m 10 "$@")" && [[ "$body" == *"$expected"* ]]; then
    echo "ok    $name"
  else
    echo "FAIL  $name"
    echo "      expected: $expected"
    echo "      got:      ${body:0:300}"
    exit 1
  fi
}

ORDER='{"customer":{"name":"Smoke Test","email":"smoke@example.com","address":"1 Test Street"},"items":[{"productId":7,"quantity":2,"priceCents":1}]}'

check "homepage"                   '<div id="root">'     "$URL/"
check "React route /cart"          '<div id="root">'     "$URL/cart"
check "backend is alive"           '"status":"ok"'       "$URL/api/health"
check "backend reaches database"   '"database":"ok"'     "$URL/api/health/ready"
check "product list"               'Coffee Mug'          "$URL/api/products"
check "product details"            '"id":7'              "$URL/api/products/7"
check "invalid order is refused"   'Invalid request'     -X POST -H 'Content-Type: application/json' -d '{"items":[]}' "$URL/api/orders"

CREATED="$(curl -sS -m 10 -X POST -H 'Content-Type: application/json' -d "$ORDER" "$URL/api/orders")"
ID="$(sed -n 's/^{"id":"\([0-9a-f-]*\)".*/\1/p' <<< "$CREATED")"
[[ -n "$ID" ]] || { echo "FAIL  create order: $CREATED"; exit 1; }
echo "ok    create order ($ID)"
# 2 mugs x 1450 cents. The fake price in the request (1 cent) must be ignored.
check "order is saved, real price" '"totalCents":2900'   "$URL/api/orders/$ID"
echo "All checks passed"
