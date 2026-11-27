#!/usr/bin/env bash
set -euo pipefail
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/common.sh"

SKILL_SRC="$ROOT/skill/ports-manager"

target_dir() {
  case "$1" in
    claude) echo "$HOME/.claude/skills/ports-manager" ;;
    codex) echo "$HOME/.codex/skills/ports-manager" ;;
    cursor) echo "$HOME/.cursor/skills/ports-manager" ;;
    agy) echo "$HOME/.gemini/antigravity/skills/ports-manager" ;;
    *) echo "unknown target $1" >&2; return 1 ;;
  esac
}

pick_targets() {
  local choice="${1:-}"
  if [ -z "$choice" ]; then
    echo "Install the ports-manager skill for:" >&2
    echo "  1) claude" >&2
    echo "  2) codex" >&2
    echo "  3) cursor" >&2
    echo "  4) agy" >&2
    echo "  5) all" >&2
    printf "choice [1-5]: " >&2
    read -r choice
  fi
  case "$choice" in
    1 | claude) echo "claude" ;;
    2 | codex) echo "codex" ;;
    3 | cursor) echo "cursor" ;;
    4 | agy) echo "agy" ;;
    5 | all) echo "claude codex cursor agy" ;;
    *) echo "invalid choice $choice" >&2; return 1 ;;
  esac
}

TARGETS="$(pick_targets "${1:-}")"
for t in $TARGETS; do
  DIR="$(target_dir "$t")"
  rm -rf "$DIR"
  mkdir -p "$DIR"
  cp "$SKILL_SRC/SKILL.md" "$DIR/SKILL.md"
  echo "installed skill for $t at $DIR"
done
if ! command -v pmctl >/dev/null 2>&1; then
  echo "pmctl is not on PATH yet, run scripts/install-app.sh so agents can call it"
fi
