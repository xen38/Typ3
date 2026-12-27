import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NodeFileIO } from './node-fs';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';

describe('NodeFileIO', () => {
  let dir: string;
  let io: NodeFileIO;

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'typ3-nodefs-'));
    io = new NodeFileIO();
  });

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  describe('stat', () => {
    it('returns exists=true for an existing file', async () => {
      const file = path.join(dir, 'exists.txt');
      await fs.writeFile(file, 'content', 'utf8');

      const result = await io.stat(file);

      expect(result.exists).toBe(true);
    });

    it('returns exists=false for a missing file', async () => {
      const missing = path.join(dir, 'missing.txt');

      const result = await io.stat(missing);

      expect(result.exists).toBe(false);
    });

    it('returns size and mtimeMs correctly', async () => {
      const file = path.join(dir, 'meta.txt');
      const content = 'some content here';
      await fs.writeFile(file, content, 'utf8');

      const result = await io.stat(file);

      expect(result.size).toBe(Buffer.byteLength(content, 'utf8'));
      expect(typeof result.mtimeMs).toBe('number');
      expect(result.mtimeMs).toBeGreaterThan(0);
    });
  });

  describe('read', () => {
    it('returns text content', async () => {
      const file = path.join(dir, 'read.txt');
      const content = 'file content here';
      await fs.writeFile(file, content, 'utf8');

      const result = await io.read(file);

      expect(result.text).toBe(content);
    });
  });

  describe('write', () => {
    it('creates a new file', async () => {
      const file = path.join(dir, 'new.txt');
      await io.write({ path: file, text: 'new file content' });

      const written = await fs.readFile(file, 'utf8');
      expect(written).toBe('new file content');
    });

    it('overwrites an existing file', async () => {
      const file = path.join(dir, 'overwrite.txt');
      await fs.writeFile(file, 'old content', 'utf8');
      await io.write({ path: file, text: 'new content' });

      const written = await fs.readFile(file, 'utf8');
      expect(written).toBe('new content');
    });
  });

  describe('watch', () => {
    it('emits "change" when file mtime/size changes', async () => {
      const file = path.join(dir, 'watched.txt');
      await fs.writeFile(file, 'v1', 'utf8');

      const events: any[] = [];
      const stop = io.watch(file, (ev) => events.push(ev));

      await fs.writeFile(file, 'v2 changed', 'utf8');
      await vi.waitFor(() => {
        expect(events.some((e) => e.type === 'change')).toBe(true);
      }, { timeout: 10000 });

      stop();

      const changeEvents = events.filter((e) => e.type === 'change');
      expect(changeEvents.length).toBeGreaterThan(0);
      expect(changeEvents[0].path).toBe(file);
    });

    it('emits "unlink" when file is deleted', async () => {
      const file = path.join(dir, 'to-delete.txt');
      await fs.writeFile(file, 'content', 'utf8');

      const events: any[] = [];
      const stop = io.watch(file, (ev) => events.push(ev));

      // Wait for the first poll to establish `last`
      await new Promise((r) => setTimeout(r, 2100));

      await fs.rm(file, { force: true });
      await vi.waitFor(() => {
        expect(events.some((e) => e.type === 'unlink')).toBe(true);
      }, { timeout: 10000 });

      stop();

      const unlinkEvents = events.filter((e) => e.type === 'unlink');
      expect(unlinkEvents.length).toBeGreaterThan(0);
    });

    it('cleanup function stops polling', async () => {
      const file = path.join(dir, 'cleanup.txt');
      await fs.writeFile(file, 'v1', 'utf8');

      const events: any[] = [];
      const stop = io.watch(file, (ev) => events.push(ev));

      // Wait for the first poll to establish `last`
      await new Promise((r) => setTimeout(r, 2100));

      stop();

      // Change the file after cleanup; no new events should appear
      await fs.writeFile(file, 'v2 after stop', 'utf8');
      await new Promise((r) => setTimeout(r, 2100));

      const changeEvents = events.filter((e) => e.type === 'change');
      expect(changeEvents.length).toBe(0);
    });
  });
});
