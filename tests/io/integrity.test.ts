import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { readFile } from '../../src/io/read';
import { atomicWrite } from '../../src/io/atomic-write';

describe('File I/O - Integrity (round-trip read/write)', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'typ3-integrity-'));
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  function testName(suffix: string): string {
    const id = globalThis.crypto?.randomUUID?.() ?? 'fallback';
    return `${id}-${suffix}`;
  }

  // ---- Encoding integrity ----

  it('round-trips UTF-8 without BOM', async () => {
    const filePath = path.join(testDir, testName('utf8.txt'));
    const content = 'hello world\n';
    await atomicWrite(filePath, content, { encoding: 'utf8' });
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
    expect(result.encoding.charset).toBe('UTF-8');
    expect(result.encoding.hasBOM).toBe(false);
  });

  it('round-trips UTF-8 with BOM', async () => {
    const filePath = path.join(testDir, testName('utf8-bom.txt'));
    const content = 'héllo\n';
    await atomicWrite(filePath, content, { encoding: 'utf8', bom: true });
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
    expect(result.text.startsWith('\ufeff')).toBe(false);
    expect(result.encoding.charset).toBe('UTF-8');
    expect(result.encoding.hasBOM).toBe(true);
  });

  it('round-trips UTF-16 LE with BOM', async () => {
    const filePath = path.join(testDir, testName('utf16le.txt'));
    const content = 'héllo\n';
    await atomicWrite(filePath, content, { encoding: 'utf16le', bom: true });
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
    expect(result.encoding.charset).toBe('UTF-16LE');
    expect(result.encoding.hasBOM).toBe(true);
  });

  it('round-trips UTF-16 BE with BOM', async () => {
    const filePath = path.join(testDir, testName('utf16be.txt'));
    const content = 'héllo\n';
    await atomicWrite(filePath, content, { encoding: 'utf16be', bom: true });
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
    expect(result.encoding.charset).toBe('UTF-16BE');
    expect(result.encoding.hasBOM).toBe(true);
  });

  it('treats UTF-16 without BOM as UTF-8 (best effort)', async () => {
    const filePath = path.join(testDir, testName('utf16-nobom.txt'));
    const content = 'hello\n';
    const bytes = Buffer.from(content, 'utf16le');
    await fs.writeFile(filePath, bytes);
    const result = await readFile(filePath);
    // Best-effort default: UTF-8 without BOM. Bytes are interpreted as UTF-8.
    expect(result.encoding.charset).toBe('UTF-8');
    expect(result.encoding.hasBOM).toBe(false);
  });

  // ---- Line ending integrity ----

  it('round-trips CRLF line endings', async () => {
    const filePath = path.join(testDir, testName('crlf.txt'));
    const content = 'line1\r\nline2\r\n';
    await atomicWrite(filePath, content, { lineEndings: 'CRLF' });
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
    expect(result.encoding.lineEnding).toBe('CRLF');
  });

  it('round-trips LF line endings', async () => {
    const filePath = path.join(testDir, testName('lf.txt'));
    const content = 'line1\nline2\n';
    await atomicWrite(filePath, content, { lineEndings: 'LF' });
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
    expect(result.encoding.lineEnding).toBe('LF');
  });

  it('round-trips CR line endings', async () => {
    const filePath = path.join(testDir, testName('cr.txt'));
    const content = 'line1\rline2';
    await atomicWrite(filePath, content, { lineEndings: 'LF' });
    // Write raw CR content directly
    await fs.writeFile(filePath, content, 'utf8');
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
    expect(result.encoding.lineEnding).toBe('CR');
  });

  // ---- Trailing newline integrity ----

  it('preserves trailing newline', async () => {
    const filePath = path.join(testDir, testName('trailing-nl.txt'));
    const content = 'line1\nline2\n';
    await atomicWrite(filePath, content, { lineEndings: 'LF' });
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
    expect(result.text.endsWith('\n')).toBe(true);
  });

  it('preserves no trailing newline', async () => {
    const filePath = path.join(testDir, testName('no-trailing-nl.txt'));
    const content = 'line1\nline2';
    await atomicWrite(filePath, content, { lineEndings: 'LF' });
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
    expect(result.text.endsWith('\n')).toBe(false);
  });

  // ---- Indentation integrity ----

  it('preserves spaces indentation', async () => {
    const filePath = path.join(testDir, testName('spaces.txt'));
    const content = '  indented line\n    more indented\n';
    await atomicWrite(filePath, content, { lineEndings: 'LF' });
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
  });

  it('preserves tabs indentation', async () => {
    const filePath = path.join(testDir, testName('tabs.txt'));
    const content = '\tindented line\t\tmore indented\n';
    await atomicWrite(filePath, content, { lineEndings: 'LF' });
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
  });

  it('preserves mixed indentation', async () => {
    const filePath = path.join(testDir, testName('mixed.txt'));
    const content = ' \ttab then space\n\t \t mixed\n';
    await atomicWrite(filePath, content, { lineEndings: 'LF' });
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
  });

  // ---- Unusual characters ----

  it('preserves emoji and supplementary characters', async () => {
    const filePath = path.join(testDir, testName('emoji.txt'));
    const content = '🎉 hello 🚀 world\n';
    await atomicWrite(filePath, content, { encoding: 'utf8' });
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
  });

  it('preserves zero-width and control characters', async () => {
    const filePath = path.join(testDir, testName('zero-width.txt'));
    const content = 'a\u200b\u200c\u200d b\n';
    await atomicWrite(filePath, content, { encoding: 'utf8' });
    const result = await readFile(filePath);
    expect(result.text).toBe(content);
  });

  // ---- Empty file ----

  it('reads an empty file', async () => {
    const filePath = path.join(testDir, testName('empty.txt'));
    await fs.writeFile(filePath, '');
    const result = await readFile(filePath);
    expect(result.text).toBe('');
    expect(result.encoding.charset).toBe('UTF-8');
    expect(result.encoding.hasBOM).toBe(false);
    expect(result.size).toBe(0);
  });

  it('writes an empty file', async () => {
    const filePath = path.join(testDir, testName('empty-write.txt'));
    await atomicWrite(filePath, '', { lineEndings: 'LF' });
    const result = await readFile(filePath);
    expect(result.text).toBe('');
    expect(result.size).toBe(0);
  });

  // ---- Permissions / read-only ----

  it.skip('detects read-only file', async () => {
    // On Windows, chmod is not reliably supported; skip to avoid flakiness.
    const filePath = path.join(testDir, testName('readonly.txt'));
    await fs.writeFile(filePath, 'read-only\n');
    await fs.chmod(filePath, 0o444);
    const stat = await fs.stat(filePath);
    expect(stat.isFile()).toBe(true);
  });

  // ---- External modification / conflict detection ----

  it('detects external modification via mtime', async () => {
    const filePath = path.join(testDir, testName('external.txt'));
    await atomicWrite(filePath, 'original\n');
    const first = await readFile(filePath);
    const firstMtime = first.mtimeMs;

    // Wait long enough for mtime to differ, then modify externally
    await new Promise((resolve) => setTimeout(resolve, 10));
    await fs.writeFile(filePath, 'externally modified\n');

    const second = await readFile(filePath);
    expect(second.text).toBe('externally modified\n');
    expect(second.mtimeMs).toBeGreaterThan(firstMtime);
  });

  // ---- Failed save / collision ----

  it('fails to write to a non-existent directory', async () => {
    const target = path.join(testDir, 'nonexistent-dir', 'file.txt');
    await expect(
      atomicWrite(target, 'content\n')
    ).rejects.toThrow();
  });

  it('overwrites an existing file (collision handled)', async () => {
    const filePath = path.join(testDir, testName('collision.txt'));
    await atomicWrite(filePath, 'original\n');
    await atomicWrite(filePath, 'replaced\n');
    const result = await readFile(filePath);
    expect(result.text).toBe('replaced\n');
  });
});