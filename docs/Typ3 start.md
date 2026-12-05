# Typ3 — Universal Text Editor 

## 1. Project Overview

Build **Typ3**, a powerful, text editor designed for both human users and AI agents.

Typ3 will be the definitive quick-text-view-editing environment 

- Typ3 will present his UI as a black box almost empty just with thin a side bar on dark-grey
- Custom Minimize/Maximize/Close buttons working via new IPC handlers, exposed through `Typ3API`
- The sidebar will be the home for all the cotrols of Typ3
- The main screen/UI of Typ3 should allow for opening multiple tabs for each document or group of documents
- The main screen/UI of Typ3 should allow to divide (ONLY IF THE USER WANTS) : 1 file = 1 column ,  2 files = 2 columns ,  3 files = 3 columns ,  4 files = 4 squares : to proppertly display multiple documents 
- Typ3 should be completly usable only with keyboard ad all the nescesary

Typ3 must be developed as a first-class architecture with its own large text editor.

It does not need a permanent main-navigation button. Other areas of Typ3 will be accesible via shortcuts and Typ3 will have a button on one of the corners of the sidebar to open a medium-size tab in the middle of the screen with a list of all the shortcuts.

**Core objective: If a file contains readable text, Typ3 should be able to open it, display it, edit it, and save it in its original format.**

Unknown text formats can not be a thing ANY format must be supported This is a core part of Typ3 so do research on your own to ensure we are covering any posible format and Typ3 is capable of working with it.

---

## 2. Technology and Architecture Decisions

Before implementing Typ3, investigate and identify:

- The frontend framework and programming languages more optimal for Typ3.
- The application runtime and desktop architecture.
- The Needed filesystem and file-management services.
- The editor implementation for any kind of format.
- The Markdown parser, renderer, syntax-highlighting system, and theme infrastructure for all the format file. i want all the code files to be colourful.
- The supported file formats.
- Existing APIs and interfaces used by AI agents to read, create, and modify files.
- Existing UI components, tabs, dialogs, context menus, and file selectors.

### Technology strategy

Prioritize a super stable and fast codebase and do not introduce an unnecessary second technology stack.

For Typ3 components, the preferred approach is:

- **TypeScript:** Strongly typed application and editor logic.
- **React:** UI components.
- **CodeMirror 6:** Preferred editor engine because of its modular architecture, extensibility, language support, customization, and performance.
- **Rust:** Use for filesystem operations, encoding detection, atomic writes, and other performance-sensitive native operations when Syn already uses a Rust/Tauri backend.


### Architectural principle

Separate Typ3 into independent but interoperable layers:

1. **Editor UI:** Visual interface, tabs, editor panels, file information, and interactions.
2. **Editor Core:** Text buffer management, selections, document state, editing operations, and rendering.
3. **Format Registry:** Identification of formats and their supported capabilities.
4. **Format Handlers:** Language-specific and format-specific behavior.
5. **Validation Engine:** Syntax checking, schema validation, and error reporting.
6. **File I/O Layer:** Reading, writing, encoding detection, and safe saving.
7. **Agent Interface:** Structured operations for AI agents.

The editor must remain modular so new formats and capabilities can be introduced without changing its core.

---

## 3. Universal File Support

Typ3 must support all readable text files, not just common programming languages.

Implement a format registry based on extensions, filenames, MIME types, file signatures, and content detection.

The following categories establish the initial supported scope, not an exhaustive list.

### A. Plain Text and Documentation

- `.txt`
- `.md`
- `.mdx`
- `.markdown`
- `.rst`
- `.adoc`
- `.asciidoc`
- `.text`
- `.log`
- `.diff`
- `.patch`
- `.csv`
- `.tsv`

### B. Programming Languages and Source Code

Support common programming languages, including but not limited to:

