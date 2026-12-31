<div align="center">

# *Typ3*

</div>


<div align="center">

[![Typ3](https://img.shields.io/badge/Typ3-Universal%20Text%20Editor-2563eb?style=for-the-badge&logo=visualstudiocode&color=2563eb)](https://github.com/xen38/Typ3)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-2563eb?style=for-the-badge&logo=tauri)](https://tauri.app/)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178c6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React-19-61dafb?style=for-the-badge&logo=react)](https://react.dev/)
[![CodeMirror 6](https://img.shields.io/badge/CodeMirror-6-764abc?style=for-the-badge)](https://codemirror.net/)
[![Vitest](https://img.shields.io/badge/Vitest-Testing-61dafb?style=for-the-badge&logo=vitest)](https://vitest.dev/)
[![ESLint 9](https://img.shields.io/badge/ESLint-9-4b32c3?style=for-the-badge&logo=eslint)](https://eslint.org/)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue?style=for-the-badge)](LICENSE)

<div align="center">
  
 *. . . Typ3 every file . . .*

<div align="left">

---

### Supported File Formats

### A. Plain Text & Documentation

- *.txt  .md  .mdx  .markdown  .rst  .adoc*
- *.asciidoc  .text  .log .diff .patch .csv .tsv*

### B. Programming Languages

- *.ts  .tsx  .js  .jsx  .mjs  .cjs  .py  .pyw*
- *.rs  .go  .java  .c  .h  .cpp  .cc  .hpp  .cs*
- *.rb  .php  .swift  .kt  .kts  .dart  .lua  .r*
- *.jl  .pl  .scala  .ex  .exs  .hs  .zig  .asm*
- *.s  .sh  .bash  .zsh  .fish  .ps1  .psm1  .psd1*
- *.bat  .cmd  .sql*

### C. Web & Markup

- *.html  .htm  .css  .scss  .sass  .less  .svg .xml* 
- *.xhtml  .vue  .svelte  .astro  .graphql  .gql*

### D. Structured Data & Configuration

- *.json  .jsonc  .json5  .jsonl  .yaml  .yml*
- *.toml  .ini  .cfg  .conf  .properties  .env*

**Special filenames:** 
- *Dockerfile   Containerfile   Makefile   Justfile*
- *CMakeLists.txt   Gemfile   Rakefile   Procfile*
- *.gitignore   .gitattributes   .editorconfig*
- *.npmrc   .nvmrc   .prettierrc   .eslintrc   .babelrc*

### E. AI Agent Formats

- *.jsonl event streams   agent conversations   message histories*
- *execution traces   .json structured state   memory   agent config*
- *session records   .yaml/.yml/.toml memory and state files*
- *Agent scratchpads   context files   instructions   rules*
- *prompt templates   skill definitions   tool-call records*

**Special agent filenames:** 
- *AGENTS.md  CLAUDE.md  GEMINI.md*
- *.cursorrules  SKILL.md  README.md*

### F. Non-Text / Binary Files

PDF, DOCX, and other binary containers
- -> editable via lossy text round-trip (extract → edit → regenerate)
- -> PDF: text extracted with pdf-parse, regenerated as plain PDF with pdf-lib
- -> DOCX: text extracted with mammoth.js, regenerated as plain DOCX with docx
- -> formatting, images, fonts, and layout are NOT preserved (clearly labeled "lossy")
- -> lossy-conversion warning shown before open and before save-back
- -> original file location/encoding conventions preserved where possible

---

### For Humans

### Opening & editing files
- Open any readable text file Typ3 detects the format, encoding, and line endings automatically.
- Edit with CodeMirror 6 syntax highlighting (where a language adapter exists; plain-text fallback otherwise).
- Save preserves the original file location, extension, format, encoding, and line endings.
- Save As uses Typ3's own internal tab no separate OS window.
- New file setup: filename directory format confirmation open in editor.

### Interface
- Tabs for multiple documents, with optional column splits (1, 2, 3, or 4 columns).
- Sidebar with File menu (Create, Save, Save As), theme switcher, and shortcuts.
- Status bar showing format, encoding, line ending, and dirty state.
- Full keyboard operability every action reachable via shortcuts.
- Theme toggle day sunset night, persisted across sessions.

### Keyboard shortcuts
Every action in Typ3 is reachable from the keyboard — no mouse required:

| Shortcut | Action |
|---|---|
| `Ctrl + N` | New file — opens the new-file dialog (name, directory, format) |
| `Ctrl + O` | Open file — opens a file from disk |
| `Ctrl + S` | Save — saves the current document (atomic write) |
| `Ctrl + F` | Find — search within the active document |
| `Ctrl + P` | Command palette — open the command palette |
| `Ctrl + Z` | Undo — undo the last change |
| `Ctrl + Y` | Redo — redo the last undone change |
| `Ctrl + G` | Find next — go to the next match |
| `Ctrl + A` | Select all — select all document content |

On macOS, `Cmd` works in place of `Ctrl` for all shortcuts.

### File integrity
- Atomic writes temp file fsync atomic rename never truncate in place.
- Encoding line-ending preservation UTF-8, UTF-8 BOM, UTF-16, LF, CRLF, CR.
- External modification detection conflict warning when another process changes an open file.
- Unsaved-change indicators with confirmation before discarding.

---

### For AI Agents

Typ3 exposes a deterministic typed agent API 10 structured operations over the same document system used by the UI.

### Agent API operations

| Operation | Description |
|---|---|
| openDocument | Open and inspect a document by path returns doc id, version, format, encoding, and text. |
| readRange | Read a character range [start, end) from a document. |
| insert | Insert text at a character offset (expected-version precondition). |
| replaceRange | Replace text between [start, end) (expected-version precondition). |
| append | Append text to the end of a document. |
| applyPatch | Apply a unified-diff patch to document text. |
| editJsonlRecord | Edit an individual JSONL record by key (line-level awareness). |
| validateDocument | Validate a document returns diagnostics with errors/warnings. |
| saveDocument | Save changes to disk (atomic write preserves encoding/format). |
| detectConflicts | Detect on-disk modification conflicts via mtime comparison. |

### Example: opening and reading a document

```ts
import { AgentApiImpl } from './src/agent/agent-api';

const agent = new AgentApiImpl();

// Open a document
const open = await agent.execute({
  type: 'openDocument',
  input: { path: '/path/to/file.md' },
});

// Read a range
const range = await agent.execute({
  type: 'readRange',
  input: { docId: open.docId, range: { start: 0, end: 500 } },
});

// Insert text
await agent.execute({
  type: 'insert',
  input: { docId: open.docId, offset: 100, text: 'Hello from Typ3 agent!', expectedVersion: open.version },
});

// Save
await agent.execute({
  type: 'saveDocument',
  input: { docId: open.docId, expectedVersion: open.version + 1 },
});
```

### Example: editing a JSONL record

```ts
await agent.execute({
  type: 'editJsonlRecord',
  input: {
    docId: open.docId,
    key: 'session-123',
    record: { role: 'assistant', content: 'updated', status: 'done' },
    expectedVersion: open.version,
  },
});
```

### Example: validating a document

```ts
const validation = await agent.execute({
  type: 'validateDocument',
  input: { docId: open.docId },
});
// validation.diagnostics array of { severity, message, range }
```

### Agent Interaction Infrastructure

Typ3 is built to be driven by AI agents, not just humans. Every capability the UI exposes is also available programmatically through Typ3's agent interface:

**TCP/IPC agent interface.** Agents can connect to Typ3 over TCP or through Tauri IPC to send commands and receive results. This means an agent can open files, read and edit content, run validations, and save changes — all without touching the UI.

**Keyboard controls.** Agents can trigger any keyboard shortcut programmatically through `keyboardManager.execute()` over Tauri IPC. The same shortcuts humans use (`Ctrl + N`, `Ctrl + O`, `Ctrl + S`, etc.) are available to agents, so an agent-driven workflow can create new files, save, undo, find, and more just like a human user would.

**Path security.** All file paths go through path validation before any read or write operation, preventing directory traversal and keeping agent file access scoped to safe locations.

**Command set.** Ten typed agent operations are available:

| Operation | Description |
|---|---|
| `openDocument` | Open and inspect a document by path — returns doc id, version, format, encoding, and text. |
| `readRange` | Read a character range `[start, end)` from a document. |
| `insert` | Insert text at a character offset (expected-version precondition). |
| `replaceRange` | Replace text between `[start, end)` (expected-version precondition). |
| `append` | Append text to the end of a document. |
| `applyPatch` | Apply a unified-diff patch to document text. |
| `editJsonlRecord` | Edit an individual JSONL record by key (line-level awareness). |
| `validateDocument` | Validate a document — returns diagnostics with errors and warnings. |
| `saveDocument` | Save changes to disk (atomic write preserves encoding and format). |
| `detectConflicts` | Detect on-disk modification conflicts via mtime comparison. |

Agents combine these operations into structured workflows — for example, open a document, read a range, insert edits, validate the result, and save — all through the same document system that powers the UI.

---

### Architecture

Typ3 is separated into seven independent but interoperable layers:

-  Layer 1: Editor UI (React + CM6) tabs, splits, themes, sidebar
-  Layer 2: Editor Core document state, edits, versioning
-  Layer 3: Format Registry format identification & capabilities
-  Layer 4: Format Handlers language/format-specific behavior
-  Layer 5: Validation Engine syntax checking, diagnostics
-  Layer 6: File I/O Layer read/write, encoding, atomic save
-  Layer 7: Agent Interface 10 typed operations for AI agents

The editor remains modular new formats and capabilities can be added without changing core.

**Blood layer (staged):** format detection (`blood/src/detection.blood`), validation engine (`blood/src/validation.blood`), and atomic file I/O (`blood/src/io.blood`) are ported from TS/Rust to Blood and staged; they compile with `npm run build:blood` once the Blood toolchain (Haswell/Zen+ CPU or Clang 16+ source build) is available, then get wired into `src-tauri/src/commands.rs` via CDylib.

---

### Tech Stack

| Layer | Technology |
|---|---|
| Language | TypeScript (strict) |
| UI Framework | React 19 |
| Editor Engine | CodeMirror 6 |
| Build Tool | Vite |
| Desktop Runtime | Tauri v2 (Rust backend) |
| Blood layer | Validation, atomic I/O, format detection (staged; `npm run build:blood`) |
| Testing | Vitest + jsdom |
| Linting | ESLint 9 (flat config) |
| Formatting | Prettier |
| Package Manager | npm |


### Getting Started

### Prerequisites

- Node.js (v18+)
- Rust cargo (for Tauri backend)
- npm

### Development

- bash
- git clone https://github.com/xen38/Typ3.git
- cd Typ3
- npm install
- npm run dev

### Scripts

| Command | Description |
|---|---|
| npm run dev | Start Vite dev server with Tauri |
| npm run build | Type-check Vite production build |
| npm run build:blood | Blood check + build → CDylib + wasm (needs Blood toolchain: Haswell/Zen+ CPU, or Clang 16+ source build) |
| npm run test | Run Vitest test suite |
| npm run lint | Run ESLint on src/ and tests/ |
| npm run tauri | Run Tauri CLI commands |

### Release build

- bash
- npm run build
- cargo tauri build

Produces:
- src-tauri/target/release/app.exe application binary
- src-tauri/target/release/bundle/msi/typ3_0.1.0_x64_en-US.msi Windows MSI installer
- src-tauri/target/release/bundle/nsis/typ3_0.1.0_x64-setup.exe Windows NSIS installer

---

### Release

Version 0.1.0

Release artifacts:
- typ3_0.1.0_x64_en-US.msi (6.80 MiB) Windows MSI installer
- typ3_0.1.0_x64-setup.exe (4.81 MiB) Windows NSIS installer

A release will be published on GitHub Releases after the program is tested end-to-end on target machines. Until then, build artifacts are available from the src-tauri/target/release/bundle/ directory after running cargo tauri build.

---

### Contributing

*feel free..*
---

<div align="center">

# *Typ3*

[![GitHub](https://img.shields.io/badge/GitHub-xen38/Typ3-2563eb?style=for-the-badge&logo=github)](https://github.com/xen38/Typ3)
[![Issues](https://img.shields.io/badge/Issues-Open-ef4444?style=for-the-badge&logo=github)](https://github.com/xen38/Typ3/issues)
[![PRs](https://img.shields.io/badge/PRs-Welcome-38bdf8?style=for-the-badge&logo=github)](https://github.com/xen38/Typ3/pulls)

</div>
