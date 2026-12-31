# Typ3 Blood Build Notes

The Blood layer (validation, atomic I/O, format detection) is staged in
`blood/src/` but cannot be compiled in every environment.

## Prerequisites

- Blood toolchain: https://blood-lang.org
  ```
  curl -fsSL https://blood-lang.org/install.sh | sh
  export PATH="$HOME/.blood/bin:$PATH"
  ```

## CPU constraint

The prebuilt Blood binary (`blood 0.0.25`) requires an Intel Haswell / AMD
Zen CPU or newer. On older CPUs it fails with:

> CPU ISA level is lower than required

## Workarounds

1. **Run on a supported machine** (Haswell/Zen+ or newer):
   ```
   npm run build:blood
   ```

2. **Build Blood from source with a generic CPU target** (needs Clang 16+):
   ```
   BLOOD_CPU=generic cargo build --release  # from the Blood source tree
   ```
   then install the resulting `blood` binary and run `npm run build:blood`.

## Build script

`scripts/build-blood.sh` runs:
- `blood check blood` — type-check the Blood sources
- `blood build blood --target native --cdylib --out src-tauri/blood` — CDylib for the Tauri backend
- `blood build blood --target wasm32-unknown-unknown --out src/blood-wasm` — wasm bundle for the frontend

Outputs are gitignored (`src-tauri/blood/`, `src/blood-wasm/`) and regenerated on each build.

## Deferred work

Once the CDylib is available, wire it into `src-tauri/src/commands.rs` and replace the
TS validation/detection implementations with FFI calls to Blood (keeping TS shims as
fallback). See `BLOOD_MIGRATION_REVIEW.md` section 8 for the future-session notation.
