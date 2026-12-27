import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { atomicWrite } from './atomic-write';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';

describe('atomicWrite', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'typ3-atomic-'));
  });

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('writes content to target file', async () => {
    const target = path.join(dir, 'output.txt');
    const content = 'hello atomic world';

    await atomicWrite(target, content);

    const written = await fs.readFile(target, 'utf8');
    expect(written).toBe(content);
  });

  it('creates temp file with .typ3-tmp- prefix then renames, leaving no temp file behind', async () => {
    const target = path.join(dir, 'output.txt');
    const content = 'temp file test';

    const writeFileSpy = vi.spyOn(fs, 'writeFile');
    const renameSpy = vi.spyOn(fs, 'rename');

    await atomicWrite(target, content);

    // writeFile was called with a temp path in the same directory
    const writeCallPath = writeFileSpy.mock.calls[0]![0] as string;
    expect(writeCallPath).toContain(path.dirname(target));
    expect(path.basename(writeCallPath)).toMatch(/^\.typ3-tmp-/);

    // rename was called from temp path to target
    expect(renameSpy).toHaveBeenCalledWith(writeCallPath, target);

    // No temp file left behind
    const entries = await fs.readdir(dir);
    expect(entries).not.toContain(expect.stringMatching(/^\.typ3-tmp-/));
  });

  it('leaves no temp file behind after success', async () => {
    const target = path.join(dir, 'output.txt');
    await atomicWrite(target, 'content');

    const entries = await fs.readdir(dir);
    expect(entries).toEqual(['output.txt']);
    expect(entries).not.toEqual(expect.arrayContaining([expect.stringMatching(/^\.typ3-tmp-/)])
    );
  });

  it('converts line endings to CRLF', async () => {
    const target = path.join(dir, 'crlf.txt');
    await atomicWrite(target, 'line1\nline2\n', { lineEndings: 'CRLF' });

    const raw = await fs.readFile(target);
    expect(raw.toString('utf8')).toBe('line1\r\nline2\r\n');
  });

  it('normalizes line endings to LF', async () => {
    const target = path.join(dir, 'lf.txt');
    await atomicWrite(target, 'line1\r\nline2\r\n', { lineEndings: 'LF' });

    const raw = await fs.readFile(target, 'utf8');
    expect(raw).toBe('line1\nline2\n');
  });

  it('adds UTF-8 BOM when opts.bom is true', async () => {
    const target = path.join(dir, 'bom.txt');
    await atomicWrite(target, 'hello', { bom: true });

    const raw = await fs.readFile(target);
    expect(raw[0]).toBe(0xef);
    expect(raw[1]).toBe(0xbb);
    expect(raw[2]).toBe(0xbf);
    expect(raw.toString('utf8', 3)).toBe('hello');
  });

  it('encodes content as UTF-16LE', async () => {
    const target = path.join(dir, 'utf16le.txt');
    const content = 'héllo';

    await atomicWrite(target, content, { encoding: 'utf16le' });

    const raw = await fs.readFile(target);
    const decoded = raw.toString('utf16le');
    expect(decoded).toBe(content);
  });

  it('performs atomic write: temp file, fsync, rename', async () => {
    const target = path.join(dir, 'atomic.txt');
    const content = 'atomicity test';

    const writeFileSpy = vi.spyOn(fs, 'writeFile');
    const openSpy = vi.spyOn(fs, 'open');
    const renameSpy = vi.spyOn(fs, 'rename');

    await atomicWrite(target, content);

    // writeFile called first
    expect(writeFileSpy).toHaveBeenCalledTimes(1);
    // open called for fsync
    expect(openSpy).toHaveBeenCalledTimes(1);
    // rename called last with temp -> target
    expect(renameSpy).toHaveBeenCalledTimes(1);
    const [from, to] = renameSpy.mock.calls[0] as [string, string];
    expect(to).toBe(target);
    expect(path.basename(from)).toMatch(/^\.typ3-tmp-/);
  });
});
