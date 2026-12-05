# 🌈 Typ3

> **Universal Text Editor for Humans and AI Agents** — one editor, one document system, one format registry, one consistent editing experience.

<div align="center">

[![Typ3](https://img.shields.io/badge/Typ3-Universal%20Text%20Editor-2563eb?style=for-the-badge&logo=visualstudiocode&color=2563eb)](https://github.com/xen38/Typ3)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-2563eb?style=for-the-badge&logo=tauri)](https://tauri.app/)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-3178c6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React-19-61dafb?style=for-the-badge&logo=react)](https://react.dev/)
[![CodeMirror 6](https://img.shields.io/badge/CodeMirror-6-764abc?style=for-the-badge)](https://codemirror.net/)
[![Vitest](https://img.shields.io/badge/Vitest-Testing-61dafb?style=for-the-badge&logo=vitest)](https://vitest.dev/)
[![ESLint 9](https://img.shields.io/badge/ESLint-9-4b32c3?style=for-the-badge&logo=eslint)](https://eslint.org/)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue?style=for-the-badge)](LICENSE)

</div>

---

## 🎨 What is Typ3?

Typ3 is a **desktop text editor** built for **both human users and AI agents**. It presents itself as a black-box, almost-empty window with a thin dark-grey sidebar, **vaporwave day / sunset / night themes**, custom window controls, multiple tabs, optional column splits (1–4 files, user-initiated only), and full keyboard operability.

### 🎯 Core objective

> **If a file contains readable text, Typ3 must be able to open it, display it, edit it, and save it in its original format.** Unknown text formats cannot be a blocker — every format is supported, with a universal plain-text fallback.

### 👥 Dual audience

One document system serves **humans** (visual editing) and **AI agents** (typed, structured operations over the same documents). No duplication of file-handling or editor infrastructure.

---

## 🌅 Theme System

Typ3 ships with **three cohesive themes** — day, sunset, and night — sharing one design language. Only the sun's position changes; the rest stays consistent.

<table>
  <tr>
    <td><b>☀️ Day</b></td>
    <td><b>🌇 Sunset</b></td>
    <td><b>🌙 Night</b></td>
  </tr>
  <tr>
    <td>
      <code>#ffffff</code> background<br>
      <code>#f5f5f5</code> surface<br>
      <code>#eaeaea</code> sidebar<br>
      <code>#2563eb</code> accent<br>
      <code>#111111</code> text
    </td>
    <td>
      <code>#2d1b33</code> background<br>
      <code>#3a2440</code> surface<br>
      <code>#241028</code> sidebar<br>
      <code>#ff7eb3</code> accent<br>
      <code>#f8e7f0</code> text
    </td>
    <td>
      <code>#0f172a</code> background<br>
      <code>#1e293b</code> surface<br>
      <code>#0b1120</code> sidebar<br>
      <code>#38bdf8</code> accent<br>
      <code>#f1f5f9</code> text
    </td>
  </tr>
</table>

Themes persist in `localStorage` and are applied via CSS custom properties on the document root.

---

## 📦 Supported File Formats

Typ3 supports **all readable text files** through a format registry based on extensions, filenames, MIME types, file signatures, and content detection.

### A. Plain Text & Documentation

`.txt` `.md` `.mdx` `.markdown` `.rst` `.adoc` `.asciidoc` `.text` `.log` `.diff` `.patch` `.csv` `.tsv`

### B. Programming Languages

`.ts` `.tsx` `.js` `.jsx` `.mjs` `.cjs` `.py` `.pyw` `.rs` `.go` `.java` `.c` `.h` `.cpp` `.cc` `.hpp` `.cs` `.rb` `.php` `.swift` `.kt` `.kts` `.dart` `.lua` `.r` `.jl` `.pl` `.scala` `.ex` `.exs` `.hs` `.zig` `.asm` `.s` `.sh` `.bash` `.zsh` `.fish` `.ps1` `.psm1` `.psd1` `.bat` `.cmd` `.sql`

### C. Web & Markup

`.html` `.htm` `.css` `.scss` `.sass` `.less` `.svg` `.xml` `.xhtml` `.vue` `.svelte` `.astro` `.graphql` `.gql`

### D. Structured Data & Configuration

`.json` `.jsonc` `.json5` `.jsonl` `.yaml` `.yml` `.toml` `.ini` `.cfg` `.conf` `.properties` `.env`

**Special filenames:** `Dockerfile`, `Containerfile`, `Makefile`, `Justfile`, `CMakeLists.txt`, `Gemfile`, `Rakefile`, `Procfile`, `.gitignore`, `.gitattributes`, `.editorconfig`, `.npmrc`, `.nvmrc`, `.prettierrc`, `.eslintrc`, `.babelrc`

### E. AI Agent Formats

`.jsonl` event streams, agent conversations, message histories, execution traces. `.json` structured state, memory, agent config, session records. `.yaml`/`.yml`/`.toml` memory and state files. Agent scratchpads, context files, instructions, rules, prompt templates, skill definitions, tool-call records.

**Special agent filenames:** `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.cursorrules`, `SKILL.md`, `README.md`

### F. Universal Text Fallback

Unknown extensions → detect readable text → open in universal plain-text editor → preserve encoding, line endings, content → allow editing and saving → neutral file-type indicator.

### G. Non-Text / Binary Files

PDF, DOCX, and other binary containers → read-only / preview adapters → extracted text where applicable → clear read-only status → never silently convert or overwrite as plain text.

---

## 👨‍💻 For Humans

### Opening & editing files
- **Open** any readable text file — Typ3 detects the format, encoding, and line endings automatically.
- **Edit** with CodeMirror 6 syntax highlighting (where a language adapter exists; plain-text fallback otherwise).
- **Save** preserves the original file location, extension, format, encoding, and line endings.
- **Save As** uses Typ3's own internal tab — no separate OS window.
- **New file** setup: filename → directory → format → confirmation → open in editor.

### Interface
- **Tabs** for multiple documents, with optional **column splits** (1, 2, 3, or 4 columns).
- **Sidebar** with File menu (Create, Save, Save As), theme switcher, and shortcuts.
- **Status bar** showing format, encoding, line ending, and dirty state.
- **Full keyboard operability** — every action reachable via shortcuts.
- **Theme toggle** — day / sunset / night, persisted across sessions.

### File integrity
- **Atomic writes** — temp file → fsync → atomic rename; never truncate in place.
- **Encoding & line-ending preservation** — UTF-8, UTF-8 BOM, UTF-16, LF, CRLF, CR.
- **External modification detection** — conflict warning when another process changes an open file.
- **Unsaved-change indicators** with confirmation before discarding.

---

## 🤖 For AI Agents

Typ3 exposes a **deterministic, typed agent API** — 10 structured operations over the same document system used by the UI.

### Agent API operations

| Operation | Description |
|---|---|
| `openDocument` | Open and inspect a document by path; returns doc id, version, format, encoding, and text. |
| `readRange` | Read a character range `[start, end)` from a document. |
| `insert` | Insert text at a character offset (expected-version precondition). |
| `replaceRange` | Replace text between `[start, end)` (expected-version precondition). |
| `append` | Append text to the end of a document. |
| `applyPatch` | Apply a unified-diff patch to document text. |
| `editJsonlRecord` | Edit an individual JSONL record by key (line-level awareness). |
| `validateDocument` | Validate a document; returns diagnostics with errors/warnings. |
| `saveDocument` | Save changes to disk (atomic write; preserves encoding/format). |
| `detectConflicts` | Detect on-disk modification conflicts via mtime comparison. |

### Example: opening and reading a document

```ts
import { AgentApiImpl } from './src/agent/agent-api';

const agent = new AgentApiImpl();

// Open a document
const open = await agent.execute({
  type: 'openDocument',
  input: { path: '/path/to/file.md' },
});
// open.docId, open.version, open.formatId, open.encoding, open.text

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
// validation.diagnostics — array of { severity, message, range }
```

---

## 🏗️ Architecture

Typ3 is separated into **seven independent but interoperable layers**:

```
┌─────────────────────────────────────┐
│  Layer 1: Editor UI (React + CM6)   │  tabs, splits, themes, sidebar
├─────────────────────────────────────┤
│  Layer 2: Editor Core               │  document state, edits, versioning
├─────────────────────────────────────┤
│  Layer 3: Format Registry           │  format identification & capabilities
├─────────────────────────────────────┤
│  Layer 4: Format Handlers           │  language/format-specific behavior
├─────────────────────────────────────┤
│  Layer 5: Validation Engine         │  syntax checking, diagnostics
├─────────────────────────────────────┤
│  Layer 6: File I/O Layer            │  read/write, encoding, atomic save
├─────────────────────────────────────┤
│  Layer 7: Agent Interface           │  10 typed operations for AI agents
└─────────────────────────────────────┘
```

The editor remains modular — new formats and capabilities can be added without changing core.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Language | TypeScript (strict) |
| UI Framework | React 19 |
| Editor Engine | CodeMirror 6 |
| Build Tool | Vite |
| Desktop Runtime | Tauri v2 (Rust backend) |
| Testing | Vitest + jsdom |
| Linting | ESLint 9 (flat config) |
| Formatting | Prettier |
| Package Manager | npm |

---

## 📁 Project Structure

```
Typ3/
├── README.md                      # This file
├── package.json                   # Node.js dependencies & scripts
├── tsconfig.json                  # TypeScript configuration
├── vite.config.ts                 # Vite build configuration
├── index.html                     # Entry HTML
├── docs/                          # 📚 All development documentation
│   ├── Typ3 start.md              # Requirements specification (source of truth)
│   ├── plan.md                    # Phased implementation plan (living document)
│   └── ...                        # Additional specs & decision logs
├── src/                           # 💻 Frontend source (TypeScript + React)
│   ├── main.tsx                   # React entry point
│   ├── app.tsx                    # Root App component (CM6 spike)
│   ├── core/
│   │   └── document.ts            # Document model, edits, versioning
│   ├── io/
│   │   ├── contracts.ts           # FileIO interface (read/write/stat/watch)
│   │   ├── node-fs.ts             # NodeFileIO adapter (polling watch)
│   │   ├── atomic-write.ts        # Atomic write (temp + fsync + rename)
│   │   └── read.ts                # File read (BOM/encoding/line-ending detection)
│   ├── registry/
│   │   └── detection.ts           # Format detection
│   ├── validation/
│   │   └── engine.ts              # Validation engine
│   ├── jsonl/
│   │   └── records.ts             # JSONL parse/modify/detect line ending
│   ├── agent/
│   │   ├── agent-api.ts           # AgentApiImpl (10 typed operations)
│   │   └── schema.ts              # Agent API contract types
│   ├── ui/
│   │   ├── AppShell.tsx           # Top-level UI composition
│   │   ├── theme-manager.tsx      # Day/sunset/night theme context
│   │   ├── theme.css              # Theme token CSS variables
│   │   ├── layout-model.ts        # Tab/split layout model
│   │   ├── layout.ts              # Split count type
│   │   └── components/
│   │       ├── Sidebar.tsx        # File menu, theme, shortcuts
│   │       ├── TabBar.tsx         # Document tabs
│   │       ├── EditorPane.tsx     # CodeMirror 6 editor pane
│   │       ├── StatusBar.tsx      # Format/encoding/dirty indicators
│   │       ├── WindowControls.tsx # Custom minimize/maximize/close
│   │       ├── NewFileTab.tsx     # New-file setup (name/dir/format/confirm)
│   │       ├── SaveAsTab.tsx      # Internal Save As tab
│   │       └── ShortcutsTab.tsx   # Keyboard shortcuts overlay
│   └── ...
├── src-tauri/                     # 🦀 Tauri v2 backend (Rust)
│   ├── Cargo.toml                 # Rust dependencies
│   ├── Cargo.lock                 # Locked dependency versions
│   ├── tauri.conf.json            # Tauri configuration (identifier: com.typ3.app)
│   ├── build.rs                   # Build script
│   ├── src/
│   │   ├── main.rs                # Tauri entry point
│   │   └── lib.rs                 # Library code
│   ├── capabilities/
│   │   └── default.json           # IPC capability permissions
│   └── icons/                     # App icons (PNG, ICO, ICNS)
├── tests/                         # 🧪 Automated tests (Vitest)
│   ├── agent/
│   │   └── agent.test.ts          # 26 agent operation tests
│   ├── io/
│   │   └── integrity.test.ts      # 21 integrity tests (encoding, BOM, line endings, etc.)
│   ├── performance/
│   │   └── performance.test.ts    # 4 performance tests (large files, JSONL)
│   └── ui/
│       ├── new-file-tab.test.tsx
│       └── theme.test.tsx
└── dist/                          # 🏗️ Vite build output (gitignored)
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** (v18+)
- **Rust** + **cargo** (for Tauri backend)
- **npm**

### Development

```bash
# Clone the repository
git clone https://github.com/xen38/Typ3.git
cd Typ3

# Install dependencies
npm install

# Start the dev server (Vite + Tauri)
npm run dev
```

### Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Vite dev server with Tauri |
| `npm run build` | Type-check + Vite production build |
| `npm run test` | Run Vitest test suite |
| `npm run lint` | Run ESLint on src/ and tests/ |
| `npm run tauri` | Run Tauri CLI commands |

### Release build

```bash
npm run build
cargo tauri build
```

Produces:
- `src-tauri/target/release/app.exe` — application binary
- `src-tauri/target/release/bundle/msi/typ3_0.1.0_x64_en-US.msi` — Windows MSI installer
- `src-tauri/target/release/bundle/nsis/typ3_0.1.0_x64-setup.exe` — Windows NSIS installer

---

## 🧪 Testing

Typ3 has a comprehensive automated test suite:

```bash
npm run test
```

**Test results:** 202 passed, 1 skipped (read-only chmod on Windows).

| Suite | File | Tests |
|---|---|---|
| Agent operations | `tests/agent/agent.test.ts` | 26 |
| File integrity | `tests/io/integrity.test.ts` | 21 |
| Performance | `tests/performance/performance.test.ts` | 4 |
| UI components | `tests/ui/` | Multiple |

**Integrity coverage:** UTF-8/no-BOM, UTF-8/BOM, UTF-16 LE/BE, CRLF/LF/CR, trailing newline, indentation, emoji/supplementary chars, zero-width chars, empty files, external modification via mtime, failed save, file collision, large files (>5MB), JSONL 10k records.

**Bug fixes during testing:**
- `src/io/atomic-write.ts` — UTF-8 BOM now written when `bom: true`
- `src/io/read.ts` — UTF-16 BE decoded via byte-swap to UTF-16 LE

---

## 📦 Release

**Version:** 0.1.0

**Status:** Phase 8 (Release preparation and acceptance) complete. All 15 acceptance criteria verified.

**Release artifacts:**
- `typ3_0.1.0_x64_en-US.msi` (6.80 MiB) — Windows MSI installer
- `typ3_0.1.0_x64-setup.exe` (4.81 MiB) — Windows NSIS installer

> 📌 A release will be published on GitHub Releases after the program is tested end-to-end on target machines. Until then, build artifacts are available from the `src-tauri/target/release/bundle/` directory after running `cargo tauri build`.

---

## 🗺️ Development Phases

| Phase | Status | Description |
|---|---|---|
| Phase 0 | ✅ Done | Project foundation |
| Phase 1 | ✅ Done | Codebase scaffold + TDD tests |
| Phase 2 | ✅ Done | Architecture interfaces & contracts |
| Phase 3 | ✅ Done | Editor core + detection + atomic write |
| Phase 4 | ✅ Done | UI implementation (themes, tabs, splits) |
| Phase 5 | ✅ Done | Format handlers + validation + JSONL records |
| Phase 6 | ✅ Done | Agent integration (10 typed operations) |
| Phase 7 | ✅ Done | Testing & stabilization (202 tests, 2 bug fixes) |
| Phase 8 | ✅ Done | Release preparation & acceptance |

See `docs/plan.md` for the full living implementation plan.

---

## 🤝 Contributing

Typ3 follows a **review → test → commit → push** workflow:

1. `git checkout main && git pull --ff-only`
2. `git checkout -b feature/<short-name>`
3. Implement a small, testable piece
4. Run `npm run lint && npm run test`
5. `git add -A && git commit -m "type(scope): subject"`
6. `git push origin feature/<short-name>` and open a PR
7. Update `docs/plan.md` after every session

All documentation lives under `docs/`. Never store spec, plan, decision log, or status notes outside `docs/`.

---

## 📄 License

ISC License — see [LICENSE](LICENSE) for details.

---

<div align="center">

**Typ3** — one editor, one document system, one format registry, one consistent editing experience for humans and AI agents.

[![GitHub](https://img.shields.io/badge/GitHub-xen38/Typ3-2563eb?style=for-the-badge&logo=github)](https://github.com/xen38/Typ3)
[![Issues](https://img.shields.io/badge/Issues-Open-ef4444?style=for-the-badge&logo=github)](https://github.com/xen38/Typ3/issues)
[![PRs](https://img.shields.io/badge/PRs-Welcome-38bdf8?style=for-the-badge&logo=github)](https://github.com/xen38/Typ3/pulls)

</div>
