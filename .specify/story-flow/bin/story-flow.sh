#!/usr/bin/env bash
# story-flow: single-story helpers for the speckit-story-to-pr workflow (see ../scripts/story_flow.py).
set -euo pipefail
SELF="$(readlink -f "${BASH_SOURCE[0]}")"
SF="$(dirname "$(dirname "$SELF")")"
ROOT="$(dirname "$(dirname "$SF")")"
export PYTHONPATH="$SF/scripts:$ROOT/.specify/extensions/issue-flow/scripts${PYTHONPATH:+:$PYTHONPATH}"
exec uv run --no-project --quiet --with pyyaml python3 "$SF/scripts/story_flow.py" "$@"
