#!/usr/bin/env bash
# Fails if the Booking Details fixture preview could reach a release build: BOOKING_DETAIL_PREVIEW must be
# declared as __DEV__ (src/config/bookingDetail.ts) and never assigned true anywhere in src/.
# Optional $1: the project root to check (default: this repo).
set -euo pipefail
cd "${1:-$(dirname "$0")/..}"
config=src/config/bookingDetail.ts
fail=0
if ! grep -qE '^export const BOOKING_DETAIL_PREVIEW(: boolean)? = __DEV__;$' "$config"; then
  echo "✖ $config must declare: export const BOOKING_DETAIL_PREVIEW: boolean = __DEV__;"
  grep -n 'BOOKING_DETAIL_PREVIEW' "$config" || true
  fail=1
fi
matches=$(grep -rnE --include='*.ts' --include='*.tsx' 'BOOKING_DETAIL_PREVIEW[^=]*=[^=]*\b(true|!0|!!1)\b' src || true)
if [ -n "$matches" ]; then
  echo "✖ BOOKING_DETAIL_PREVIEW is hard-coded to true (fixture data would ship to users):"
  echo "$matches"
  fail=1
fi
if [ "$fail" -ne 0 ]; then
  exit 1
fi
echo "✔ BOOKING_DETAIL_PREVIEW is __DEV__ only (never true in a release build)"
