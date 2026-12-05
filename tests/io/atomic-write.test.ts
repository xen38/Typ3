import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';

// TDD: These tests exist before the atomic write implementation.
// They should FAIL until the file I/O layer is implemented in Phase 3.

describe('File I/O - Atomic Write', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'typ3-atomic-'));
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it('writes file atomically without leaving temp files', async () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { atomicWrite } = require('../src/io/atomic-write');
    const target = path.join(testDir, 'test.txt');

    await atomicWrite(target, 'hello world', { encoding: 'utf8' });

    const content = await fs.readFile(target, 'utf8');
    expect(content).toBe('hello world');

    // No temp files should remain
    const entries = await fs.readdir(testDir);
    const tempFiles = entries.filter((e) => e.includes('.typ3-tmp-'));
    expect(tempFiles).toHaveLength(0);
  });

  it('preserves encoding on write', async () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { atomicWrite } = require('../src/io/atomic-write');
    const target = path.join(testDir, 'utf16.txt');

    await atomicWrite(target, 'héllo', { encoding: 'utf16le', bom: true });

    const bytes = await fs.readFile(target);
    expect(bytes[0]).toBe(0xff); // UTF-16 LE BOM
    expect(bytes[1]).toBe(0xfe);
  });

  it('preserves line endings on write', async () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { atomicWrite } = require('../src/io/atomic-write');
    const target = path.join(testDir, 'crlf.txt');

    await atomicWrite(target, 'line1\r\nline2\r\n', { lineEndings: 'CRLF' });

    const content = await fs.readFile(target, 'utf8');
    expect(content).toBe('line1\r\nline2\r\n');
  });
});
