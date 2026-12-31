/**
 * Agent API implementation (Phase 6).
 *
 * Typed editing operations over an in-memory document store, backed by a
 * FileIO adapter and a ValidationEngine. All operations enforce
 * expected-version preconditions (optimistic concurrency) and return typed
 * OpResult values. Designed so the same implementation serves both the agent
 * side and the UI side through Tauri invoke.
 */

import type {
  AgentOperation,
  AgentAPI,
  DocId,
  Range,
  OpResult,
  OpenDocumentInput,
  OpenDocumentResult,
  ReadRangeInput,
  ReadRangeResult,
  InsertInput,
  ReplaceRangeInput,
  AppendInput,
  ApplyPatchInput,
  EditJsonlRecordInput,
  ValidateDocumentInput,
  ValidateDocumentResult,
  SaveDocumentInput,
  DetectConflictsInput,
  DetectConflictsResult,
} from './schema';
import {
  createDocument,
  applyEdit,
  type Document,
  type Edit,
} from '../core/document';
import type { FileIO } from '../io/contracts';
import { defaultFileIO as nodeFileIO } from '../io/node-fs';
import { TauriFileIO } from '../io/tauri-fs';
import { ValidationEngineImpl } from '../validation/engine';
import { FormatRegistry } from '../registry/registry';
import { registerAllHandlers } from '../registry/handlers';

/** Detect whether the app is running inside Tauri (production desktop). */
function isTauri(): boolean {
  try {
    return typeof window !== 'undefined' && !!(window as unknown as { __TAURI__?: unknown }).__TAURI__;
  } catch {
    return false;
  }
}

/** Default FileIO: Tauri adapter in production, Node adapter for dev/test. */
const defaultFileIO: FileIO = isTauri() ? new TauriFileIO() : nodeFileIO;
import { parseJsonlRecords, detectLineEnding, modifyJsonlRecord } from '../jsonl/records';

const now = () => Date.now();

function opResult(docId: DocId, version: number, ok: boolean, error?: string): OpResult {
  return { ok, docId, version, ...(error ? { error } : {}) };
}

function okResult(docId: DocId, version: number): OpResult {
  return opResult(docId, version, true);
}

function failResult(docId: DocId, version: number, error: string): OpResult {
  return opResult(docId, version, false, error);
}

/** Parse a unified-diff hunk header: `@@ -start,count +start,count @@`. */
function parseHunkHeader(line: string): { start: number; count: number } | null {
  const match = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
  if (!match) {
    return null;
  }
  return {
    start: Number(match[1]!),
    count: match[2] !== undefined ? Number(match[2]!) : 1,
  };
}

/** Apply a unified-style patch to document text. Throws on mismatch. */
function applyPatchToText(text: string, patch: string): string {
  const lineEnding = detectLineEnding(text);
  const eol = lineEnding === 'CRLF' ? '\r\n' : lineEnding === 'CR' ? '\r' : '\n';
  const lines = text.split(/\r\n|\r|\n/);

  const patchLines = patch.split(/\r?\n/);
  let lineIndex = 0;

  for (let i = 0; i < patchLines.length; i += 1) {
    const line = patchLines[i]!;

    if (line.startsWith('--- ') || line.startsWith('+++ ') || line === '') {
      continue;
    }

    const hunk = parseHunkHeader(line);
    if (hunk !== null) {
      // 1-based line number to 0-based index; clamp to valid range.
      lineIndex = Math.min(Math.max(hunk.start - 1, 0), lines.length);
      continue;
    }

    if (line.startsWith(' ')) {
      // Context line: must match the document at the current position.
      const content = line.slice(1);
      if (lineIndex >= lines.length || lines[lineIndex] !== content) {
        throw new Error(
          `applyPatch: context mismatch at line ${lineIndex + 1}: expected "${content}", got "${lines[lineIndex] ?? '(end)'}"`
        );
      }
      lineIndex += 1;
    } else if (line.startsWith('-')) {
      // Removal line: must match, then remove.
      const content = line.slice(1);
      if (lineIndex >= lines.length || lines[lineIndex] !== content) {
        throw new Error(
          `applyPatch: removal mismatch at line ${lineIndex + 1}: expected "${content}", got "${lines[lineIndex] ?? '(end)'}"`
        );
      }
      lines.splice(lineIndex, 1);
      // Do not advance lineIndex; the next line shifts into this position.
    } else if (line.startsWith('+')) {
      // Addition line: insert at current position.
      const content = line.slice(1);
      lines.splice(lineIndex, 0, content);
      lineIndex += 1;
    } else if (line.startsWith('\\')) {
      // "No newline at end of file" marker — skip.
      continue;
    } else {
      throw new Error(`applyPatch: unknown patch line: ${line}`);
    }
  }

  return lines.join(eol);
}

