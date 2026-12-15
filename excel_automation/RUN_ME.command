#!/usr/bin/env bash
# macOS ONE-CLICK LAUNCHER — double-click this file in Finder.
# (First time only: right-click → Open, to pass the security prompt.)
cd "$(dirname "$0")" || exit 1
bash ./run.sh "$@"
