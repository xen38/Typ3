/**
 * File read implementation (Phase 3).
 *
 * Reads a file from disk, detects encoding (BOM-aware) and line endings,
 * and returns a ReadResult without normalizing the content. The BOM is
 * stripped from the returned text; line endings and encoding are preserved.
 *
 * Transitional Node fs implementation; replaced by Tauri invoke wrappers
 * once the Rust backend commands exist.
 */

import { promises as fs } from 'fs';
import type { ReadResult } from './contracts';

type Charset = 'UTF-8' | 'UTF-16LE' | 'UTF-16BE';

interface EncodingDetection {
  charset: Charset;
  hasBOM: boolean;
  body: Buffer;
}

/**
 * Inspect the leading bytes of `data` for a BOM and return the detected
 * encoding plus the remaining buffer with the BOM stripped.
 */
function detectEncoding(data: Buffer): EncodingDetection {
  // UTF-8 BOM: EF BB BF
  if (data.length >= 3 && data[0] === 0xef && data[1] === 0xbb && data[2] === 0xbf) {
    return { charset: 'UTF-8', hasBOM: true, body: data.subarray(3) };
  }
  // UTF-16 LE BOM: FF FE
  if (data.length >= 2 && data[0] === 0xff && data[1] === 0xfe) {
    return { charset: 'UTF-16LE', hasBOM: true, body: data.subarray(2) };
  }
  // UTF-16 BE BOM: FE FF
  if (data.length >= 2 && data[0] === 0xfe && data[1] === 0xff) {
    return { charset: 'UTF-16BE', hasBOM: true, body: data.subarray(2) };
  }
  // Default: UTF-8 without BOM (best effort for UTF-16 without BOM).
  return { charset: 'UTF-8', hasBOM: false, body: data };
}

/**
 * Detect the line ending style used in `text`.
 * CRLF takes precedence over lone CR; anything else is LF.
 */
function detectLineEnding(text: string): ReadResult['encoding']['lineEnding'] {
  if (/\r\n/.test(text)) {
    return 'CRLF';
  }
  if (/\r/.test(text)) {
    return 'CR';
  }
  return 'LF';
}

/**
 * Decode `body` according to `charset`.
 */
function decodeBody(body: Buffer, charset: Charset): string {
  if (charset === 'UTF-16LE') {
    return body.toString('utf16le');
  }
  if (charset === 'UTF-16BE') {
    // This Node.js build does not support 'utf16be' decoding directly.
    // Swap bytes then decode as UTF-16 LE.
    const swapped = Buffer.alloc(body.length);
    for (let i = 0; i < body.length; i += 2) {
      swapped[i] = body[i + 1]!;
      swapped[i + 1] = body[i]!;
    }
    return swapped.toString('utf16le');
  }
  return body.toString('utf8');
}

/**
 * Read `path` and return its text, detected encoding, byte size, and mtime.
 * Throws with a meaningful message if the file does not exist.
 */
export async function readFile(path: string): Promise<ReadResult> {
  let data: Buffer;
  let mtimeMs: number;
  try {
    data = await fs.readFile(path);
    const stat = await fs.stat(path);
    mtimeMs = stat.mtimeMs;
  } catch (err) {
    const errno = err as { code?: string };
    if (errno.code === 'ENOENT') {
      throw new Error(`File not found: ${path}`);
    }
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to read file "${path}": ${message}`);
  }

  const { charset, hasBOM, body } = detectEncoding(data);
  const text = decodeBody(body, charset);

  return {
    text,
    encoding: {
      charset,
      hasBOM,
      lineEnding: detectLineEnding(text),
    },
    size: data.length,
    mtimeMs,
  };
}