/**
 * Find the line index of a JSONL record whose parsed object has a value
 * strictly equal to `key`. Returns -1 when no match is found.
 */
function findJsonlRecordByKey(text: string, key: string): number {
  const records = parseJsonlRecords(text);
  for (const rec of records) {
    if (!rec.valid || rec.parsed === null || typeof rec.parsed !== 'object') {
      continue;
    }
    const obj = rec.parsed as Record<string, unknown>;
    for (const value of Object.values(obj)) {
      if (value === key) {
        return rec.lineIndex;
      }
    }
  }
  return -1;
}

/** Split a path into (extension with dot, basename without extension).
 *
 * Handles dotfiles (`.gitignore` → ext=``, basename=`.gitignore`) and
 * extensionless files (`Dockerfile` → ext=``, basename=`Dockerfile`).
 */
function splitExtension(path: string): { extension: string; basename: string } {
  const fullName = path.split(/[/\\]/).pop() ?? '';
  // A leading dot followed by no other dot means it's a dotfile, not an extension.
  const dotIdx = fullName.lastIndexOf('.');
  if (dotIdx <= 0) {
    return { extension: '', basename: fullName };
  }
  return { extension: fullName.slice(dotIdx).toLowerCase(), basename: fullName.slice(0, dotIdx) };
}

/** Shape of an audit-log entry recorded for every agent operation. */
interface AuditEntry {
  op: string;
  docId: DocId;
  timestamp: number;
  ok: boolean;
  error?: string;
}

/** Real AgentAPI implementation backed by an in-memory document store. */
export class AgentApiImpl implements AgentAPI {
  private docs = new Map<DocId, Document>();
  private io: FileIO;
  private validation = new ValidationEngineImpl();
  private registry = new FormatRegistry();
  private _auditLog: AuditEntry[] = [];

  constructor(io?: FileIO) {
    this.io = io ?? defaultFileIO;
    registerAllHandlers(this.registry);
  }

  /** Number of open documents (for testing/observability). */
  get size(): number {
    return this.docs.size;
  }

  /** Get a document by id, or undefined. */
  get(docId: DocId): Document | undefined {
    return this.docs.get(docId);
  }

  /** Read-only audit log of every executed operation. */
  get auditLog(): readonly AuditEntry[] {
    return this._auditLog;
  }

  /** Validate that an operation's input has all required fields. */
  private validateInput(op: AgentOperation): string | null {
    const input = op.input as unknown as Record<string, unknown>;
    const required: Record<string, string[]> = {
      openDocument: ['path'],
      readRange: ['docId', 'range'],
      insert: ['docId', 'offset', 'text'],
      replaceRange: ['docId', 'range', 'text'],
      append: ['docId', 'text'],
      applyPatch: ['docId', 'patch'],
      editJsonlRecord: ['docId', 'key', 'record'],
      validateDocument: ['docId'],
      saveDocument: ['docId'],
      detectConflicts: ['docId'],
    };
    const fields = required[op.type];
    if (!fields) {
      return `Unknown operation: ${op.type}`;
    }
    for (const field of fields) {
      if (input[field] === undefined || input[field] === null) {
        return `Missing required field "${field}" for operation "${op.type}"`;
      }
      if (field === 'range') {
        const range = input.range as Range | undefined;
        if (range === undefined || range.start === undefined) {
          return 'Missing required field "range.start"';
        }
      }
      if (field === 'path' && typeof input.path !== 'string') {
        return 'Field "path" must be a string';
      }
    }
    return null;
  }

  async execute(op: AgentOperation): Promise<OpResult> {
    // Validate input shape before dispatch.
    const validationError = this.validateInput(op);
    if (validationError !== null) {
      const entry: AuditEntry = { op: op.type, docId: 'unknown', timestamp: now(), ok: false, error: validationError };
      this._auditLog.push(entry);
      return failResult('unknown', 0, validationError);
    }

    const result = await (() => {
      switch (op.type) {
        case 'openDocument':
          return this.openDocument(op.input);
        case 'readRange':
          return this.readRange(op.input);
        case 'insert':
          return this.insert(op.input);
        case 'replaceRange':
          return this.replaceRange(op.input);
        case 'append':
          return this.append(op.input);
        case 'applyPatch':
          return this.applyPatch(op.input);
        case 'editJsonlRecord':
          return this.editJsonlRecord(op.input);
        case 'validateDocument':
          return this.validateDocument(op.input);
        case 'saveDocument':
          return this.saveDocument(op.input);
        case 'detectConflicts':
          return this.detectConflicts(op.input);
        default:
          return failResult('unknown', 0, `Unknown operation: ${(op as { type: string }).type}`);
      }
    })();

    // Record in audit log.
    this._auditLog.push({
      op: op.type,
      docId: result.docId,
      timestamp: now(),
      ok: result.ok,
      ...(result.error ? { error: result.error } : {}),
    });
    return result;
  }

