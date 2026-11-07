#!/usr/bin/env bash
# Single source of truth for commit rules. Used by .githooks/commit-msg and CI.
#
#   lint-commit.sh <subject>           file paths on stdin, one per line
#   lint-commit.sh <subject> --title   check the subject format only (PR title)
#
# Rules:
#   subject = <type>(<plugin>): <subject>   plugin = a dir under plugins/, or "repo"
#   scope <plugin> -> every file must be under plugins/<plugin>/
#   scope repo     -> no file may be under plugins/
# Why paths: release-please assigns a commit to a plugin by the files it touches,
# so a commit that spans plugins would bump all of them with one type.

set -u

subject=${1:?usage: lint-commit.sh <subject> [--title]}
mode=${2:-}

root=$(git rev-parse --show-toplevel)
files=$(cat)
# Plugins named in the paths count too, so a commit that deletes a plugin can use its scope.
scopes=$( { ls "$root/plugins"; printf '%s\n' "$files" | sed -n 's|^plugins/\([^/]*\)/.*|\1|p'; } | sort -u | paste -sd'|' -)
re="^(feat|fix|perf|refactor|docs|test|chore|ci|build|style|revert)\(($scopes|repo)\)!?: .+"

if ! [[ $subject =~ $re ]]; then
  echo "bad subject: $subject" >&2
  echo "expected: <type>(<plugin>): <subject>" >&2
  echo "types:    feat fix perf refactor docs test chore ci build style revert" >&2
  echo "plugin:   $(echo "$scopes" | tr '|' ' ') or repo (root-level changes)" >&2
  exit 1
fi

[ "$mode" = --title ] && exit 0

scope=${BASH_REMATCH[2]}
bad=0
while IFS= read -r file; do
  [ -z "$file" ] && continue
  if [ "$scope" = repo ]; then
    case $file in plugins/*) echo "scope repo but touches $file" >&2; bad=1 ;; esac
  else
    case $file in plugins/"$scope"/*) ;; *) echo "scope $scope but touches $file" >&2; bad=1 ;; esac
  fi
done <<< "$files"

if [ "$bad" = 1 ]; then
  echo "split into one commit per plugin (git commit -p), or fix the scope" >&2
  exit 1
fi
