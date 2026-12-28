#!/usr/bin/env bash
# Build the Blood layer of Typ3.
#
# Typ3 is built on three languages:
#   - TypeScript (React + CodeMirror 6 frontend) — `npm run build`
#   - Rust (Tauri v2 backend) — `cargo build` / `cargo tauri build`
#   - Blood (validation, I/O, format detection — see blood/) — `blood build`
#
# This script compiles the Blood sources (validation.blood, io.blood,
# detection.blood) into a CDylib for the Rust backend and a wasm bundle for
# the frontend, then places the outputs where the existing build consumes them.
#
# Prerequisites: the Blood toolchain (https://blood-lang.org).
#   curl -fsSL https://blood-lang.org/install.sh | sh
#   export PATH="$HOME/.blood/bin:$PATH"
# Note: the prebuilt binary needs an Intel Haswell/AMD Zen CPU or newer.
# On older CPUs build from source with BLOOD_CPU=generic and Clang 16+.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if ! command -v blood >/dev/null 2>&1; then
  echo "error: 'blood' not found on PATH. Install: https://blood-lang.org" >&2
  exit 1
fi

echo "[typ3/blood] checking types..."
blood check blood

echo "[typ3/blood] building native CDylib for Tauri backend..."
blood build blood --target native --cdylib --out src-tauri/blood

echo "[typ3/blood] building wasm bundle for frontend..."
blood build blood --target wasm32-unknown-unknown --out src/blood-wasm

echo "[typ3/blood] done."