- TypeScript: `.ts`, `.tsx`
- JavaScript: `.js`, `.jsx`, `.mjs`, `.cjs`
- Python: `.py`, `.pyw`
- Rust: `.rs`
- Go: `.go`
- Java: `.java`
- C: `.c`, `.h`
- C++: `.cpp`, `.cc`, `.hpp`
- C#: `.cs`
- Ruby: `.rb`
- PHP: `.php`
- Swift: `.swift`
- Kotlin: `.kt`, `.kts`
- Dart: `.dart`
- Lua: `.lua`
- R: `.r`
- Julia: `.jl`
- Perl: `.pl`
- Scala: `.scala`
- Elixir: `.ex`, `.exs`
- Haskell: `.hs`
- Zig: `.zig`
- Assembly: `.asm`, `.s`
- Shell scripts: `.sh`, `.bash`, `.zsh`, `.fish`
- PowerShell: `.ps1`, `.psm1`, `.psd1`
- Batch: `.bat`, `.cmd`
- SQL: `.sql`

### C. Web Development and Markup

- `.html`
- `.htm`
- `.css`
- `.scss`
- `.sass`
- `.less`
- `.svg`
- `.xml`
- `.xhtml`
- `.vue`
- `.svelte`
- `.astro`
- `.graphql`
- `.gql`

### D. Structured Data and Configuration

- `.json`
- `.jsonc`
- `.json5`
- `.jsonl`
- `.yaml`
- `.yml`
- `.toml`
- `.ini`
- `.cfg`
- `.conf`
- `.properties`
- `.env`
- `.csv`
- `.tsv`

Also recognize special filenames without conventional extensions, including:

- `Dockerfile`
- `Containerfile`
- `Makefile`
- `Justfile`
- `CMakeLists.txt`
- `Gemfile`
- `Rakefile`
- `Procfile`
- `.gitignore`
- `.gitattributes`
- `.editorconfig`
- `.npmrc`
- `.nvmrc`
- `.prettierrc`
- `.eslintrc`
- `.babelrc`

### E. AI Agent, Harness, Session, and Memory Files

This category is especially important because Typ3 will be used alongside AI agents

Support:

- `.jsonl` event streams, agent conversations, message histories, and execution traces.
- `.json` structured state, memory, agent configuration, and session records.
- `.yaml`, `.yml`, and `.toml` memory and state files.
- Agent scratchpads and context files.
- Agent instructions and rules.
- Prompt templates and skill definitions.
- Markdown files with YAML frontmatter.
- Tool-call records and structured execution logs.

Recognize important agent-related filenames, including:

- `AGENTS.md`
- `CLAUDE.md`
- `GEMINI.md`
- `.cursorrules`
- `SKILL.md`
- `README.md`
- Agent-specific instruction and configuration files.

Do not assume that agent session formats follow one universal schema.

### F. Universal Text Fallback

This is a critical requirement. BUT DO NOT DEPPEND/RELY ON THIS , WE WANT TO ADD TO TYP3 ALL THE FORMATS WE CAN 

When Typ3 encounters an unknown extension or filename:

1. Detect whether the content is readable text.
2. If it is text, open it using the universal plain-text editor.
3. Preserve the original content, encoding, and line endings.
4. Allow editing and saving.
5. Display a neutral file-type indicator when no specialized handler exists.

A missing syntax-highlighting implementation must never prevent a readable text file from being edited.

### G. Non-Text and Binary Files

Do not interpret binary files as raw text or allow accidental binary corruption.

For formats such as PDF, DOCX, and other binary containers:

- Use a dedicated format adapter when safe editing is technically supported.
- Provide extracted-text or preview functionality when applicable.
- Clearly indicate read-only status when a safe native editing adapter is unavailable.
- Never silently convert or overwrite a binary document as plain text.

The format registry must be extensible so additional document adapters can be implemented later.

---

## 4. Format-Aware Editing

Typ3 must provide a unified editing experience while adapting its behavior to the active file type.

### Syntax highlighting

- Typ3 needs to be able to represent the Syntax & highlighting of any text format.
- Maintain consistency with the syntax and theme systems.
- Extend syntax support through modular language adapters.
- Detect the file type automatically.
- Provide appropriate highlighting for supported languages and structured formats.
- Fall back to plain text without failing when highlighting is unavailable.


