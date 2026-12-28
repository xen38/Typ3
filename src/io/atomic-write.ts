/**
 * Atomic file write (Phase 3).
 *
 * Strategy: write to a temp file in the same directory, fsync, then atomic
 * rename() over the target. Never truncate in place. Temp file name contains
 * '.typ3-tmp-' so any leftover temp files are identifiable and cleaned up.
 *
 * Transitional Node fs implementation; replaced by Tauri invoke wrappers once
 * the Rust backend commands exist.
 */

import { promises as fs } from 'fs';
import path from 'path';

export interface AtomicWriteOptions {
  encoding?: 'utf8' | 'utf16le' | 'utf16be';
  bom?: boolean;
  lineEndings?: 'LF' | 'CRLF';
}

const TEMP_PREFIX = '.typ3-tmp-';

function tempNameInDir(dir: string, base: string): string {
  const suffix = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  return path.join(dir, `${TEMP_PREFIX}${suffix}-${base}`);
}

function encodeContent(
  content: string | Buffer,
  opts: AtomicWriteOptions
): Buffer {
  // If already a Buffer, use it directly (binary regen output).
  if (Buffer.isBuffer(content)) {
    return content;
  }

  if (opts.encoding === 'utf16le' || opts.encoding === 'utf16be') {
    const le = opts.encoding === 'utf16le';
    const parts: Buffer[] = [];
    if (opts.bom) {
      parts.push(le ? Buffer.from([0xff, 0xfe]) : Buffer.from([0xfe, 0xff]));
    }
    // Node's Buffer only supports 'utf16le'; for BE we encode LE then swap bytes.
    const utf16 = Buffer.from(content, 'utf16le');
    const swapped = le ? utf16 : swap16(utf16);
    parts.push(swapped);
    return Buffer.concat(parts);
  }

  // Default: UTF-8
  let text = content;
  if (opts.bom) {
    text = '\ufeff' + text;
  }
  if (opts.lineEndings === 'CRLF') {
    text = text.replace(/\r\n/g, '\n').replace(/\n/g, '\r\n');
  } else if (opts.lineEndings === 'LF') {
    text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  }
  return Buffer.from(text, 'utf8');
}

function swap16(buf: Buffer): Buffer {
  const out = Buffer.alloc(buf.length);
  for (let i = 0; i < buf.length; i += 2) {
    out[i] = buf[i + 1]!;
    out[i + 1] = buf[i]!;
  }
  return out;
}

/**
 * Write `content` to `target` atomically.
 * Throws if the write fails; no temp file is left behind on success.
 */
export async function atomicWrite(
  target: string,
  content: string | Buffer,
  opts: AtomicWriteOptions = {}
): Promise<void> {
  const dir = path.dirname(target);
  const base = path.basename(target);
  const tempPath = tempNameInDir(dir, base);

  const bytes = encodeContent(content, opts);

  await fs.writeFile(tempPath, bytes);

  // fsync the temp file before renaming so data hits disk.
  // Best-effort: some environments restrict fsync on read handles.
  const handle = await fs.open(tempPath, 'r');
  try {
    await handle.sync().catch(() => {});
  } finally {
    await handle.close();
  }

  // Atomic replace of the target.
  await fs.rename(tempPath, target);
}
