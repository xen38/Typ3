/**
 * Agent Interaction Layer.
 *
 * Programmatic API for agents to read and write the editor state. Wraps an
 * `AgentAPI` (backed by the in-memory document store) and a `FileIO` (filesystem
 * access) and exposes the agent command set, each returning
 * `{ success, data, error }`. Path validation prevents directory traversal and
 * binary files are enforced as read-only.
 */

import type { AgentAPI, AgentOperation, DocId, OpResult, OpenDocumentResult } from './schema';
import type { Document } from '../core/document';
import type { FileIO } from '../io/contracts';
import { validatePath, isReadOnlyPath, basename } from './path-security';
import { keyboardManager } from '../keyboard/manager';

/** Minimal store surface the agent interface needs. */
interface AgentStore {
  execute(op: AgentOperation): Promise<OpResult>;
  get(docId: DocId): Document | undefined;
  readonly size: number;
}

export interface CommandResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface OpenFileResult {
  docId: DocId;
  path: string;
  name: string;
  text: string;
  version: number;
  formatId: string;
  encoding: { charset: string; hasBOM: boolean; lineEnding: 'LF' | 'CRLF' | 'CR' };
}

export interface ReadContentResult {
  path: string;
  text: string;
  encoding: { charset: string; hasBOM: boolean; lineEnding: 'LF' | 'CRLF' | 'CR' };
  size: number;
  mtimeMs: number;
}

export interface WriteContentResult {
  path: string;
  version: number;
  mtimeMs: number;
}

export interface ActiveDocument {
  docId: DocId | null;
  path: string | null;
  text: string;
  version: number;
  selection: { anchor: number; head: number };
  dirty: boolean;
  formatId: string;
}

export interface OpenFileEntry {
  docId: DocId;
  path: string;
  name: string;
}

/** Snapshot of document text kept for undo/redo exposure. */
interface DocSnapshots {
  undo: string[];
  redo: string[];
}

export class AgentInterface {
  private api: AgentStore;
  private io: FileIO;
  private activeDocId: DocId | null = null;
  private openFiles = new Map<DocId, { path: string; name: string }>();
  private snapshots = new Map<DocId, DocSnapshots>();

  constructor(api: AgentStore, io: FileIO) {
    this.api = api;
    this.io = io;
  }

  /* ── document model access ─────────────────────────────────── */

  getActiveDocument(): ActiveDocument {
    if (!this.activeDocId) {
      return {
        docId: null,
        path: null,
        text: '',
        version: 0,
        selection: { anchor: 0, head: 0 },
        dirty: false,
        formatId: 'plain-text',
      };
    }
    const doc = this.api.get(this.activeDocId);
    if (!doc) {
      return {
        docId: this.activeDocId,
        path: null,
        text: '',
        version: 0,
        selection: { anchor: 0, head: 0 },
        dirty: false,
        formatId: 'plain-text',
      };
    }
    return {
      docId: doc.id,
      path: doc.path,
      text: doc.text,
      version: doc.version,
      selection: doc.selection,
      dirty: doc.dirty,
      formatId: doc.formatId,
    };
  }

  /* ── commands ──────────────────────────────────────────────── */

  async openFile(filePath: string): Promise<CommandResult<OpenFileResult>> {
    const validation = validatePath(filePath);
    if (!validation.ok) {
      return { success: false, error: validation.error };
    }
    if (isReadOnlyPath(filePath)) {
      return { success: false, error: 'binary files cannot be opened for editing' };
    }

    const result = await this.api.execute({
      type: 'openDocument',
      input: { path: filePath },
    });
    if (!result.ok) {
      return { success: false, error: result.error };
    }
    const doc = result as unknown as OpenDocumentResult;
    this.activeDocId = doc.docId;
    this.openFiles.set(doc.docId, { path: filePath, name: basename(filePath) });
    this.snapshots.set(doc.docId, { undo: [], redo: [] });

    return {
      success: true,
      data: {
        docId: doc.docId,
        path: filePath,
        name: basename(filePath),
        text: doc.text,
        version: doc.version,
        formatId: doc.formatId,
        encoding: doc.encoding,
      },
    };
  }

  async saveFile(filePath?: string): Promise<CommandResult<{ docId: DocId; version: number; path: string }>> {
    const docId = this.activeDocId;
    if (!docId) {
      return { success: false, error: 'no active document' };
    }
    const targetPath = filePath ?? (this.api.get(docId)?.path ?? null);
    if (!targetPath) {
      return { success: false, error: 'no target path' };
    }
    const validation = validatePath(targetPath);
    if (!validation.ok) {
      return { success: false, error: validation.error };
    }
    if (isReadOnlyPath(targetPath)) {
      return { success: false, error: 'binary files are read-only' };
    }

    const result = await this.api.execute({
      type: 'saveDocument',
      input: { docId, path: targetPath },
    });
    if (!result.ok) {
      return { success: false, error: result.error };
    }
    const doc = this.api.get(docId)!;
    return {
      success: true,
      data: { docId, version: doc.version, path: targetPath },
    };
  }

