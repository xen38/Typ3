import { describe, it, expect, beforeEach } from 'vitest';
import { AgentApiImpl } from '../../src/agent/agent-api';
import type { FileIO, ReadResult, WriteResult, StatResult, WatchEvent } from '../../src/io/contracts';
import type { Document } from '../../src/core/document';

/** In-memory FileIO mock for testing the Agent API without touching the real filesystem. */
class MockFileIO implements FileIO {
  private files = new Map<string, { text: string; mtimeMs: number }>();
  private watchers = new Map<string, () => void>();

  setFile(path: string, text: string, mtimeMs = Date.now()): void {
    this.files.set(path, { text, mtimeMs });
  }

  removeFile(path: string): void {
    this.files.delete(path);
  }

  async read(path: string): Promise<ReadResult> {
    const file = this.files.get(path);
    if (!file) {
      const err: any = new Error('ENOENT: no such file or directory');
      err.code = 'ENOENT';
      throw err;
    }
    return {
      text: file.text,
      encoding: { charset: 'UTF-8', hasBOM: false, lineEnding: 'LF' },
      size: Buffer.byteLength(file.text, 'utf8'),
      mtimeMs: file.mtimeMs,
    };
  }

  async write(opts: { path: string; text: string; encoding?: { charset?: string; hasBOM?: boolean; lineEnding?: 'LF' | 'CRLF' | 'CR' }; expectedVersion?: number }): Promise<WriteResult> {
    this.files.set(opts.path, { text: opts.text, mtimeMs: Date.now() });
    return { version: 1, mtimeMs: Date.now() };
  }

  async stat(path: string): Promise<StatResult> {
    const file = this.files.get(path);
    if (!file) {
      return { exists: false, size: 0, mtimeMs: 0, isReadOnly: false };
    }
    return { exists: true, size: Buffer.byteLength(file.text, 'utf8'), mtimeMs: file.mtimeMs, isReadOnly: false };
  }

  watch(path: string, _onEvent: (ev: WatchEvent) => void): () => void {
    const unsubscribe = () => {};
    this.watchers.set(path, unsubscribe);
    return unsubscribe;
  }

  triggerChange(path: string): void {
    // Simulate a file change event; used to test detectConflicts indirectly via stat.
    const file = this.files.get(path);
    if (file) {
      file.mtimeMs = Date.now();
    }
  }
}

/** Create an agent API with a mock FileIO. */
function createAgent(io?: MockFileIO): AgentApiImpl {
  return new AgentApiImpl(io);
}

/** Open a document via the agent and return its id. */
async function openDoc(agent: AgentApiImpl, path: string, text: string, io: MockFileIO): Promise<string> {
  io.setFile(path, text);
  const result = await agent.execute({ type: 'openDocument', input: { path } });
  if (!result.ok) throw new Error(result.error ?? 'openDocument failed');
  const doc = agent.get(result.docId);
  if (!doc) throw new Error('document not stored');
  return doc.id;
}

