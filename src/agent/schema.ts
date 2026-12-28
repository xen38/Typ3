/**
 * Agent Interface contract (Phase 2).
 *
 * Typed, structured operations over documents with explicit doc IDs, paths,
 * ranges, and expected-version preconditions. Implemented in Phase 6.
 */

import type { Diagnostic } from '../validation/diagnostic';

export type DocId = string;

/** A range within a document, zero-based character offsets. */
export interface Range {
  start: number;
  end: number;
}

/** Base result for every agent operation. */
export interface OpResult {
  ok: boolean;
  docId: DocId;
  version: number;
  error?: string;
}

/** openDocument: load or create a document. */
export interface OpenDocumentInput {
  path: string;
  createIfMissing?: boolean;
}
export interface OpenDocumentResult extends OpResult {
  formatId: string;
  encoding: {
    charset: string;
    hasBOM: boolean;
    lineEnding: "LF" | "CRLF" | "CR";
  };
  text: string;
}

/** readRange: read a character range of a document. */
export interface ReadRangeInput {
  docId: DocId;
  range: Range;
}
export interface ReadRangeResult extends OpResult {
  text: string;
}

/** insert: insert text at an offset. */
export interface InsertInput {
  docId: DocId;
  offset: number;
  text: string;
  expectedVersion?: number;
}

/** replaceRange: replace [start, end) with new text. */
export interface ReplaceRangeInput {
  docId: DocId;
  range: Range;
  text: string;
  expectedVersion?: number;
}

/** append: append text at end of document. */
export interface AppendInput {
  docId: DocId;
  text: string;
  expectedVersion?: number;
}

/** applyPatch: apply a unified-style patch to a document. */
export interface ApplyPatchInput {
  docId: DocId;
  patch: string;
  expectedVersion?: number;
}

/** editJsonlRecord: edit a record in a JSONL file by key. */
export interface EditJsonlRecordInput {
  docId: DocId;
  key: string;
  record: unknown;
  expectedVersion?: number;
}

/** validateDocument: run validation engine on a document. */
export interface ValidateDocumentInput {
  docId: DocId;
}

export interface ValidateDocumentResult extends OpResult {
  diagnostics: Diagnostic[];
}

/** saveDocument: persist a document to disk. */
export interface SaveDocumentInput {
  docId: DocId;
  path?: string; // Save As target
  expectedVersion?: number;
}

/** detectConflicts: check for external modifications since last read. */
export interface DetectConflictsInput {
  docId: DocId;
}
export interface DetectConflictsResult extends OpResult {
  conflict: boolean;
  onDiskVersion: number;
}

export type AgentOperation =
  | { type: "openDocument"; input: OpenDocumentInput }
  | { type: "readRange"; input: ReadRangeInput }
  | { type: "insert"; input: InsertInput }
  | { type: "replaceRange"; input: ReplaceRangeInput }
  | { type: "append"; input: AppendInput }
  | { type: "applyPatch"; input: ApplyPatchInput }
  | { type: "editJsonlRecord"; input: EditJsonlRecordInput }
  | { type: "validateDocument"; input: ValidateDocumentInput }
  | { type: "saveDocument"; input: SaveDocumentInput }
  | { type: "detectConflicts"; input: DetectConflictsInput };

export interface AgentAPI {
  execute(op: AgentOperation): Promise<OpResult>;
}

export class NotImplementedError extends Error {
  constructor(feature: string) {
    super(`Not implemented: ${feature}`);
    this.name = "NotImplementedError";
  }
}

/** Stub agent API: every operation throws until Phase 6. */
export class StubAgentAPI implements AgentAPI {
  async execute(): Promise<OpResult> {
    throw new NotImplementedError("AgentAPI.execute");
  }
}
