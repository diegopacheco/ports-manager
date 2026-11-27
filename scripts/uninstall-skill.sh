#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

CHOICE="${1:-}"
if [ -z "$CHOICE" ]; then
  echo "Uninstall the ports-manager skill from:"
  echo "  1) claude"
  echo "  2) codex"
  echo "  3) cursor"
  echo "  4) agy"
  echo "  5) all"
  printf "choice [1-5]: "
  read -r CHOICE
fi
case "$CHOICE" in
  1 | claude) TARGETS="claude" ;;
  2 | codex) TARGETS="codex" ;;
  3 | cursor) TARGETS="cursor" ;;
  4 | agy) TARGETS="agy" ;;
  5 | all) TARGETS="claude codex cursor agy" ;;
  *) echo "invalid choice $CHOICE" >&2; exit 1 ;;
esac
for t in $TARGETS; do
  case "$t" in
    claude) DIR="$HOME/.claude/skills/ports-manager" ;;
    codex) DIR="$HOME/.codex/skills/ports-manager" ;;
    cursor) DIR="$HOME/.cursor/skills/ports-manager" ;;
    agy) DIR="$HOME/.gemini/antigravity/skills/ports-manager" ;;
  esac
  if [ -d "$DIR" ]; then
    rm -rf "$DIR"
    echo "removed skill for $t from $DIR"
  else
    echo "skill for $t was not installed"
  fi
done
