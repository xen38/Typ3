# Typ3 Format Inventory

Maps every extension/filename from `docs/Typ3 start.md` section 4 to a handler ID
and capability set. This is a living document updated as handlers are implemented.

## Handler IDs

| Handler ID | Display Name | Extensions | Filenames | MIME Types | Capabilities |
|---|---|---|---|---|---|
| `plain-text` | Plain Text | `.txt .text .log` | | `text/plain` | highlighting: false, parsing: false, validation: false, formatting: false, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `markdown` | Markdown | `.md .mdx .markdown .rst .adoc .asciidoc` | | `text/markdown` | highlighting: true, parsing: true, validation: false, formatting: true, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `typescript` | TypeScript | `.ts .tsx` | | `text/typescript` | highlighting: true, parsing: true, validation: true, formatting: true, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `javascript` | JavaScript | `.js .jsx .mjs .cjs` | | `text/javascript` | highlighting: true, parsing: true, validation: true, formatting: true, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `python` | Python | `.py .pyw` | | `text/x-python` | highlighting: true, parsing: true, validation: true, formatting: true, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `rust` | Rust | `.rs` | | `text/x-rust` | highlighting: true, parsing: true, validation: true, formatting: true, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `html` | HTML | `.html .htm` | | `text/html` | highlighting: true, parsing: true, validation: true, formatting: true, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `css` | CSS | `.css .scss .sass .less` | | `text/css` | highlighting: true, parsing: true, validation: true, formatting: true, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `json` | JSON | `.json .jsonc .json5` | | `application/json` | highlighting: true, parsing: true, validation: true, formatting: true, structuredView: true, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `jsonl` | JSONL | `.jsonl` | | `application/jsonl` | highlighting: true, parsing: true, validation: true, formatting: false, structuredView: true, recordLevelEditing: true, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `yaml` | YAML | `.yaml .yml` | | `text/yaml` | highlighting: true, parsing: true, validation: true, formatting: true, structuredView: true, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `toml` | TOML | `.toml` | | `application/toml` | highlighting: true, parsing: true, validation: true, formatting: true, structuredView: true, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `xml` | XML | `.xml .xhtml` | | `application/xml` | highlighting: true, parsing: true, validation: true, formatting: true, structuredView: true, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `csv` | CSV | `.csv` | | `text/csv` | highlighting: true, parsing: true, validation: true, formatting: true, structuredView: true, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `tsv` | TSV | `.tsv` | | `text/tab-separated-values` | highlighting: true, parsing: true, validation: true, formatting: true, structuredView: true, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `env` | Environment | `.env` | | `text/x-env` | highlighting: true, parsing: false, validation: false, formatting: false, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `diff` | Diff/Patch | `.diff .patch` | | `text/x-diff` | highlighting: true, parsing: true, validation: false, formatting: false, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `dockerfile` | Dockerfile | | `Dockerfile Containerfile` | `text/x-dockerfile` | highlighting: true, parsing: true, validation: false, formatting: false, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `gitignore` | Git Ignore | | `.gitignore .gitattributes` | `text/x-gitignore` | highlighting: true, parsing: false, validation: false, formatting: false, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `editorconfig` | EditorConfig | | `.editorconfig` | `text/x-editorconfig` | highlighting: true, parsing: false, validation: false, formatting: false, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `makefile` | Makefile | | `Makefile Justfile` | `text/x-makefile` | highlighting: true, parsing: true, validation: false, formatting: false, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `cmake` | CMake | | `CMakeLists.txt` | `text/x-cmake` | highlighting: true, parsing: true, validation: false, formatting: false, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `agent-session` | Agent Session | `.json .yaml .yml .toml` | `AGENTS.md CLAUDE.md GEMINI.md .cursorrules SKILL.md README.md` | | highlighting: true, parsing: true, validation: false, formatting: false, structuredView: true, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `sql` | SQL | `.sql` | | `application/sql` | highlighting: true, parsing: true, validation: true, formatting: true, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `shell` | Shell | `.sh .bash .zsh .fish .ps1 .psm1 .psd1 .bat .cmd` | | `application/x-sh` | highlighting: true, parsing: true, validation: false, formatting: false, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |
| `binary` | Binary (read-only) | PDF, DOCX, etc. | | | highlighting: false, parsing: false, validation: false, formatting: false, structuredView: false, recordLevelEditing: false, largeFileCompatible: false, readOnlyBinary: true, agentCompatible: false |
| `fallback` | Universal Fallback | unknown | unknown | | highlighting: false, parsing: false, validation: false, formatting: false, structuredView: false, recordLevelEditing: false, largeFileCompatible: true, readOnlyBinary: false, agentCompatible: true |

## Capability Legend

- `highlighting` — Syntax highlighting via CM6 language package
- `parsing` — Can parse into AST/structure
- `validation` — Can validate syntax/schema
- `formatting` — Can reformat (explicit user request only)
- `structuredView` — Optional structured panel view
- `recordLevelEditing` — Can edit individual records (JSONL-style)
- `largeFileCompatible` — Safe for large files with virtualization
- `readOnlyBinary` — Binary adapter, read-only/preview
- `agentCompatible` — Agent can perform typed operations

## Detection Precedence

1. Exact filename match (e.g. `Dockerfile`, `.gitignore`)
2. Extension match
3. MIME type match
4. File signature / magic bytes
5. Content heuristics
6. Universal plain-text fallback

## Implementation Status

| Handler | Status | Commit |
|---|---|---|
| `plain-text` | Not started | |
| `markdown` | Not started | |
| `typescript` | Not started | |
| `javascript` | Not started | |
| `python` | Not started | |
| `rust` | Not started | |
| `html` | Not started | |
| `css` | Not started | |
| `json` | Not started | |
| `jsonl` | Not started | |
| `yaml` | Not started | |
| `toml` | Not started | |
| `xml` | Not started | |
| `csv` | Not started | |
| `tsv` | Not started | |
| `env` | Not started | |
| `diff` | Not started | |
| `dockerfile` | Not started | |
| `gitignore` | Not started | |
| `editorconfig` | Not started | |
| `makefile` | Not started | |
| `cmake` | Not started | |
| `agent-session` | Not started | |
| `sql` | Not started | |
| `shell` | Not started | |
| `binary` | Not started | |
| `fallback` | Not started | |