  /* ── openDocument ──────────────────────────────────────────────── */

  private async openDocument(input: OpenDocumentInput): Promise<OpResult> {
    // Detect the format handler for this file.
    const { extension, basename } = splitExtension(input.path);
    const hint = {
      extension,
      basename,
      name: input.path.split(/[/\\]/).pop() ?? '',
      mime: null,
      firstBytes: null,
    };
    const handler = this.registry.resolve(hint);

    // For lossy binary formats (pdf/docx), read raw bytes and extract text.
    if (handler && typeof (handler as { extract?: unknown }).extract === 'function') {
      let buffer: Uint8Array;
      try {
        buffer = await this.io.readBuffer(input.path);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return failResult('unknown', 0, `openDocument: ${message}`);
      }
      let extracted: string;
      try {
        extracted = await (handler as { extract: (buffer: Uint8Array) => Promise<string> }).extract(buffer);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return failResult('unknown', 0, `openDocument: extract failed: ${message}`);
      }
      const doc = createDocument(extracted, input.path);
      this.docs.set(doc.id, doc);

      return {
        ...okResult(doc.id, doc.version),
        ok: true,
        formatId: handler.id,
        encoding: { charset: 'UTF-8', hasBOM: false, lineEnding: 'LF' },
        text: extracted,
      } as OpenDocumentResult;
    }

    // Default text read path.
    let readResult;
    try {
      readResult = await this.io.read(input.path);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return failResult('unknown', 0, `openDocument: ${message}`);
    }

    const doc = createDocument(readResult.text, input.path);
    this.docs.set(doc.id, doc);

    return {
      ...okResult(doc.id, doc.version),
      ok: true,
      formatId: doc.formatId,
      encoding: readResult.encoding,
      text: readResult.text,
    } as OpenDocumentResult;
  }

  /* ── readRange ─────────────────────────────────────────────────── */

  private async readRange(input: ReadRangeInput): Promise<OpResult> {
    const doc = this.docs.get(input.docId);
    if (!doc) {
      return failResult(input.docId, 0, `readRange: document not found: ${input.docId}`);
    }

    const { start, end } = input.range;
    const clampedStart = Math.min(Math.max(start, 0), doc.text.length);
    const clampedEnd = Math.min(Math.max(end, clampedStart), doc.text.length);
    const text = doc.text.slice(clampedStart, clampedEnd);

    const lineCount = text.split(/\r\n|\r|\n/).length;

    return {
      ...okResult(doc.id, doc.version),
      ok: true,
      text,
      lineCount,
    } as ReadRangeResult;
  }

  /* ── insert ────────────────────────────────────────────────────── */

  private async insert(input: InsertInput): Promise<OpResult> {
    return this.mutate(
      input.docId,
      input.expectedVersion,
      (doc) => {
        const edit: Edit = { type: 'insert', offset: input.offset, text: input.text };
        return applyEdit(doc, edit);
      },
      `insert`
    );
  }

  /* ── replaceRange ──────────────────────────────────────────────── */

  private async replaceRange(input: ReplaceRangeInput): Promise<OpResult> {
    return this.mutate(
      input.docId,
      input.expectedVersion,
      (doc) => {
        const edit: Edit = {
          type: 'replaceRange',
          start: input.range.start,
          end: input.range.end,
          text: input.text,
        };
        return applyEdit(doc, edit);
      },
      `replaceRange`
    );
  }

  /* ── append ────────────────────────────────────────────────────── */

  private async append(input: AppendInput): Promise<OpResult> {
    return this.mutate(
      input.docId,
      input.expectedVersion,
      (doc) => {
        const edit: Edit = { type: 'append', text: input.text };
        return applyEdit(doc, edit);
      },
      `append`
    );
  }

  /* ── applyPatch ────────────────────────────────────────────────── */

  private async applyPatch(input: ApplyPatchInput): Promise<OpResult> {
    return this.mutate(
      input.docId,
      input.expectedVersion,
      (doc) => {
        const nextText = applyPatchToText(doc.text, input.patch);
        const next: Document = {
          ...doc,
          text: nextText,
          version: doc.version + 1,
          dirty: true,
          lastSavedAt: doc.lastSavedAt,
        };
        return next;
      },
      `applyPatch`
    );
  }

  /* ── editJsonlRecord ───────────────────────────────────────────── */

