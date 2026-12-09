#!/usr/bin/env bash
# Uploads the coming-soon Worker and routes the bare domain and www to it.
# Needs CLOUDFLARE_API_TOKEN with Workers Scripts:Edit on the account and
# Workers Routes:Edit on the stylistscenter.com zone.
#
# The secrets EXPORT_KEY, IP_SALT and NOTIFY_TO are set once, outside this
# script (see README.md); keep_bindings carries them over on every redeploy.
set -euo pipefail
cd "$(dirname "$0")"

ACCOUNT_ID=b6f23feffab514f891954834a582edab
ZONE_ID=9098f6853623d7a534710ff8251a7fde
SCRIPT=stylistscenter-coming-soon
# D1 database "stylistscenter-testers" (schema.sql), holding tester sign-ups.
D1_ID=0e078b03-a214-4614-8a17-a14a00b61019
API=https://api.cloudflare.com/client/v4
AUTH=(-H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN:?set CLOUDFLARE_API_TOKEN}")

# text/plain parts become Text modules, application/octet-stream Data modules
# (an ArrayBuffer), which is what worker.js imports.
curl -fsS -X PUT "$API/accounts/$ACCOUNT_ID/workers/scripts/$SCRIPT" "${AUTH[@]}" \
  -F "metadata={\"main_module\":\"worker.js\",\"compatibility_date\":\"2026-12-01\",\"bindings\":[{\"type\":\"d1\",\"name\":\"DB\",\"id\":\"$D1_ID\"},{\"type\":\"send_email\",\"name\":\"NOTIFY\"}],\"keep_bindings\":[\"secret_text\"]};type=application/json" \
  -F 'worker.js=@worker.js;type=application/javascript+module' \
  -F 'notify.js=@notify.js;type=application/javascript+module' \
  -F 'index.html=@index.html;type=text/plain' \
  -F 'logo.png=@logo.png;type=application/octet-stream' \
  -F 'icon.png=@icon.png;type=application/octet-stream' >/dev/null
echo "uploaded $SCRIPT"

existing=$(curl -fsS "$API/zones/$ZONE_ID/workers/routes" "${AUTH[@]}")
for pattern in 'stylistscenter.com/*' 'www.stylistscenter.com/*'; do
  if PATTERN="$pattern" python3 -c 'import json,os,sys; sys.exit(0 if any(r["pattern"] == os.environ["PATTERN"] for r in json.load(sys.stdin)["result"]) else 1)' <<<"$existing"; then
    echo "route $pattern already set"
  else
    curl -fsS -X POST "$API/zones/$ZONE_ID/workers/routes" "${AUTH[@]}" \
      -H 'Content-Type: application/json' \
      --data "{\"pattern\":\"$pattern\",\"script\":\"$SCRIPT\"}" >/dev/null
    echo "route $pattern added"
  fi
done
