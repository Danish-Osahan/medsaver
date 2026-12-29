#!/usr/bin/env bash
# Monthly NPPA ceiling-price refresh (manual; run from the repo root).
#
#   bash scripts/nppa/refresh-nppa.sh              # re-download, re-parse, rebuild JSON, load LOCAL db
#   bash scripts/nppa/refresh-nppa.sh --both       # also load Neon (URL read from /tmp/neonnew_probe.json)
#   bash scripts/nppa/refresh-nppa.sh --json-only  # rebuild the JSON only
#
# Steps:
#   1. Download the three NPPA WPI ceiling-price orders (NLEM 2022 / 2015 / 2011) from nppa.gov.in.
#   2. pdftotext -bbox-layout (poppler-utils) gives word coordinates; parse_nppa.py rebuilds table rows.
#   3. build_comp.py pairs (A)/(B) strengths with molecules; build_json.py applies
#      data/sources/nppa_revisions.json (later review / para-19 orders).
#   4. Load into Postgres (creates nppa_ceiling_prices if missing).
#
# Every April NPPA issues new WPI orders: update the URLs below (and S.O. numbers/dates in
# build_json.py), check https://nppa.gov.in/en/view_more for later ceiling-price revisions and add
# them to data/sources/nppa_revisions.json, then run this script and commit the regenerated JSON.
#
# Why not a cron? vercel.json crons do not run on Netlify, and parsing gazette PDFs needs
# poppler-utils, so the refresh is a documented monthly script rather than a scheduled function.
set -euo pipefail
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="$(mktemp -d)"
cd "$WORK"

curl -sSL -m 120 -A "Mozilla/5.0" -o nlem2022.pdf "https://nppa.gov.in/storage/uploads/tender/0fd8be342c35d5a46a13b281cadc5e4f.pdf"
curl -sSL -m 120 -A "Mozilla/5.0" -o nlem2015.pdf "https://nppa.gov.in/storage/uploads/tender/0d883ca9b600c8a13cec452376176fc4.pdf"
curl -sSL -m 120 -A "Mozilla/5.0" -o nlem2011.pdf "https://nppa.gov.in/storage/uploads/tender/99a121ab98c1267e155d9cdbac87a654.pdf"
for k in nlem2022 nlem2015 nlem2011; do pdftotext -bbox-layout "$k.pdf" "$k.bbox.html"; done

python3 "$REPO/scripts/nppa/parse_nppa.py" nlem2022.bbox.html nlem2022 nlem2015.bbox.html nlem2015 nlem2011.bbox.html nlem2011 > raw.json
sed "s#/workspace/medsaver-nppa/#$WORK/#g" "$REPO/scripts/nppa/build_comp.py" > build_comp.py
python3 build_comp.py
python3 "$REPO/scripts/nppa/build_json.py" built.json "$REPO/data/sources/nppa_ceiling_prices.json"

cd "$REPO"
case "${1:-}" in
  --json-only) exit 0 ;;
  --both) npx tsx scripts/nppa/load-nppa.ts --both ;;
  *) npx tsx scripts/nppa/load-nppa.ts ;;
esac
