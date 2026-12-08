#!/usr/bin/env bash
# Builds the test copy: the app with an in-memory Supabase and seeded family data (no real accounts).
# Usage: tools/test-copy/build.sh OUT_DIR     (then publish OUT_DIR/index.html with the files beside it)
set -euo pipefail
OUT=${1:?usage: build.sh OUT_DIR}
cd "$(dirname "$0")/../.."
HERE=tools/test-copy
rm -rf "$OUT"; mkdir -p "$OUT/engine"
for f in auth-gate.js auth.css auth-hero.webp chess-theme.css chess-blunder-check.json chess-chat.js chess-clock.js chess-online.js chess-plan.css \
         chess-plan.js chess-puzzles-dev.json chess-sheet-swipe.js chess-review-analysis.js chess-skin.css chess-social.css chess-social.js \
         chess-stats.css chess-stats.js chess-stockfish.js chess-sw.js chess-training.css chess-training.js chess-voice.js config.js; do
  cp "$f" "$OUT/$f"
done
mkdir -p "$OUT/fonts"; cp fonts/geist.woff2 fonts/geist-mono.woff2 "$OUT/fonts/"
cp engine/stockfish-18-lite-single.js engine/stockfish-18-lite-single.wasm "$OUT/engine/"
# .bin can't be published as an artifact file: ship the endgame tables as .wasm and point the fetch there
for t in kpk kqk krk; do cp "endgame-$t.bin" "$OUT/endgame-$t.wasm"; done
sed -i "s/k\.bin?v=1/k.wasm?v=1/" "$OUT/chess-training.js"
grep -q "k.wasm?v=1" "$OUT/chess-training.js" || { echo "endgame fetch patch missed" >&2; exit 1; }
# the same in-memory Supabase the browser tests use
sed '1s#.*#/* In-memory stand-in for supabase-js: the test copy runs with no real accounts or data. */#' tests/e2e/mock-supabase.js > "$OUT/demo-supabase.js"
# page: preview flag + mock + seed right after <head>; no manifest, no real supabase-js; test title
awk -v inj="$HERE/seed.html" '{print} /^<head>$/ && !done {while ((getline l < inj) > 0) print l; done=1}' index.html \
  | grep -v '<link rel="manifest"' \
  | grep -v 'cdn.jsdelivr.net/npm/@supabase/supabase-js' \
  | sed 's#<title>Chess</title>#<title>Chess Test Build</title>#' > "$OUT/index.html"
grep -q 'demo-supabase.js' "$OUT/index.html" && grep -q 'Chess Test Build' "$OUT/index.html" || { echo "page patch missed" >&2; exit 1; }
echo "built $OUT"
