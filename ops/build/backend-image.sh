#!/usr/bin/env bash
set -euo pipefail
repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)
cd "$repo/backend"
./gradlew clean bootJar --no-daemon
docker build --target prebuilt "$@" .
