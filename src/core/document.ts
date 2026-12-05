/**
 * Core document model for Typ3.
 *
 * Phase 2: interfaces + stubs only. No feature behavior beyond throwing
 * NotImplementedError so the code compiles but is explicitly pending.
 */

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

/** Stub: create a document from raw text. Throws until Editor Core is implemented. */
export function createDocument(_text: string, _path: string | null): Document {
  throw new NotImplementedError("createDocument");
}

/** Stub: apply a typed edit to a document, returning a new version. */
export function applyEdit(_doc: Document, _edit: unknown): Document {
  throw new NotImplementedError("applyEdit");
}
