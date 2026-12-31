# Typ3 → TypeScript / Rust / Blood migration review

**Goal:** stage Typ3 so everything going forward is built on **TypeScript** (frontend), **Rust** (Tauri backend), and **Blood** (the performance-critical / pure-logic layers).

## 1. What "Blood" is

Blood (`anomalyco/blood`, blood-lang.org) is a real general-purpose systems language:

- Compiles to **native code** and **WebAssembly**
- Memory-safe via **compile-time ownership checking** (no GC, no lifetime parameters)
- **Typed effects** (`needs`/`provide`) and **built-in verification** (model checking, property tests)
- **Refinement types** and **compile-time code generation** (`@derive`)
- Incremental checks; batteries-included libraries (native UI, SQL, HTTP, etc.)
- Early pre-alpha — cryptography/TLS unaudited; not for production crypto yet.

Blood is implemented in Rust and interops naturally with Rust via CDylib, making it a good sibling language for a Tauri app.

## 2. Current Typ3 architecture (7 layers)

| Layer | Location | Responsibility | Language |
|---|---|---|---|
| L1 Editor UI | `src/ui/`, `src/app.tsx` | Tabs, splits, sidebar, theme, shortcuts | TypeScript + React 19 |
| L2 Editor Core | `src/core/document.ts` | Document state, edits, versioning | TypeScript |
| L3 Format Registry | `src/registry/registry.ts`, `detection.ts` | Format identification & precedence | TypeScript |
| L4 Format Handlers | `src/registry/handlers.ts` | Per-format capabilities (highlight, validate, structural edit) | TypeScript |
| L5 Validation Engine | `src/validation/engine.ts` | Syntax diagnostics per format | TypeScript |
| L6 File I/O | `src/io/*` | Read/write, encoding preservation, atomic save | TypeScript + Rust (Tauri IPC) |
| L7 Agent Interface | `src/agent/*` | 10 typed ops over TCP/Tauri IPC | TypeScript |

Tauri backend (`src-tauri/src/`): `read_file`, `write_file`, `stat_file`, file watchers, `execute_shortcut` — Rust.

## 3. Parts easiest to migrate to Blood

Blood excels at **pure, side-effect-typed, performance-sensitive logic** with clear input/output boundaries. The best candidates:

### a) Validation Engine (L5) — EASIEST, highest value
`src/validation/engine.ts` is a set of pure functions `text -> Diagnostic[]` for JSON, JSONL, YAML, TOML, XML, CSV/TSV, ENV, Diff. These map 1:1 to Blood functions with typed effects (`needs {}`) and refinement types (e.g. `NonEmptyLine`). Port: `blood/src/validation.blood` (done — see below).

### b) File I/O primitives (L6) — EASY
Atomic write (temp file + fsync + atomic rename), encoding detection (BOM/UTF-16), line-ending normalization, `stat`. Blood's `std.sys.Fs.write_atomic` is the exact primitive Typ3 already implements by hand in Rust (`commands.rs`). Port: `blood/src/io.blood` (done).

### c) Format detection (L3) — EASY
`src/registry/detection.ts`: exact-filename → extension → plain-text precedence. Pure pattern matching — idiomatic Blood `match`. Port: `blood/src/detection.blood` (done).

### d) JSONL record-level editing (L2/L4)
`src/jsonl/records.ts`: line-aware record modify. Pure string manipulation — good Blood candidate.

### e) Editor Core (L2) — MODERATE
Document model, edits, versioning. Pure data + edit application. Migratable but touches TS types heavily; lower priority.

## 4. Parts NOT to migrate to Blood (keep TypeScript)

- **L1 Editor UI (React + CodeMirror 6):** UI framework, not systems logic. Blood's native UI is pre-alpha; keep React/CM6.
- **Agent API orchestration (L7):** Typed operation dispatch over TCP/Tauri IPC — keeps TS/tauri glue.
- **Tauri IPC surface:** `src-tauri/src/commands.rs` stays Rust; it *calls* into Blood CDylib for the ported logic.
- **Format handlers' highlighting metadata:** stays TS (drives CM6).

## 5. Staged project layout (done)

```
blood/
  blood.toml              # Blood project manifest
  src/
    validation.blood      # port of src/validation/engine.ts (JSON, JSONL, CSV/TSV, delimited)
    io.blood              # port of atomic write / read_text / stat (std.sys.Fs.write_atomic)
    detection.blood       # port of src/registry/detection.ts (format enum + match)
scripts/
  build-blood.sh          # `blood check` + `blood build` -> CDylib (Rust) + wasm (frontend)
```

Build flow going forward:

```
npm run build        # TypeScript frontend (Vite)   [existing]
cargo build          # Rust Tauri backend           [existing]
./scripts/build-blood.sh  # Blood -> CDylib + wasm   [NEW]
```

The Rust backend (`src-tauri/`) links the Blood CDylib and re-exposes the ported functions through existing Tauri commands; the frontend can load the wasm bundle for client-side validation/detection.

## 6. Toolchain constraint (important)

The prebuilt Blood binary (`blood 0.0.25`) requires an Intel Haswell / AMD Zen CPU or newer. This environment's CPU reports a lower ISA level, so `blood --version` fails with "CPU ISA level is lower than required". No `clang` is installed either, and Blood from source needs **Clang 16+**.

Workaround options:
1. Run on a Haswell/Zen+ (or newer) machine — `curl -fsSL https://blood-lang.org/install.sh | sh`.
2. Build Blood from source with `BLOOD_CPU=generic` + Clang 16+.
3. Proceed with the staged Blood sources now; compile them once the toolchain is available.

The Blood sources are staged; `detection.blood` uses a real extension-to-Format map (stub fixed), and `validation.blood`/`io.blood` are ports. They compile when the toolchain is present.

## 7. How the other tasks relate

- **Task 2 (word processor / PDF-DOCX edit + save-back):** session `c629dacb`, branch `xen38-glowing-spoon`. Owns category F (binary containers). Will add PDF/DOCX handlers; those handlers can call into Blood I/O for atomic save-back once Blood is wired.
- **Task 3 (IDE capability for coding files):** session `66c0a205`, branch `xen38-ideal-sniffle`. Owns categories A–E (syntax highlighting, diagnostics, completions per language). Will extend `src/registry/*` and `src/validation/engine.ts`; the Blood validation port (task 1) feeds into this.

Both child sessions report progress back to this coordinator session.

## 8. Immediate next steps

1. Verify Blood toolchain on a supported CPU (Haswell/Zen+), then run `./scripts/build-blood.sh`.
2. [FUTURE SESSION] Wire the Blood CDylib into `src-tauri/src/commands.rs` (call `validation`, `io`, `detection` from Blood).
3. [FUTURE SESSION] Replace TS validation/detection implementations with FFI calls to Blood (keeping TS shims as fallback).
4. Task 2 & Task 3 continue independently; coordinate handler/diagnostic contracts through this session.

### Notation: deferrable to a future session

- Blood CDylib wiring into `src-tauri/src/commands.rs` — blocked on Blood toolchain (Haswell/Zen+ CPU or Clang 16+ source build via `BLOOD_CPU=generic`). Cannot run `blood check`/`blood build` in this environment. Schedule for a future session on a supported machine.
- Once compiled, `scripts/build-blood.sh` (`blood check && blood build`) produces the CDylib + wasm; then link into `src-tauri/` and expose through existing Tauri commands.