### Structured data

For JSON, JSONC, JSON5, YAML, TOML, XML, and similar formats, support:

- Syntax-aware highlighting.
- Pretty-printing and formatting where appropriate.
- Raw-text editing.
- Validation and parsing feedback.
- Clear error locations.
- A way to inspect the original source without formatting transformations.

Formatting must only modify the document when the user explicitly requests it.

### JSONL support

Treat `.jsonl` as an important independent format.

Implement:

- Line-by-line record awareness.
- Individual JSON record validation.
- Error reporting identifying the exact line.
- Safe appending of new records.
- Insertion and modification of individual records.
- Preservation of surrounding records and line endings.
- Efficient loading and editing of very large JSONL files.

A malformed record must not prevent the user from viewing or recovering the remaining content.

### Agent sessions and memory

When a recognized session or memory format is opened, provide contextual information where appropriate.

For example:

- Timestamps.
- Message roles.
- Record types.
- Agent identifiers.
- Tool-call information.
- Execution status.
- Session metadata.
- Event boundaries.

Make this information available through an optional structured view while preserving access to the original raw text.

Never silently rewrite, discard, normalize, or reconstruct unknown session fields.

Editing one record must not corrupt other records or change the overall session schema unexpectedly.

---

## 5. Large Files and Performance

Typ3 must remain responsive when opening large source files, session histories, memory stores, and event logs.

Implement:

- Virtualized rendering or equivalent large-document strategies.
- Lazy loading where appropriate.
- Chunked reading and writing for very large documents.
- Efficient line indexing.
- Incremental parsing and validation.
- Debounced expensive operations.
- Background processing for expensive analysis.
- Clear loading and progress indicators.

Implement configurable thresholds for normal, large, and extremely large files.

Depending on size and detected format, Typ3 should automatically select an appropriate editing mode.

For files that exceed safe editing limits, provide an explicit read-only or restricted mode with a clear explanation.

Large files must never silently truncate content during saving.

---

## 6. Encoding, Formatting, and File Integrity

File integrity is a fundamental requirement.

Detect and preserve:

- UTF-8 encoding.
- UTF-8 BOM.
- UTF-16 where supported.
- Other supported text encodings.
- `LF` line endings.
- `CRLF` line endings.
- `CR` line endings where encountered.
- Indentation.
- Trailing whitespace.
- Final newline presence.
- Original formatting and content structure.

UTF-8 should be the default for new files.

Do not silently change a file's encoding or line endings.

For unsupported or ambiguous encodings, present an appropriate warning and provide safe recovery options instead of saving potentially corrupted content.

### Saving integrity

Implement safe file writes using temporary-file and atomic-replacement strategies where supported.

Also support:

- Detection of external file modifications.
- Unsaved-change indicators.
- Confirmation before discarding unsaved changes.
- Conflict detection when another process modifies an open file.
- Recovery from failed writes.
- Clear permissions and filesystem error handling.

Preserve as much of the original file structure as possible.

Provide stable document positions and line/range information for agent operations and accurate diffs.

---

## 7. Sensitive Files and Security

Files such as `.env`, private configuration files, and credential stores must receive special treatment.

Implement:

- Sensitive-file detection.
- Visual warning indicators.
- Optional secret masking in previews.
- Explicit controls for revealing masked content.
- Protection against accidental exposure in logs and telemetry.

Masking must not silently alter the underlying document or saved content.


---

## 8. Dual-Audience Architecture: Humans and AI Agents

Typ3 must serve both users and agents through the same underlying document system.

### Human-facing editing

Provide:

- Fast and reliable text editing.
- Accurate syntax highlighting.
- File-type identification.
- Clear document status.
- Unsaved-change indicators.
- Validation feedback.
- Large-file handling.
- Structured views when useful.
- Consistent visual behavior throughout Typ3.

### Agent-facing editing

