/**
 * File I/O contract (Phase 2).
 *
 * Tauri command types shared between the Rust backend (`src-tauri/src/commands.rs`)
 * and the frontend I/O adapters (`src/io/`). Atomic write strategy: temp file in
 * the same directory -> fsync -> atomic rename(); never truncate in place.
 */

export interface ReadResult {
  /** File contents as text. */
  text: string;
  encoding: {
    charset: string;
    hasBOM: boolean;
    lineEnding: "LF" | "CRLF" | "CR";
  };
  size: number;
  /** UNIX ms last-modified timestamp. */
  mtimeMs: number;
}

export interface WriteOptions {
  /** Target absolute path. */
  path: string;
  /** Text content to write (mutually exclusive with `bytes`). */
  text?: string;
  /** Raw binary bytes to write (mutually exclusive with `text`). */
  bytes?: Uint8Array;
  /** Preserve existing encoding/line endings unless explicitly overridden. */
  encoding?: {
    charset?: string;
    hasBOM?: boolean;
    lineEnding?: "LF" | "CRLF" | "CR";
  };
  /** Expected on-disk version for optimistic concurrency; null to skip check. */
  expectedVersion?: number;
}

export interface WriteResult {
  version: number;
  mtimeMs: number;
}

export interface StatResult {
  exists: boolean;
  size: number;
  mtimeMs: number;
  isReadOnly: boolean;
}

export interface WatchEvent {
  type: "change" | "unlink" | "error";
  path: string;
}

/** Frontend I/O adapter contract (wraps Tauri `invoke`). */
export interface FileIO {
  read(path: string): Promise<ReadResult>;
  /** Read raw bytes from `path` (for binary formats such as PDF/DOCX). */
  readBuffer(path: string): Promise<Uint8Array>;
  write(opts: WriteOptions): Promise<WriteResult>;
  stat(path: string): Promise<StatResult>;
  watch(path: string, onEvent: (ev: WatchEvent) => void): () => void;
}

/** Stub: throws until the Tauri backend commands are implemented. */
export class StubFileIO implements FileIO {
  async read(): Promise<ReadResult> {
    throw new NotImplementedError("FileIO.read");
  }
  async readBuffer(): Promise<Uint8Array> {
    throw new NotImplementedError("FileIO.readBuffer");
  }
  async write(): Promise<WriteResult> {
    throw new NotImplementedError("FileIO.write");
  }
  async stat(): Promise<StatResult> {
    throw new NotImplementedError("FileIO.stat");
  }
  watch(): () => void {
    throw new NotImplementedError("FileIO.watch");
  }
}

export class NotImplementedError extends Error {
  constructor(feature: string) {
    super(`Not implemented: ${feature}`);
    this.name = "NotImplementedError";
  }
}