  private async editJsonlRecord(input: EditJsonlRecordInput): Promise<OpResult> {
    return this.mutate(
      input.docId,
      input.expectedVersion,
      (doc) => {
        const lineIndex = findJsonlRecordByKey(doc.text, input.key);
        if (lineIndex === -1) {
          throw new Error(`editJsonlRecord: no record found for key "${input.key}"`);
        }
        const nextText = modifyJsonlRecord(doc.text, lineIndex, input.record);
        const next: Document = {
          ...doc,
          text: nextText,
          version: doc.version + 1,
          dirty: true,
          lastSavedAt: doc.lastSavedAt,
        };
        return next;
      },
      `editJsonlRecord`
    );
  }

  /* ── validateDocument ──────────────────────────────────────────── */

  private async validateDocument(input: ValidateDocumentInput): Promise<OpResult> {
    const doc = this.docs.get(input.docId);
    if (!doc) {
      return failResult(input.docId, 0, `validateDocument: document not found: ${input.docId}`);
    }

    const diagnostics = this.validation.validate(input.docId, doc.text, doc.formatId, doc.version);
    return {
      ok: true,
      docId: input.docId,
      version: doc.version,
      diagnostics,
    } as ValidateDocumentResult;
  }

  /* ── saveDocument ──────────────────────────────────────────────── */

  private async saveDocument(input: SaveDocumentInput): Promise<OpResult> {
    const doc = this.docs.get(input.docId);
    if (!doc) {
      return failResult(input.docId, 0, `saveDocument: document not found: ${input.docId}`);
    }

    if (input.expectedVersion !== undefined && input.expectedVersion !== doc.version) {
      return failResult(
        input.docId,
        doc.version,
        `saveDocument: expected version ${input.expectedVersion}, current version ${doc.version}`
      );
    }

    const targetPath = input.path ?? doc.path;
    if (!targetPath) {
      return failResult(input.docId, doc.version, 'saveDocument: no target path');
    }

    // Detect handler for lossy binary save-back (pdf/docx → regenerate bytes).
    const { extension, basename } = splitExtension(targetPath);
    const hint = {
      extension,
      basename,
      name: targetPath.split(/[/\\]/).pop() ?? '',
      mime: null,
      firstBytes: null,
    };
    const handler = this.registry.resolve(hint);

    try {
      if (handler && typeof (handler as { regenerate?: unknown }).regenerate === 'function') {
        const bytes = await (handler as { regenerate: (text: string) => Promise<Uint8Array> }).regenerate(doc.text);
        await this.io.write({ path: targetPath, bytes });
      } else {
        await this.io.write({
          path: targetPath,
          text: doc.text,
          encoding: doc.encoding,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return failResult(input.docId, doc.version, `saveDocument: ${message}`);
    }

    const next: Document = {
      ...doc,
      path: targetPath,
      dirty: false,
      lastSavedAt: now(),
    };
    this.docs.set(doc.id, next);

    return okResult(doc.id, doc.version);
  }

  /* ── detectConflicts ───────────────────────────────────────────── */

  private async detectConflicts(input: DetectConflictsInput): Promise<OpResult> {
    const doc = this.docs.get(input.docId);
    if (!doc) {
      return failResult(input.docId, 0, `detectConflicts: document not found: ${input.docId}`);
    }

    if (!doc.path) {
      return {
        ...okResult(doc.id, doc.version),
        ok: true,
        conflict: false,
        onDiskVersion: doc.version,
      } as DetectConflictsResult;
    }

    try {
      const stat = await this.io.stat(doc.path);
      if (!stat.exists) {
        return {
          ...okResult(doc.id, doc.version),
          ok: true,
          conflict: true,
          onDiskVersion: doc.version,
        } as DetectConflictsResult;
      }
      // Conflict if the on-disk mtime is newer than the last save time.
      const onDiskNewer = stat.mtimeMs > (doc.lastSavedAt ?? 0);
      return {
        ...okResult(doc.id, doc.version),
        ok: true,
        conflict: onDiskNewer,
        onDiskVersion: doc.version,
      } as DetectConflictsResult;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return failResult(input.docId, doc.version, `detectConflicts: ${message}`);
    }
  }

  /* ── internal helpers ──────────────────────────────────────────── */

  private async mutate(
    docId: DocId,
    expectedVersion: number | undefined,
    apply: (doc: Document) => Document,
    opName: string
  ): Promise<OpResult> {
    const doc = this.docs.get(docId);
    if (!doc) {
      return failResult(docId, 0, `${opName}: document not found: ${docId}`);
    }

    if (expectedVersion !== undefined && expectedVersion !== doc.version) {
      return failResult(
        docId,
        doc.version,
        `${opName}: expected version ${expectedVersion}, current version ${doc.version}`
      );
    }

    try {
      const next = apply(doc);
      this.docs.set(docId, next);
      return okResult(docId, next.version);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return failResult(docId, doc.version, `${opName}: ${message}`);
    }
  }
}