Provide a deterministic, typed interface for agents to:

- Open and inspect documents.
- Read file contents.
- Retrieve line numbers and ranges.
- Locate structured records.
- Insert or append content.
- Replace selected ranges.
- Apply patches.
- Edit individual JSONL records.
- Validate structured documents.
- Retrieve validation errors.
- Save changes.
- Detect modification conflicts.

Agent operations must use explicit document identifiers, paths, ranges, and operation results.

Avoid ambiguous text replacement wherever possible.

Support transactional or patch-based edits with validation of expected document state before applying changes.

Agents must be able to work with large files without unnecessarily loading entire documents into memory.

All operations must respect file permissions and existing Syn safety systems.

---

## 9. Typ3 User Interface

### Design direction

Make Typ3 visually consistent

Create a day/sunset/night theme system and design language.

Colors, spacing, typography, borders, panels, and interaction patterns should look 
thin and on a vaporwave style.

Do not introduce a separate visual identity independent of the theme configuration the 3 themes should look like the same spot on a city, only the sun has changed position.

The interface should feel like a natural, polished.

### Main editor menu

The editor tab should contain:

- The document name.
- File type and format information.
- The main editing area.
- An optional contextual information panel. (inside the sidebar)
- Document status and validation indicators.
- Clear unsaved-change indicators.
- The sidebar
The editing area should occupy most of the available space.

### File menu

Place a **File** menu in the sidebar.

It must include:

**Create**

- It lunch the Creating New Files UI

**Save**

- Save changes to the original file.
- Preserve the original location.
- Preserve the original extension and format.
- Preserve the original encoding and line endings whenever possible.
- Keep the current editor tab open.

**Save As...**

- Open a new internal Syn tab dedicated to saving the document.
- Do not open a separate operating-system window for this workflow.
- Allow the user to select a destination folder.
- Allow the user to specify the filename.
- Allow the user to select the output format or extension.
- Show any relevant format compatibility information.
- Provide a final Save action.

When saving to a different format, use the appropriate format handler and validate the resulting content where possible.

Never silently change a file's format simply because the extension has changed.

---

## 10. Creating New Files

Typ3 must support creating new files in every supported format, including unknown formats through the plain-text fallback.

When creating a new document without an existing file, open Typ3 with an internal new-file setup tab.

The setup interface must contain:

1. **File name:** Enter the name of the new file.
2. **Directory:** Select the folder where the file will be created.
3. **File format:** Select the desired format or extension.
4. **Done:** Confirm creation.


After confirmation:

- Create the file in the selected directory.
- Initialize it with the correct format handler.
- Open the newly created file in the main Typ3 editor.
- Allow immediate editing.
- Update the document's identity and state.
- Ensure normal saving works.

Validate invalid filenames, missing directories, unsupported permissions, and existing-file collisions.

Do not overwrite existing files without explicit user authorization and confirmation.

---

## 14. File Format Registry and Extensibility

Implement a centralized format registry.

Each handler should be able to declare capabilities such as:

- File identification.
- Reading.
- Writing.
- Syntax highlighting.
- Formatting.
- Parsing.
- Validation.
- Structured viewing.
- Record-level editing.
- Large-file compatibility.
- Encoding support.
- Agent-operation compatibility.
- Read-only or binary restrictions.

A conceptual interface could resemble:

`FileFormatHandler`

- `id`
- `displayName`
- `extensions`
- `filenames`
- `mimeTypes`
- `detect(content, metadata)`
- `read(file)`
- `write(document, destination)`
- `validate(document)`
- `format(document)`
- `getCapabilities()`

Implement proper typed interfaces using the conventions of the existing codebase.

The registry must support:

- Multiple handlers for related formats.
- Special filenames.
- Unknown file extensions.
- Content-based detection.
- Custom future adapters.
- Explicit capability negotiation.

Avoid large collections of scattered extension-based conditionals throughout the application.

---

## 15. Testing Requirements

Implement automated tests for the editor core, format registry, file operations, integrations, and UI workflows.

