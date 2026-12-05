import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { readFile } from '../../src/io/read';

// TDD: These tests exercise the file read implementation (encoding/BOM and
// line-ending detection) before it is wired into the document layer.

describe('File I/O - Read', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'typ3-read-'));
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  function testName(suffix: string): string {
    const id = globalThis.crypto?.randomUUID?.() ?? 'fallback';
    return `${id}-${suffix}`;
  }

  it('reads a UTF-8 file without BOM', async () => {
    const filePath = path.join(testDir, testName('utf8.txt'));
    const content = 'hello world\n';
    await fs.writeFile(filePath, content, 'utf8');

    const result = await readFile(filePath);

    expect(result.text).toBe(content);
    expect(result.encoding).toEqual({
      charset: 'UTF-8',
      hasBOM: false,
      lineEnding: 'LF',
    });
    expect(result.size).toBe(Buffer.byteLength(content, 'utf8'));
    expect(typeof result.mtimeMs).toBe('number');
  });

  it('reads a UTF-8 file with BOM, strips the BOM, and reports hasBOM', async () => {
    const filePath = path.join(testDir, testName('utf8-bom.txt'));
    const content = 'héllo\n';
    const bytes = Buffer.concat([
      Buffer.from([0xef, 0xbb, 0xbf]),
      Buffer.from(content, 'utf8'),
    ]);
    await fs.writeFile(filePath, bytes);

    const result = await readFile(filePath);

    expect(result.text).toBe(content);
    expect(result.text.startsWith('\ufeff')).toBe(false);
    expect(result.encoding).toEqual({
      charset: 'UTF-8',
      hasBOM: true,
      lineEnding: 'LF',
    });
  });

  it('reads a UTF-16 LE file with BOM', async () => {
    const filePath = path.join(testDir, testName('utf16le.txt'));
    const content = 'héllo\n';
    const bytes = Buffer.concat([
      Buffer.from([0xff, 0xfe]),
      Buffer.from(content, 'utf16le'),
    ]);
    await fs.writeFile(filePath, bytes);

    const result = await readFile(filePath);

    expect(result.text).toBe(content);
    expect(result.encoding).toEqual({
      charset: 'UTF-16LE',
      hasBOM: true,
      lineEnding: 'LF',
    });
  });

  it('detects CRLF line endings', async () => {
    const filePath = path.join(testDir, testName('crlf.txt'));
    const content = 'line1\r\nline2\r\n';
    await fs.writeFile(filePath, content, 'utf8');

    const result = await readFile(filePath);

    expect(result.text).toBe(content);
    expect(result.encoding.lineEnding).toBe('CRLF');
  });

  it('detects LF line endings', async () => {
    const filePath = path.join(testDir, testName('lf.txt'));
    const content = 'line1\nline2\n';
    await fs.writeFile(filePath, content, 'utf8');

    const result = await readFile(filePath);

    expect(result.text).toBe(content);
    expect(result.encoding.lineEnding).toBe('LF');
  });

  it('detects CR line endings', async () => {
    const filePath = path.join(testDir, testName('cr.txt'));
    const content = 'line1\rline2';
    await fs.writeFile(filePath, content, 'utf8');

    const result = await readFile(filePath);

    expect(result.text).toBe(content);
    expect(result.encoding.lineEnding).toBe('CR');
  });

  it('throws on missing file', async () => {
    const missing = path.join(testDir, 'does-not-exist.txt');
    await expect(readFile(missing)).rejects.toThrow(/File not found/);
  });
});
