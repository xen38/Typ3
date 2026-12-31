/**
 * Format Registry and Format Handler contracts (Phase 2).
 *
 * Interfaces + stubs only. Detection precedence and fallback resolution are
 * defined here; concrete handlers are implemented in Phase 5.
 */

export interface FormatCapabilities {
  /** Can open/read files of this format. */
  read: boolean;
  /** Can write/save files of this format. */
  write: boolean;
  /** Can validate and produce diagnostics. */
  validate: boolean;
  /** Syntax highlighting / language support available. */
  syntaxHighlight: boolean;
  /** Structural edit support for AI agents (insert/replace/applyPatch). */
  structuralEdit: boolean;
}

export interface DetectionHint {
  extension: string;    // e.g. ".md", ".jsonl" (lowercase, with dot)
  basename: string;     // e.g. "Dockerfile", "Makefile" (extension stripped)
  name?: string;        // full filename e.g. "AGENTS.md", ".gitignore" (with extension),
                        // used to match dotted special filenames
  mime: string | null;
  firstBytes: Uint8Array | null; // BOM / magic bytes probe
}

export interface FileFormatHandler {
  /** Stable handler id (e.g. "markdown", "jsonl", "plain-text"). */
  id: string;
  /** Human-readable name. */
  name: string;
  /** Extensions this handler owns (lowercase, with dot). */
  extensions: string[];
  /** Special filenames without extensions (e.g. "Dockerfile"). */
  filenames: string[];
  /** MIME types this handler claims. */
  mimeTypes: string[];
  /** Capability set for this format. */
  capabilities: FormatCapabilities;
  /** Detection precedence rank (lower = checked first). */
  precedence: number;
  /**
     * Test whether this handler can handle the given hint. Return confidence
     * 0..1; the registry picks the highest-confidence match subject to
     * precedence ordering.
     */
  detect(_hint: DetectionHint): number;
  /**
   * Extract editable text from a raw binary buffer. Optional; only handlers
   * for lossy binary formats (PDF, DOCX, ...) implement this.
   */
  extract?(buffer: Uint8Array): Promise<string>;
  /**
   * Regenerate a binary buffer from edited text. Optional; only handlers for
   * lossy binary formats implement this. Save-back is lossy (formatting,
   * images, fonts, layout are not preserved).
   */
  regenerate?(text: string): Promise<Uint8Array>;
}

/** Handler that can extract/regenerate lossy binary documents. */
export interface BinaryFormatHandler extends FileFormatHandler {
  extract: (buffer: Uint8Array) => Promise<string>;
  regenerate: (text: string) => Promise<Uint8Array>;
  /** Page count from binary metadata (PDF only; 0 if unavailable). */
  pageCount?: (buffer: Uint8Array) => Promise<number>;
}

export interface FormatRegistry {
  register(handler: FileFormatHandler): void;
  /** Resolve the best handler for a file, or null if none claims it. */
  resolve(hint: DetectionHint): FileFormatHandler | null;
  /** The universal plain-text fallback handler (always registered). */
  fallback(): FileFormatHandler;
}

export class NotImplementedError extends Error {
  constructor(feature: string) {
    super(`Not implemented: ${feature}`);
    this.name = "NotImplementedError";
  }
}

/** Stub registry that always falls back to plain text. */
export class StubFormatRegistry implements FormatRegistry {
  register(_handler: FileFormatHandler): void {
    throw new NotImplementedError("FormatRegistry.register");
  }
  resolve(_hint: DetectionHint): FileFormatHandler | null {
    throw new NotImplementedError("FormatRegistry.resolve");
  }
  fallback(): FileFormatHandler {
    throw new NotImplementedError("FormatRegistry.fallback");
  }
}