### Format tests

Test:

- TXT.
- Markdown.
- TypeScript and JavaScript.
- Python.
- Rust.
- HTML and CSS.
- JSON.
- JSONC and JSON5.
- YAML.
- TOML.
- XML.
- CSV and TSV.
- ENV.
- JSONL.
- Log files.
- Diff and patch files.
- Unknown text extensions.
- Special filenames such as `AGENTS.md`, `CLAUDE.md`, and `Dockerfile`.
- Do test for all the formats u can find/know 

### Structured-file tests

Test:

- Valid documents.
- Malformed documents.
- Invalid JSONL records.
- Individual-record editing.
- Appending and inserting records.
- Preservation of unknown fields.
- Formatting and raw-text preservation.
- Accurate error locations.

### Integrity tests

Test:

- UTF-8 and UTF-16 files.
- BOM preservation.
- LF and CRLF line endings.
- Trailing newlines.
- Indentation preservation.
- Large files.
- Empty files.
- Files with unusual characters.
- Read-only permissions.
- External modifications.
- Failed saves.
- Existing-file collisions.
- Binary-file detection.

### Agent tests

Verify:

- Exact range editing.
- Patch application.
- Append operations.
- Record-level JSONL editing.
- Validation responses.
- Conflict detection.
- Deterministic results.
- Permission enforcement.

### Integration tests

Verify:

Typ3 opens correctly.
The correct source file is loaded every time.
Saving updates the original file.
New-file creation works.
Save As works through its own internal tab.


---

## 16. Implementation Workflow

Follow this implementation sequence.

### Phase 1 — Codebase

Document needed file support, editor behavior, indexing formats, and integration points.

Do not make architectural assumptions before buildind a test of the code.

### Phase 2 — Architecture Design

Define:

- Typ3 core architecture.
- Document and file interfaces.
- Format registry.
- Format handlers.
- File I/O system.
- Agent editing API.
- Tab integration.

Use the simplest architecture that meets the requirements.

Avoid unnecessary abstractions and duplicate infrastructure.

### Phase 3 — Editor Core

Implement:

- Document management.
- Editor state.
- File loading.
- File saving.
- Format detection.
- Syntax integration.
- Universal plain-text fallback.
- Validation.
- Large-file support.
- Encoding and line-ending preservation.

### Phase 4 — User Interface

Build the Typ3 editor UI following the theme system.

Implement:

- Main editor tab.
- File menu.
- Create
- Save.
- Save As internal tab.
- New-file setup tab.
- Validation indicators.
- Document status.
- Appropriate contextual information.


### Phase 6 — Agent Integration

Implement and expose the typed editing interface.

Verify that AI agents can inspect, patch, validate, and save documents through the same underlying document system.

### Phase 7 — Testing and Stabilization

Run automated tests, integration tests, and performance tests.

Fix regressions.

Verify file integrity, session compatibility, and existing application behavior.

Do not consider Typ3 complete merely because the editor UI renders successfully.

---

## 17. Final Acceptance Criteria

Typ3 is complete when all of the following are true:

- It exists as a first-class editor.
- It has a polished UI theme system.
- It opens in its own large application window.
- It supports TXT, Markdown, programming languages, structured data, configuration files, and agent-related formats.
- It supports unknown readable text files through a universal fallback.
- It can create, open, edit, and save supported text files.
- It preserves original file locations and formats when saving.
- Save As uses its own internal Typ3 tab.
- New-file creation includes filename, directory, format, and confirmation.
- It can safely handle JSONL, session histories, and memory files.
- It can work with large text documents without making Typ3 unresponsive.
- It provides structured operations for AI agents.
- It protects file integrity, encoding, line endings.
- It does not duplicate the file-handling or editor infrastructure.
- It does not break existing functionality.

**The ultimate objective is to make Typ3 the universal editing infrastructure one editor, one document system, one format registry, and one consistent editing experience for both humans and AI agents.**

Build it as a production-quality feature, not a prototype or a visual-only implementation.