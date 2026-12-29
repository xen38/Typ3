/**
 * Node.js filesystem adapter implementing the FileIO contract (Phase 6).
 *
 * Wraps the transitional Node fs implementations in src/io/read.ts and
 * src/io/atomic-write.ts behind the FileIO interface so the Agent API and
 * UI can read/write files without importing Node fs directly. In production
 * (Tauri) this is replaced by Tauri invoke wrappers.
 *
 * Watch is a best-effort polling implementation using fs.stat; it emits
 * "change" when mtime/size changes and "unlink" when the file disappears.
 */

import { promises as fs } from 'fs';
import path from 'path';
import type { FileIO, ReadResult, WriteOptions, WriteResult, StatResult, WatchEvent } from './contracts';
import type { Stats } from 'fs';
import { readFile } from './read';
import { atomicWrite } from './atomic-write';

/** Poll interval in ms for file watching. */
const WATCH_INTERVAL_MS = 2000;

function statToResult(stat: Stats, exists: boolean): StatResult {
  return {
    exists,
    size: stat.size,
    mtimeMs: stat.mtimeMs,
    isReadOnly: false, // Node fs does not expose permissions portably; default writable.
  };
}

/** Node fs implementation of FileIO. */
export class NodeFileIO implements FileIO {
  async read(path: string): Promise<ReadResult> {
    return readFile(path);
  }

  async readBuffer(path: string): Promise<Uint8Array> {
    return fs.readFile(path);
  }

  async write(opts: WriteOptions): Promise<WriteResult> {
    const encoding = opts.encoding;
    if (opts.bytes) {
      const dir = path.dirname(opts.path);
      const base = path.basename(opts.path);
      const tempPath = path.join(dir, `.typ3-tmp-${Date.now().toString(36)}-${base}`);
      await fs.writeFile(tempPath, opts.bytes);
      const handle = await fs.open(tempPath, 'r');
      try {
        await handle.sync().catch(() => {});
      } finally {
        await handle.close();
      }
      await fs.rename(tempPath, opts.path);
    } else {
      await atomicWrite(opts.path, opts.text ?? '', {
        encoding:
          encoding?.charset === 'UTF-16LE' || encoding?.charset === 'UTF-16BE'
            ? (encoding.charset === 'UTF-16LE' ? 'utf16le' : 'utf16be')
            : undefined,
        bom: encoding?.hasBOM,
        lineEndings: encoding?.lineEnding === 'CRLF' ? 'CRLF' : 'LF',
      });
    }
    const stat = await fs.stat(opts.path);
    return { version: 1, mtimeMs: stat.mtimeMs };
  }

  async stat(path: string): Promise<StatResult> {
    try {
      const stat = await fs.stat(path);
      return statToResult(stat, true);
    } catch (err) {
      const errno = err as { code?: string };
      if (errno.code === 'ENOENT') {
        return { exists: false, size: 0, mtimeMs: 0, isReadOnly: false };
      }
      throw err;
    }
  }

  watch(path: string, onEvent: (ev: WatchEvent) => void): () => void {
    let last: Stats | null = null;
    let active = true;

    const tick = async () => {
      if (!active) {
        return;
      }
      try {
        const stat = await fs.stat(path);
        if (last !== null && (stat.mtimeMs !== last.mtimeMs || stat.size !== last.size)) {
          onEvent({ type: 'change', path });
        }
        last = stat;
      } catch (err) {
        const errno = err as { code?: string };
        if (errno.code === 'ENOENT') {
          if (last !== null) {
            onEvent({ type: 'unlink', path });
          }
          last = null;
        }
      }
      if (active) {
        globalThis.setTimeout(tick, WATCH_INTERVAL_MS);
      }
    };

    void tick();

    return () => {
      active = false;
    };
  }
}

/** Shared default FileIO instance (Node fs). */
export const defaultFileIO: FileIO = new NodeFileIO();