  async readContent(filePath: string): Promise<CommandResult<ReadContentResult>> {
    const validation = validatePath(filePath);
    if (!validation.ok) {
      return { success: false, error: validation.error };
    }
    try {
      const read = await this.io.read(filePath);
      return {
        success: true,
        data: {
          path: filePath,
          text: read.text,
          encoding: read.encoding,
          size: read.size,
          mtimeMs: read.mtimeMs,
        },
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  async writeContent(filePath: string, text: string): Promise<CommandResult<WriteContentResult>> {
    const validation = validatePath(filePath);
    if (!validation.ok) {
      return { success: false, error: validation.error };
    }
    if (isReadOnlyPath(filePath)) {
      return { success: false, error: 'binary files are read-only' };
    }
    try {
      const written = await this.io.write({ path: filePath, text });
      return {
        success: true,
        data: { path: filePath, version: written.version, mtimeMs: written.mtimeMs },
      };
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  private requireDoc(docId: DocId): Document | null {
    return this.api.get(docId) ?? null;
  }

  private snapshot(docId: DocId, text: string): void {
    const snap = this.snapshots.get(docId) ?? { undo: [], redo: [] };
    snap.undo.push(text);
    if (snap.undo.length > 100) snap.undo.shift();
    snap.redo = [];
    this.snapshots.set(docId, snap);
  }

  async insertText(input: {
    docId?: DocId;
    position: number;
    text: string;
    expectedVersion?: number;
  }): Promise<CommandResult<{ docId: DocId; version: number; position: number }>> {
    const docId = input.docId ?? this.activeDocId;
    if (!docId) {
      return { success: false, error: 'no active document' };
    }
    const doc = this.requireDoc(docId);
    if (!doc) {
      return { success: false, error: `document not found: ${docId}` };
    }
    this.snapshot(docId, doc.text);

    const result = await this.api.execute({
      type: 'insert',
      input: { docId, offset: input.position, text: input.text, expectedVersion: input.expectedVersion },
    });
    if (!result.ok) {
      return { success: false, error: result.error };
    }
    const next = this.api.get(docId)!;
    return { success: true, data: { docId, version: next.version, position: input.position + input.text.length } };
  }

  async replaceRange(input: {
    docId?: DocId;
    start: number;
    end: number;
    text: string;
    expectedVersion?: number;
  }): Promise<CommandResult<{ docId: DocId; version: number; start: number; end: number }>> {
    const docId = input.docId ?? this.activeDocId;
    if (!docId) {
      return { success: false, error: 'no active document' };
    }
    const doc = this.requireDoc(docId);
    if (!doc) {
      return { success: false, error: `document not found: ${docId}` };
    }
    this.snapshot(docId, doc.text);

    const result = await this.api.execute({
      type: 'replaceRange',
      input: { docId, range: { start: input.start, end: input.end }, text: input.text, expectedVersion: input.expectedVersion },
    });
    if (!result.ok) {
      return { success: false, error: result.error };
    }
    const next = this.api.get(docId)!;
    return { success: true, data: { docId, version: next.version, start: input.start, end: input.end } };
  }

  async closeFile(docId: DocId): Promise<CommandResult<{ docId: DocId }>> {
    this.openFiles.delete(docId);
    this.snapshots.delete(docId);
    if (this.activeDocId === docId) {
      this.activeDocId = null;
    }
    return { success: true, data: { docId } };
  }

  async executeKeyboardShortcut(shortcutId: string): Promise<CommandResult<{ shortcutId: string; executed: boolean }>> {
    const executed = keyboardManager.execute(shortcutId);
    return {
      success: executed,
      data: { shortcutId, executed },
      ...(executed ? {} : { error: `unknown shortcut: ${shortcutId}` }),
    };
  }

  listOpenFiles(): OpenFileEntry[] {
    return Array.from(this.openFiles.entries()).map(([docId, entry]) => ({
      docId,
      path: entry.path,
      name: entry.name,
    }));
  }

  /* ── undo/redo exposure ────────────────────────────────────── */

  async undo(docId?: DocId): Promise<CommandResult<{ docId: DocId; version: number; text: string }>> {
    const target = docId ?? this.activeDocId;
    if (!target) {
      return { success: false, error: 'no document' };
    }
    const snap = this.snapshots.get(target);
    const previous = snap?.undo.pop();
    if (previous === undefined) {
      return { success: false, error: 'nothing to undo' };
    }
    const doc = this.requireDoc(target);
    if (!doc) {
      return { success: false, error: `document not found: ${target}` };
    }
    // Push current text onto the redo stack before replacing.
    const redo = snap!.redo;
    redo.push(doc.text);
    if (redo.length > 100) redo.shift();

    const result = await this.api.execute({
      type: 'replaceRange',
      input: { docId: target, range: { start: 0, end: doc.text.length }, text: previous, expectedVersion: doc.version },
    });
    if (!result.ok) {
      redo.pop();
      return { success: false, error: result.error };
    }
    const next = this.api.get(target)!;
    return { success: true, data: { docId: target, version: next.version, text: next.text } };
  }

  async redo(docId?: DocId): Promise<CommandResult<{ docId: DocId; version: number; text: string }>> {
    const target = docId ?? this.activeDocId;
    if (!target) {
      return { success: false, error: 'no document' };
    }
    const snap = this.snapshots.get(target);
    const nextText = snap?.redo.pop();
    if (nextText === undefined) {
      return { success: false, error: 'nothing to redo' };
    }
    const doc = this.requireDoc(target);
    if (!doc) {
      return { success: false, error: `document not found: ${target}` };
    }
    this.snapshots.get(target)!.undo.push(doc.text);

    const result = await this.api.execute({
      type: 'replaceRange',
      input: { docId: target, range: { start: 0, end: doc.text.length }, text: nextText, expectedVersion: doc.version },
    });
    if (!result.ok) {
      return { success: false, error: result.error };
    }
    const next = this.api.get(target)!;
    return { success: true, data: { docId: target, version: next.version, text: next.text } };
  }
}
