#!/usr/bin/env bash


set -euo pipefail


rm -f /profile/SingletonLock /profile/SingletonSocket /profile/SingletonCookie


socat TCP-LISTEN:9223,fork,reuseaddr TCP:127.0.0.1:9222 &


xvfb-run --auto-servernum --server-args="-screen 0 1280x800x24" \
  chromium \
    --no-sandbox \
    --no-first-run \
    --no-default-browser-check \
    --disable-features=Translate,MediaRouter \
    --user-data-dir=/profile \
    --remote-debugging-port=9222 \
    --remote-allow-origins='*' \
    --window-size=1280,800 \
    --window-position=0,0 \
    about:blank &


wait -n
exit 1
