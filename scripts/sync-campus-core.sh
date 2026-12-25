#!/usr/bin/env bash
# Sync Single-Source-of-Truth rubric & MOE 108 curriculum JSON indexes from ~/github/campus
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
CAMPUS_DIR="${1:-${HOME}/github/campus}"

cp "${CAMPUS_DIR}/skills/campus-gamification/references/octalysis-rubric.json" \
   "${ROOT_DIR}/shared/src/octalysis-rubric.json"

mkdir -p "${ROOT_DIR}/server/data/curriculum"
cp "${CAMPUS_DIR}/skills/campus-lesson-prep/references/curriculum/"*.json \
   "${ROOT_DIR}/server/data/curriculum/"

echo "✅ Synced octalysis-rubric.json & 14 MOE 108 curriculum JSON files from ${CAMPUS_DIR}"
