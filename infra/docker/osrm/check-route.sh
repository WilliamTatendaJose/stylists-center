#!/usr/bin/env bash
# Build-time check that the freshly prepared map can route across Harare.
# If it can't (a truncated download, a broken extract), the build fails and
# Railway keeps the running server, so a bad map never goes live.
# Uses bash's /dev/tcp because the OSRM image has no curl or wget.
set -euo pipefail

osrm-routed --algorithm mld --port 5001 /data/zimbabwe.osrm >/tmp/osrm-check.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT

# Harare CBD to Avondale.
path='/route/v1/driving/31.0335,-17.8252;31.0530,-17.7840?overview=false'
for _ in $(seq 1 30); do
  # Braces keep the 2>/dev/null to this attempt: on a bare exec it would
  # silence every later error message too.
  if { exec 3<>/dev/tcp/127.0.0.1/5001; } 2>/dev/null; then
    printf 'GET %s HTTP/1.0\r\nHost: localhost\r\n\r\n' "$path" >&3
    reply=$(timeout 10 cat <&3 || true)
    exec 3>&-
    if grep -q '"code":"Ok"' <<<"$reply"; then
      distance=$(grep -o '"distance":[0-9.]*' <<<"$reply" | head -1 | cut -d: -f2)
      echo "Route check passed: ${distance} m across Harare."
      exit 0
    fi
    echo "Route check failed. Server replied:" >&2
    head -c 500 <<<"$reply" >&2
    exit 1
  fi
  sleep 1
done
echo "Route check failed: the server didn't start. Its log:" >&2
cat /tmp/osrm-check.log >&2
exit 1
