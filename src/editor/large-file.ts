/**
 * Large-file handling for Typ3.
 *
 * Provides mode classification, visible-window computation, and chunked
 * read operations so large files can be edited without eagerly validating
 * or rendering their full contents. All read operations preserve content:
 * chunking and windowing only slice views of the text, and writes go
 * through atomicWrite(), which never truncates in place.
 */

export enum LargeFileMode {
  Normal = 'normal',
  Large = 'large',
  ExtremelyLarge = 'extremely-large',
}

export interface LargeFileConfig {
  /** Files below this line count are "normal" (default 10000). */
  normalMaxLines: number;
  /** Files below this line count are "large" (default 100000). */
  largeMaxLines: number;
  /** Normal-mode byte ceiling (default 5 MB). */
  normalMaxBytes: number;
  /** Large-mode byte ceiling (default 50 MB). */
  largeMaxBytes: number;
  /** Lines per chunk for chunked reads/validation (default 5000). */
  chunkSizeLines: number;
  /** Lines to render around the viewport center (default 100). */
  windowLines: number;
  /** Mode at or above which documents become read-only (default "extremely-large"). */
  readOnlyBeyond: LargeFileMode;
}

export const DEFAULT_LARGE_FILE_CONFIG: LargeFileConfig = {
  normalMaxLines: 10_000,
  largeMaxLines: 100_000,
  normalMaxBytes: 5_000_000,
  largeMaxBytes: 50_000_000,
  chunkSizeLines: 5_000,
  windowLines: 100,
  readOnlyBeyond: LargeFileMode.ExtremelyLarge,
};

/** Rank of each mode: higher means more restrictive. Ordered low to high. */
const MODE_ORDER: LargeFileMode[] = [
  LargeFileMode.Normal,
  LargeFileMode.Large,
  LargeFileMode.ExtremelyLarge,
];

function modeRank(mode: LargeFileMode): number {
  return MODE_ORDER.indexOf(mode);
}

const LINE_BREAK = /\r?\n/;

/** Splits text into lines, keeping each line's terminator intact. */
function splitIntoLines(text: string): string[] {
  const lines: string[] = [];
  let rest = text;
  while (rest.length > 0) {
    const breakIndex = rest.search(LINE_BREAK);
    if (breakIndex === -1) {
      lines.push(rest);
      rest = '';
    } else {
      const matched = rest.slice(breakIndex).match(LINE_BREAK)!;
      const terminatorLength = matched[0]!.length;
      lines.push(rest.slice(0, breakIndex + terminatorLength));
      rest = rest.slice(breakIndex + terminatorLength);
    }
  }
  return lines;
}

export class LargeFileManager {
  private readonly config: LargeFileConfig;

  constructor(config?: Partial<LargeFileConfig>) {
    this.config = { ...DEFAULT_LARGE_FILE_CONFIG, ...config };
  }

  /**
   * Classifies a document by size and line count:
   * "extremely-large" beyond largeMaxBytes/largeMaxLines,
   * "large" beyond normalMaxBytes/normalMaxLines, else "normal".
   */
  classify(sizeBytes: number, lineCount: number): LargeFileMode {
    if (
      sizeBytes > this.config.largeMaxBytes ||
      lineCount > this.config.largeMaxLines
    ) {
      return LargeFileMode.ExtremelyLarge;
    }
    if (
      sizeBytes > this.config.normalMaxBytes ||
      lineCount > this.config.normalMaxLines
    ) {
      return LargeFileMode.Large;
    }
    return LargeFileMode.Normal;
  }

  /** True when `mode` is at or beyond the configured read-only threshold. */
  isReadOnly(mode: LargeFileMode): boolean {
    return modeRank(mode) >= modeRank(this.config.readOnlyBeyond);
  }

  /**
   * Computes the visible line window around `centerLine`, clamped to [0, lineCount].
   * Returns zero-based [start, end) line indices.
   */
  getWindow(
    lineCount: number,
    centerLine: number,
    windowLines?: number,
  ): { start: number; end: number } {
    const size = Math.max(1, windowLines ?? this.config.windowLines);
    let start = centerLine - Math.floor(size / 2);
    let end = start + size;

    if (start < 0) {
      end -= start;
      start = 0;
    }
    if (end > lineCount) {
      start -= end - lineCount;
      end = lineCount;
    }
    if (start < 0) {
      start = 0;
    }

    return { start, end };
  }

  /** Splits text into line-based chunks of `chunkSizeLines` lines each. */
  readChunks(text: string, chunkSizeLines?: number): string[] {
    const size = Math.max(1, chunkSizeLines ?? this.config.chunkSizeLines);
    const lines = splitIntoLines(text);
    const chunks: string[] = [];
    for (let i = 0; i < lines.length; i += size) {
      chunks.push(lines.slice(i, i + size).join(''));
    }
    return chunks;
  }

  /**
   * Iterates chunks of `text`, calling `validateFn(chunk, offset)` for each
   * chunk where `offset` is the chunk's character offset in `text`.
   */
  validateInChunks(
    text: string,
    validateFn: (chunk: string, offset: number) => void,
  ): void {
    let offset = 0;
    for (const chunk of this.readChunks(text)) {
      validateFn(chunk, offset);
      offset += chunk.length;
    }
  }

  /** True for "large" and "extremely-large" documents. */
  shouldLazyValidate(mode: LargeFileMode): boolean {
    return mode !== LargeFileMode.Normal;
  }

  /** True only for "extremely-large" documents. */
  shouldVirtualize(mode: LargeFileMode): boolean {
    return mode === LargeFileMode.ExtremelyLarge;
  }
}
