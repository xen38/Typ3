import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFile } from './read';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';

describe('readFile', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'typ3-read-'));
  });

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('reads UTF-8 without BOM correctly', async () => {
    const file = path.join(dir, 'plain.txt');
    const content = 'hello world\nsecond line';
    await fs.writeFile(file, content, 'utf8');

    const result = await readFile(file);

    expect(result.text).toBe(content);
    expect(result.encoding.charset).toBe('UTF-8');
    expect(result.encoding.hasBOM).toBe(false);
    expect(result.size).toBe(Buffer.byteLength(content, 'utf8'));
    expect(result.encoding.lineEnding).toBe('LF');
  });

  it('strips UTF-8 BOM and sets hasBOM=true', async () => {
    const file = path.join(dir, 'bom-utf8.txt');
    const content = 'hello world';
    const bom = Buffer.from([0xef, 0xbb, 0xbf]);
    await fs.writeFile(file, Buffer.concat([bom, Buffer.from(content, 'utf8')]));

    const result = await readFile(file);

    expect(result.text).toBe(content);
    expect(result.encoding.hasBOM).toBe(true);
    expect(result.encoding.charset).toBe('UTF-8');
    expect(result.size).toBe(bom.length + Buffer.byteLength(content, 'utf8'));
  });

  it('decodes UTF-16LE with BOM and sets hasBOM=true', async () => {
    const file = path.join(dir, 'utf16le.txt');
    const content = 'héllo wörld';
    const bom = Buffer.from([0xff, 0xfe]);
    const body = Buffer.from(content, 'utf16le');
    await fs.writeFile(file, Buffer.concat([bom, body]));

    const result = await readFile(file);

    expect(result.text).toBe(content);
    expect(result.encoding.hasBOM).toBe(true);
    expect(result.encoding.charset).toBe('UTF-16LE');
  });

  it('decodes UTF-16BE with BOM and sets hasBOM=true', async () => {
    const file = path.join(dir, 'utf16be.txt');
    const content = 'héllo wörld';
    const bom = Buffer.from([0xfe, 0xff]);
    const utf16le = Buffer.from(content, 'utf16le');
    const swapped = Buffer.alloc(utf16le.length);
    for (let i = 0; i < utf16le.length; i += 2) {
      swapped[i] = utf16le[i + 1]!;
      swapped[i + 1] = utf16le[i]!;
    }
    await fs.writeFile(file, Buffer.concat([bom, swapped]));

    const result = await readFile(file);

    expect(result.text).toBe(content);
    expect(result.encoding.hasBOM).toBe(true);
    expect(result.encoding.charset).toBe('UTF-16BE');
  });

  it('detects CRLF line endings', async () => {
    const file = path.join(dir, 'crlf.txt');
    await fs.writeFile(file, 'line1\r\nline2\r\n', 'utf8');

    const result = await readFile(file);

    expect(result.encoding.lineEnding).toBe('CRLF');
  });

  it('detects CR line endings', async () => {
    const file = path.join(dir, 'cr.txt');
    await fs.writeFile(file, 'line1\rline2\r', 'utf8');

    const result = await readFile(file);

    expect(result.encoding.lineEnding).toBe('CR');
  });

  it('detects LF line endings', async () => {
    const file = path.join(dir, 'lf.txt');
    await fs.writeFile(file, 'line1\nline2\n', 'utf8');

    const result = await readFile(file);

    expect(result.encoding.lineEnding).toBe('LF');
  });

  it('throws "File not found: <path>" for missing file', async () => {
    const missing = path.join(dir, 'does-not-exist.txt');

    await expect(readFile(missing)).rejects.toThrow(`File not found: ${missing}`);
  });

  it('returns size and mtimeMs correctly', async () => {
    const file = path.join(dir, 'metadata.txt');
    const content = 'some content here';
    await fs.writeFile(file, content, 'utf8');

    const result = await readFile(file);

    expect(result.size).toBe(Buffer.byteLength(content, 'utf8'));
    expect(typeof result.mtimeMs).toBe('number');
    expect(result.mtimeMs).toBeGreaterThan(0);
  });
});
