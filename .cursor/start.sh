#!/usr/bin/env bash
set -euo pipefail

if (echo >/dev/tcp/127.0.0.1/3000) >/dev/null 2>&1; then
  exit 0
fi

exec npm run dev -- --port 3000
