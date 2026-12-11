#!/usr/bin/env bash
# 依存の導入・型チェック・成果物を消してからのビルド・xrift check を順に行う。
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."

git diff --check "$(git hash-object -t tree /dev/null)" HEAD
npm ci --no-audit --no-fund
npm run typecheck
node --test scripts/check-assets.test.mjs scripts/check-report.test.mjs
rm -rf -- dist
npm run build

raw="$(mktemp)"
report="$(mktemp)"
trap 'rm -f -- "$raw" "$report"' EXIT
# 種類（world / item）を書かない。書くと --build・--json が親のコマンドに取られて子に渡らない（xrift-poc #57）。
status=0
xrift check --json > "$raw" || status=$?
# CLI 0.26.0 は新しい版があると更新通知を stdout に出し、権限の警告も stdout に出す。
# JSON は 1 回の console.log で書かれるので、行頭が { の最初の行から JSON の終わりまでだけを取り出す。
awk '
  !found && /^\{/ { found = 1; print; if ($0 != "{" && $0 ~ /\}[[:space:]]*$/) exit; next }
  found { print; if ($0 ~ /^\}[[:space:]]*$/) exit }
' "$raw" > "$report"
if ! node scripts/check-report.mjs "$report" "$status"; then
  echo '--- xrift check の出力 ---' >&2
  cat -- "$raw" >&2
  exit 1
fi
