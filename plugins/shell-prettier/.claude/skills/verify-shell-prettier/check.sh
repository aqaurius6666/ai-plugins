#!/usr/bin/env bash
# Local checks for the shell-prettier plugin. No live Claude session: the engine is the test kit's stub.
# Usage: check.sh <subcommand> [name]   (name: short tag for one run, e.g. run1)
#   doctor        read-only: claude present, plugin dir and manifest found
#   run <name>    claude plugin test + claude plugin validate, logs to the evidence dir
set -uo pipefail

PLUGIN=shell-prettier
DIR="$(cd "$(dirname "$0")/../../.." && pwd)"
cmd="${1:?subcommand}"
cd "$DIR"

case "$cmd" in
doctor)
  command -v claude >/dev/null && echo "ok   $(claude --version)" || echo "FAIL claude not on PATH"
  grep -q "\"name\": \"$PLUGIN\"" .claude-plugin/plugin.json && echo "ok   manifest $DIR/.claude-plugin/plugin.json" || echo "FAIL manifest name is not $PLUGIN"
  echo "info version $(grep -o '"version": "[^"]*"' .claude-plugin/plugin.json)"
  echo "info test files: $(find . -path ./node_modules -prune -o \( -name '*.test.ts' -o -name '*.test.tsx' \) -print | wc -l | tr -d ' ')"
  ;;
run)
  name="${2:?name}"
  ev="${HOME}/.claude/${PLUGIN}/verify/${name}"
  mkdir -p "$ev"
  claude plugin test . >"$ev/plugin-test.log" 2>&1; s1=$?
  claude plugin validate . >"$ev/validate.log" 2>&1; s2=$?
  {
    echo "plugin  $PLUGIN $(grep -o '"version": "[^"]*"' .claude-plugin/plugin.json)"
    echo "commit  $(git rev-parse --short HEAD)$(git diff --quiet -- . || echo ' +dirty')"
    echo "claude  $(claude --version)"
    echo "date    $(date -u +%FT%TZ)"
    echo "plugin-test     exit $s1  $(grep -E '^ *[0-9]+ (pass|fail)' "$ev/plugin-test.log" | tr -s ' \n' ' ')"
    echo "plugin-validate exit $s2  $(tail -1 "$ev/validate.log")"
    grep '^(fail)' "$ev/plugin-test.log" | sed 's/^/failed  /'
  } >"$ev/summary.txt"
  cat "$ev/summary.txt"
  echo "evidence: $ev"
  [ "$s1" = 0 ] && [ "$s2" = 0 ]
  ;;
*)
  echo "unknown subcommand: $cmd" >&2
  exit 2
  ;;
esac