describe('Agent API', () => {
  let io: MockFileIO;
  let agent: AgentApiImpl;

  beforeEach(() => {
    io = new MockFileIO();
    agent = createAgent(io);
  });

  /* ── openDocument ──────────────────────────────────────────────── */

  it('openDocument loads an existing file and stores the document', async () => {
    io.setFile('/tmp/note.md', '# Hello\n');
    const result = await agent.execute({ type: 'openDocument', input: { path: '/tmp/note.md' } });

    expect(result.ok).toBe(true);
    expect((result as unknown as { formatId: string }).formatId).toBe('markdown');
    expect((result as unknown as { text: string }).text).toBe('# Hello\n');
    expect((result as unknown as { version: number }).version).toBe(1);
    const doc = agent.get(result.docId);
    expect(doc).toBeDefined();
    expect(doc!.path).toBe('/tmp/note.md');
    expect(doc!.dirty).toBe(false);
  });

  it('openDocument returns error when file does not exist', async () => {
    const result = await agent.execute({ type: 'openDocument', input: { path: '/tmp/missing.md' } });

    expect(result.ok).toBe(false);
    expect(result.error).toContain('ENOENT');
    expect(agent.size).toBe(0);
  });

  /* ── readRange ─────────────────────────────────────────────────── */

  it('readRange returns a character range from a document', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'Hello World', io);
    const result = await agent.execute({ type: 'readRange', input: { docId, range: { start: 0, end: 5 } } });

    expect(result.ok).toBe(true);
    expect((result as unknown as { text: string }).text).toBe('Hello');
    expect((result as unknown as { version: number }).version).toBe(1);
  });

  it('readRange clamps out-of-bounds ranges', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'Hi', io);
    const result = await agent.execute({ type: 'readRange', input: { docId, range: { start: -10, end: 100 } } });

    expect(result.ok).toBe(true);
    expect((result as unknown as { text: string }).text).toBe('Hi');
  });

  it('readRange returns error for unknown document', async () => {
    const result = await agent.execute({ type: 'readRange', input: { docId: 'nope', range: { start: 0, end: 5 } } });

    expect(result.ok).toBe(false);
    expect(result.error).toContain('not found');
  });

  /* ── insert ────────────────────────────────────────────────────── */

  it('insert inserts text at an offset and bumps version', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'foo', io);
    const result = await agent.execute({ type: 'insert', input: { docId, offset: 0, text: 'bar' } });

    expect(result.ok).toBe(true);
    expect((result as unknown as { version: number }).version).toBe(2);
    const doc = agent.get(docId);
    expect(doc!.text).toBe('barfoo');
    expect(doc!.dirty).toBe(true);
  });

  it('insert enforces expectedVersion precondition', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'foo', io);
    // Version is 1; pretending it's still version 1 should succeed.
    const ok = await agent.execute({ type: 'insert', input: { docId, offset: 0, text: 'x', expectedVersion: 1 } });
    expect(ok.ok).toBe(true);

    // Pretending it's version 99 should fail.
    const bad = await agent.execute({ type: 'insert', input: { docId, offset: 0, text: 'y', expectedVersion: 99 } });
    expect(bad.ok).toBe(false);
    expect(bad.error).toContain('expected version');
  });

  it('insert returns error for unknown document', async () => {
    const result = await agent.execute({ type: 'insert', input: { docId: 'nope', offset: 0, text: 'x' } });

    expect(result.ok).toBe(false);
    expect(result.error).toContain('not found');
  });

  /* ── replaceRange ──────────────────────────────────────────────── */

  it('replaceRange replaces a range and bumps version', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'Hello World', io);
    const result = await agent.execute({ type: 'replaceRange', input: { docId, range: { start: 6, end: 11 }, text: 'There' } });

    expect(result.ok).toBe(true);
    expect((result as unknown as { version: number }).version).toBe(2);
    const doc = agent.get(docId);
    expect(doc!.text).toBe('Hello There');
  });

  it('replaceRange enforces expectedVersion precondition', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'abc', io);
    const ok = await agent.execute({ type: 'replaceRange', input: { docId, range: { start: 0, end: 1 }, text: 'x', expectedVersion: 1 } });
    expect(ok.ok).toBe(true);

    const bad = await agent.execute({ type: 'replaceRange', input: { docId, range: { start: 0, end: 1 }, text: 'y', expectedVersion: 5 } });
    expect(bad.ok).toBe(false);
  });

  /* ── append ────────────────────────────────────────────────────── */

  it('append appends text at end and bumps version', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'foo', io);
    const result = await agent.execute({ type: 'append', input: { docId, text: 'bar' } });

    expect(result.ok).toBe(true);
    expect((result as unknown as { version: number }).version).toBe(2);
    const doc = agent.get(docId);
    expect(doc!.text).toBe('foobar');
  });

  it('append enforces expectedVersion precondition', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'foo', io);
    const bad = await agent.execute({ type: 'append', input: { docId, text: 'x', expectedVersion: 99 } });
    expect(bad.ok).toBe(false);
  });

  /* ── applyPatch ────────────────────────────────────────────────── */

  it('applyPatch applies a unified diff patch', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'line1\nline2\nline3\n', io);
    const patch = '--- a/file\n+++ b/file\n@@ -1,3 +1,3 @@\n line1\n-line2\n+line2-edited\n line3\n';
    const result = await agent.execute({ type: 'applyPatch', input: { docId, patch } });

    expect(result.ok).toBe(true);
    const doc = agent.get(docId);
    expect(doc!.text).toBe('line1\nline2-edited\nline3\n');
  });

  it('applyPatch throws on context mismatch', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'line1\nline2\nline3\n', io);
    const patch = '--- a/file\n+++ b/file\n@@ -1,3 +1,3 @@\n line1\n-lineWRONG\n+line2-edited\n line3\n';
    const result = await agent.execute({ type: 'applyPatch', input: { docId, patch } });

    expect(result.ok).toBe(false);
    expect(result.error).toContain('mismatch');
  });

  /* ── editJsonlRecord ───────────────────────────────────────────── */

  it('editJsonlRecord finds a record by key and modifies it', async () => {
    const text = '{"id":"1","name":"Alice"}\n{"id":"2","name":"Bob"}\n';
    const docId = await openDoc(agent, '/tmp/data.jsonl', text, io);
    const result = await agent.execute({
      type: 'editJsonlRecord',
      input: { docId, key: 'Alice', record: { id: '1', name: 'Alicia' } },
    });

    expect(result.ok).toBe(true);
    const doc = agent.get(docId);
    expect(doc!.text).toContain('"name":"Alicia"');
    expect(doc!.text).toContain('"name":"Bob"');
  });

  it('editJsonlRecord returns error when key not found', async () => {
    const docId = await openDoc(agent, '/tmp/data.jsonl', '{"id":"1"}\n', io);
    const result = await agent.execute({
      type: 'editJsonlRecord',
      input: { docId, key: 'Nope', record: { id: '2' } },
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain('no record found');
  });

  /* ── validateDocument ──────────────────────────────────────────── */

  it('validateDocument returns diagnostics for invalid JSON', async () => {
    const docId = await openDoc(agent, '/tmp/data.json', '{ invalid json', io);
    const result = await agent.execute({ type: 'validateDocument', input: { docId } });

    expect(result.ok).toBe(true);
    const diags = (result as unknown as { diagnostics: unknown[] }).diagnostics;
    expect(Array.isArray(diags)).toBe(true);
    expect(diags.length).toBeGreaterThan(0);
  });

  it('validateDocument returns no diagnostics for valid JSON', async () => {
    const docId = await openDoc(agent, '/tmp/data.json', '{"key":"value"}', io);
    const result = await agent.execute({ type: 'validateDocument', input: { docId } });

    expect(result.ok).toBe(true);
    const diags = (result as unknown as { diagnostics: unknown[] }).diagnostics;
    expect(diags.length).toBe(0);
  });

  it('validateDocument returns error for unknown document', async () => {
    const result = await agent.execute({ type: 'validateDocument', input: { docId: 'nope' } });

    expect(result.ok).toBe(false);
    expect(result.error).toContain('not found');
  });

  /* ── saveDocument ──────────────────────────────────────────────── */

  it('saveDocument writes to disk and clears dirty flag', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'hello', io);
    await agent.execute({ type: 'insert', input: { docId, offset: 0, text: 'x' } });

    const result = await agent.execute({ type: 'saveDocument', input: { docId } });

    expect(result.ok).toBe(true);
    const doc = agent.get(docId);
    expect(doc!.dirty).toBe(false);
    expect(doc!.lastSavedAt).not.toBeNull();
    // Verify the file was actually written.
    const stat = await io.stat('/tmp/note.md');
    expect(stat.exists).toBe(true);
  });

  it('saveDocument enforces expectedVersion precondition', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'hello', io);
    const ok = await agent.execute({ type: 'saveDocument', input: { docId, expectedVersion: 1 } });
    expect(ok.ok).toBe(true);

    const bad = await agent.execute({ type: 'saveDocument', input: { docId, expectedVersion: 99 } });
    expect(bad.ok).toBe(false);
  });

  it('saveDocument returns error when document has no path', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'hello', io);
    await agent.execute({ type: 'insert', input: { docId, offset: 0, text: 'x' } });
    const doc = agent.get(docId);
    // Scratch document: clear the path in the stored document.
    const updated: Document = { ...doc!, path: null };
    (agent as unknown as { docs: Map<string, Document> }).docs.set(docId, updated);

    const result = await agent.execute({ type: 'saveDocument', input: { docId } });
    expect(result.ok).toBe(false);
    expect(result.error).toContain('no target path');
  });

  /* ── detectConflicts ───────────────────────────────────────────── */

  it('detectConflicts reports no conflict when in sync', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'hello', io);
    await agent.execute({ type: 'saveDocument', input: { docId } });

    const result = await agent.execute({ type: 'detectConflicts', input: { docId } });

    expect(result.ok).toBe(true);
    expect((result as unknown as { conflict: boolean }).conflict).toBe(false);
  });

  it('detectConflicts reports conflict when on-disk mtime is newer', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'hello', io);
    await agent.execute({ type: 'saveDocument', input: { docId } });
    // Simulate an external modification: bump the on-disk mtime into the future.
    const file = io['files'].get('/tmp/note.md')!;
    file.mtimeMs = Date.now() + 5000;

    const result = await agent.execute({ type: 'detectConflicts', input: { docId } });

    expect(result.ok).toBe(true);
    expect((result as unknown as { conflict: boolean }).conflict).toBe(true);
  });

  it('detectConflicts reports no conflict for scratch document (no path)', async () => {
    const docId = await openDoc(agent, '/tmp/note.md', 'hello', io);
    const doc = agent.get(docId);
    (doc as Document).path = null;

    const result = await agent.execute({ type: 'detectConflicts', input: { docId } });

    expect(result.ok).toBe(true);
    expect((result as unknown as { conflict: boolean }).conflict).toBe(false);
  });

  it('detectConflicts returns error for unknown document', async () => {
    const result = await agent.execute({ type: 'detectConflicts', input: { docId: 'nope' } });

    expect(result.ok).toBe(false);
    expect(result.error).toContain('not found');
  });
});
