/**
 * Validation Engine contract (Phase 2).
 *
 * Interfaces + stubs only. Diagnostics are produced by format handlers and
 * rendered in the CodeMirror gutter (wired in Phase 3).
 */

export interface Diagnostic {
  /** Stable rule / check id (e.g. "jsonl.trailing-comma"). */
  ruleId: string;
  /** Human-readable message. */
  message: string;
  severity: "error" | "warning" | "info";
  /** Zero-based line (inclusive). */
  startLine: number;
  /** Zero-based column (inclusive). */
  startCol: number;
  /** Zero-based line (exclusive). */
  endLine: number;
  /** Zero-based column (exclusive). */
  endCol: number;
  /** Document version this diagnostic was computed against. */
  version: number;
}

export interface ValidationEngine {
  validate(docId: string, text: string, formatId: string): Diagnostic[];
  clear(docId: string): void;
}

export class NotImplementedError extends Error {
  constructor(feature: string) {
    super(`Not implemented: ${feature}`);
    this.name = "NotImplementedError";
  }
}

/** Stub validation engine: no diagnostics until handlers are implemented. */
export class StubValidationEngine implements ValidationEngine {
  validate(): Diagnostic[] {
    return [];
  }
  clear(): void {
    throw new NotImplementedError("ValidationEngine.clear");
  }
}
