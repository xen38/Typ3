/**
 * Core document model for Typ3.
 *
 * Phase 3: real implementation of createDocument and applyEdit.
 * Format detection delegates to src/registry/detection.
 */

import { detectFormat } from '../registry/detection';

export interface Selection {
  /** Zero-based character offset of the anchor (start of selection). */
  anchor: number;
  /** Zero-based character offset of the head (end of selection). */
  head: number;
}

export interface EncodingInfo {
  /** Canonical charset label (e.g. "UTF-8", "UTF-16LE", "windows-1252"). */
  charset: string;
  /** Whether a BOM was present on read and should be preserved on write. */
  hasBOM: boolean;
  /** Line ending in use: "LF" | "CRLF" | "CR". */
  lineEnding: "LF" | "CRLF" | "CR";
}

export interface Document {
  /** Stable document identifier used by the agent API and tab model. */
  id: string;
  /** Absolute file path on disk (unset for unsaved scratch documents). */
  path: string | null;
  /** Current document text. */
  text: string;
  /** Detected/assigned format handler id (e.g. "markdown", "jsonl"). */
  formatId: string;
  /** Encoding detected on read; preserved unless the user changes it. */
  encoding: EncodingInfo;
  /** Monotonically increasing version; incremented on every change. */
  version: number;
  /** Whether unsaved changes exist. */
  dirty: boolean;
  /** Current caret / selection. */
  selection: Selection;
  /** UNIX ms timestamp of last save; null if never saved. */
  lastSavedAt: number | null;
}

export class NotImplementedError extends Error {
  constructor(feature: string) {
    super(`Not implemented: ${feature}`);
    this.name = "NotImplementedError";
  }
}

export type Edit =
  | { type: 'insert'; offset: number; text: string }
  | { type: 'replaceRange'; start: number; end: number; text: string }
  | { type: 'append'; text: string };

const DEFAULT_ENCODING: EncodingInfo = {
  charset: 'UTF-8',
  hasBOM: false,
  lineEnding: 'LF',
};

function generateId(): string {
  const crypto = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (crypto?.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function defaultEncodingFor(text: string): EncodingInfo {
  const hasCRLF = /\r\n/.test(text);
  if (hasCRLF) {
    return { ...DEFAULT_ENCODING, lineEnding: 'CRLF' };
  }
  const hasCR = /\r/.test(text);
  if (hasCR) {
    return { ...DEFAULT_ENCODING, lineEnding: 'CR' };
  }
  return DEFAULT_ENCODING;
}

export function createDocument(text: string, path: string | null): Document {
  const formatId = path ? detectFormat(path) : 'plain-text';
  const doc: Document = {
    id: generateId(),
    path,
    text,
    formatId,
    encoding: defaultEncodingFor(text),
    version: 1,
    dirty: false,
    selection: { anchor: 0, head: 0 },
    lastSavedAt: null,
  };
  return doc;
}

export function applyEdit(doc: Document, edit: Edit): Document {
  const { text: nextText, selection } = applyEditToText(doc.text, edit);
  const next: Document = {
    ...doc,
    text: nextText,
    version: doc.version + 1,
    dirty: true,
    selection,
    lastSavedAt: doc.lastSavedAt,
  };
  return next;
}

function applyEditToText(text: string, edit: Edit): { text: string; selection: Selection } {
  switch (edit.type) {
    case 'insert': {
      const offset = Math.min(Math.max(edit.offset, 0), text.length);
      const next = text.slice(0, offset) + edit.text + text.slice(offset);
      const pos = offset + edit.text.length;
      return { text: next, selection: { anchor: pos, head: pos } };
    }
    case 'replaceRange': {
      const start = Math.min(Math.max(edit.start, 0), text.length);
      const end = Math.min(Math.max(edit.end, start), text.length);
      const next = text.slice(0, start) + edit.text + text.slice(end);
      const pos = start + edit.text.length;
      return { text: next, selection: { anchor: pos, head: pos } };
    }
    case 'append': {
      const next = text + edit.text;
      const pos = next.length;
      return { text: next, selection: { anchor: pos, head: pos } };
    }
    default:
      throw new NotImplementedError(`applyEdit:unknown`);
  }
}
