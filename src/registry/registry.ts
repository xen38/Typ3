/**
 * Format Registry runtime (Phase 3).
 *
 * Maintains registered format handlers and resolves the best handler for a
 * DetectionHint. Precedence: exact filename match → extension match →
 * plain-text fallback. The plain-text fallback is always registered.
 */

import type {
  DetectionHint,
  FileFormatHandler,
  FormatRegistry,
} from './format-handler';

const PLAIN_TEXT_HANDLER: FileFormatHandler = {
  id: 'plain-text',
  name: 'Plain Text',
  extensions: [],
  filenames: [],
  mimeTypes: [],
  capabilities: {
    read: true,
    write: true,
    validate: false,
    syntaxHighlight: false,
    structuralEdit: false,
  },
  precedence: 100,
  detect: () => 0.5,
};

/** Format Registry implementation backed by detection.ts precedence rules. */
export class FormatRegistryImpl implements FormatRegistry {
  private handlers = new Map<string, FileFormatHandler>();

  constructor() {
    this.register(PLAIN_TEXT_HANDLER);
  }

  register(handler: FileFormatHandler): void {
    this.handlers.set(handler.id, handler);
  }

  resolve(hint: DetectionHint): FileFormatHandler | null {
    // 1. Exact filename match (case-insensitive). Prefer the full filename
    //    (with extension) so dotted special filenames such as "AGENTS.md" or
    //    ".gitignore" resolve correctly; fall back to the extension-stripped
    //    basename otherwise.
    const fullName = (hint.name ?? hint.basename).toLowerCase();
    const basename = hint.basename.toLowerCase();
    const namesToTry = fullName === basename ? [basename] : [fullName, basename];
    for (const name of namesToTry) {
      for (const handler of this.handlers.values()) {
        if (
          handler.filenames.some((f) => f.toLowerCase() === name)
        ) {
          return handler;
        }
      }
    }

    // 2. Extension match (case-insensitive).
    const ext = hint.extension.toLowerCase();
    if (ext) {
      for (const handler of this.handlers.values()) {
        if (
          handler.extensions.some((e) => e.toLowerCase() === ext)
        ) {
          return handler;
        }
      }
    }

    // 3. Universal plain-text fallback.
    return this.handlers.get('plain-text') ?? null;
  }

  fallback(): FileFormatHandler {
    return this.handlers.get('plain-text')!;
  }
}

export { FormatRegistryImpl as FormatRegistry };
