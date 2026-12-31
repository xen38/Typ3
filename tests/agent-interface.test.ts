import { describe, expect, it } from 'vitest';
import { AgentInterface } from '@/agent/agent-interface';
import type { AgentAPI, AgentOperation, DocId, OpResult, OpenDocumentResult } from '@/agent/schema';
import type { Document } from '@/core/document';
import type { FileIO, ReadResult, StatResult, WriteResult } from '@/io/contracts';
import { DEFAULT_SHORTCUTS } from '@/keyboard/default-shortcuts';
import { keyboardManager } from '@/keyboard/manager';

function makeDoc(docId: DocId, text: string, path: string | null = null): Document {
  return {
    id: docId,
    path,
    text,
    formatId: 'plain-text',
    encoding: { charset: 'UTF-8', hasBOM: false, lineEnding: 'LF' },
    version: 1,
    dirty: false,
    selection: { anchor: 0, head: 0 },
    lastSavedAt: null,
  };
}

class MockAgentAPI implements AgentAPI {
  private docs = new Map<DocId, Document>();
  public executedOps: AgentOperation[] = [];
  public shouldFail = false;
  public failMessage = 'mock failure';
  private nextDocId = 1;

  execute(op: AgentOperation): Promise<OpResult> {
    this.executedOps.push(op);
    if (this.shouldFail) {
      return Promise.resolve({ ok: false, docId: 'unknown', version: 0, error: this.failMessage });
    }
    if (op.type === 'openDocument') {
      const docId = `doc-${this.nextDocId++}`;
      const doc = makeDoc(docId, 'hello world', op.input.path);
      this.docs.set(doc.id, doc);
      return Promise.resolve({
        ok: true,
        docId: doc.id,
        version: doc.version,
        formatId: doc.formatId,
        encoding: doc.encoding,
        text: doc.text,
      } as OpenDocumentResult);
    }
    if (op.type === 'saveDocument') {
      const doc = this.docs.get(op.input.docId)!;
      return Promise.resolve({ ok: true, docId: doc.id, version: doc.version });
    }
    if (op.type === 'insert' || op.type === 'replaceRange') {
      const doc = this.docs.get(op.input.docId)!;
      let nextText = doc.text;
      if (op.type === 'insert') {
        const { offset, text } = op.input;
        nextText = doc.text.slice(0, offset) + text + doc.text.slice(offset);
      } else {
        const { start, end } = op.input.range;
        nextText = doc.text.slice(0, start) + op.input.text + doc.text.slice(end);
      }
      const next = { ...doc, text: nextText, version: doc.version + 1, dirty: true };
      this.docs.set(doc.id, next);
      return Promise.resolve({ ok: true, docId: doc.id, version: next.version });
    }
    return Promise.resolve({ ok: true, docId: 'unknown', version: 0 });
  }

  get(docId: DocId): Document | undefined {
    return this.docs.get(docId);
  }

  get size(): number {
    return this.docs.size;
  }
}

class MockFileIO implements FileIO {
  public writes: Array<{ path: string; text: string }> = [];
  public reads: string[] = [];
  public shouldFail = false;

  async read(path: string): Promise<ReadResult> {
    this.reads.push(path);
    if (this.shouldFail) throw new Error('read failed');
    return { text: 'file content', encoding: { charset: 'UTF-8', hasBOM: false, lineEnding: 'LF' }, size: 12, mtimeMs: 1 };
  }

  async write(opts: { path: string; text: string }): Promise<WriteResult> {
    this.writes.push(opts);
    if (this.shouldFail) throw new Error('write failed');
    return { version: 1, mtimeMs: 2 };
  }

  async readBuffer(_path: string): Promise<Uint8Array> {
    return new TextEncoder().encode('file content');
  }

  async stat(): Promise<StatResult> {
    return { exists: true, size: 0, mtimeMs: 0, isReadOnly: false };
  }

  watch(): () => void {
    return () => {};
  }
}

function setup() {
  const api = new MockAgentAPI();
  const io = new MockFileIO();
  const iface = new AgentInterface(api, io);
  // Register default shortcuts so executeKeyboardShortcut can find them.
  for (const reg of DEFAULT_SHORTCUTS) {
    keyboardManager.register(reg);
  }
  return { api, io, iface };
}

describe('AgentInterface', () => {
  it('getActiveDocument returns empty when nothing is active', () => {
    const { iface } = setup();
    const doc = iface.getActiveDocument();
    expect(doc.docId).toBeNull();
    expect(doc.text).toBe('');
    expect(doc.version).toBe(0);
  });

  it('openFile opens a document and sets it active', async () => {
    const { iface, api } = setup();
    const result = await iface.openFile('/home/user/project/notes.txt');
    expect(result.success).toBe(true);
    expect(result.data?.path).toBe('/home/user/project/notes.txt');
    expect(result.data?.text).toBe('hello world');
    expect(result.data?.name).toBe('notes.txt');
    expect(api.executedOps.some((o) => o.type === 'openDocument')).toBe(true);
    expect(iface.getActiveDocument().docId).toBe('doc-1');
  });

  it('openFile rejects directory traversal', async () => {
    const { iface } = setup();
    const result = await iface.openFile('../../etc/passwd');
    expect(result.success).toBe(false);
    expect(result.error).toContain('directory traversal');
  });

  it('openFile rejects binary files', async () => {
    const { iface } = setup();
    const result = await iface.openFile('image.png');
    expect(result.success).toBe(false);
    expect(result.error).toContain('binary');
  });

  it('saveFile writes to the target path', async () => {
    const { iface, api } = setup();
    await iface.openFile('/home/user/project/notes.txt');
    const result = await iface.saveFile();
    expect(result.success).toBe(true);
    expect(result.data?.path).toBe('/home/user/project/notes.txt');
    expect(api.executedOps.some((o) => o.type === 'saveDocument')).toBe(true);
  });

  it('saveFile rejects binary target', async () => {
    const { iface } = setup();
    await iface.openFile('/home/user/project/notes.txt');
    const result = await iface.saveFile('image.png');
    expect(result.success).toBe(false);
    expect(result.error).toContain('read-only');
  });

  it('readContent reads a file via FileIO', async () => {
    const { iface, io } = setup();
    const result = await iface.readContent('/home/user/project/notes.txt');
    expect(result.success).toBe(true);
    expect(result.data?.text).toBe('file content');
    expect(io.reads).toContain('/home/user/project/notes.txt');
  });

  it('readContent rejects traversal', async () => {
    const { iface } = setup();
    const result = await iface.readContent('../../etc/passwd');
    expect(result.success).toBe(false);
  });

  it('writeContent writes a file via FileIO', async () => {
    const { iface, io } = setup();
    const result = await iface.writeContent('/home/user/project/out.txt', 'new text');
    expect(result.success).toBe(true);
    expect(io.writes.some((w) => w.path === '/home/user/project/out.txt' && w.text === 'new text')).toBe(true);
  });

  it('writeContent rejects read-only binary files', async () => {
    const { iface } = setup();
    const result = await iface.writeContent('image.png', 'x');
    expect(result.success).toBe(false);
    expect(result.error).toContain('read-only');
  });

  it('insertText applies an insert edit to the active document', async () => {
    const { iface } = setup();
    await iface.openFile('/home/user/project/notes.txt');
    const result = await iface.insertText({ position: 6, text: 'beautiful ' });
    expect(result.success).toBe(true);
    expect(result.data?.version).toBeGreaterThan(1);
  });

  it('replaceRange replaces a range of the active document', async () => {
    const { iface } = setup();
    await iface.openFile('/home/user/project/notes.txt');
    const result = await iface.replaceRange({ start: 0, end: 5, text: 'hi' });
    expect(result.success).toBe(true);
    expect(result.data?.version).toBeGreaterThan(1);
  });

  it('closeFile removes a document from open files', async () => {
    const { iface } = setup();
    await iface.openFile('/home/user/project/notes.txt');
    expect(iface.listOpenFiles().length).toBe(1);
    const result = await iface.closeFile('doc-1');
    expect(result.success).toBe(true);
    expect(iface.listOpenFiles().length).toBe(0);
    expect(iface.getActiveDocument().docId).toBeNull();
  });

  it('executeKeyboardShortcut runs a registered shortcut', async () => {
    const { iface } = setup();
    const result = await iface.executeKeyboardShortcut('file.new');
    expect(result.success).toBe(true);
    expect(result.data?.executed).toBe(true);
    const missing = await iface.executeKeyboardShortcut('no.such.shortcut');
    expect(missing.success).toBe(false);
    expect(missing.error).toContain('unknown shortcut');
  });

  it('listOpenFiles returns open documents', async () => {
    const { iface } = setup();
    await iface.openFile('/home/user/project/a.txt');
    await iface.openFile('/home/user/project/b.txt');
    const files = iface.listOpenFiles();
    expect(files.map((f) => f.path).sort()).toEqual([
      '/home/user/project/a.txt',
      '/home/user/project/b.txt',
    ]);
  });

  it('undo restores previous text', async () => {
    const { iface } = setup();
    await iface.openFile('/home/user/project/notes.txt');
    await iface.replaceRange({ start: 0, end: 0, text: 'inserted ' });
    const undone = await iface.undo();
    expect(undone.success).toBe(true);
    expect(undone.data?.text).toBe('hello world');
  });

  it('redo restores after undo', async () => {
    const { iface } = setup();
    await iface.openFile('/home/user/project/notes.txt');
    await iface.replaceRange({ start: 0, end: 0, text: 'inserted ' });
    await iface.undo();
    const redone = await iface.redo();
    expect(redone.success).toBe(true);
    expect(redone.data?.text).toBe('inserted hello world');
  });

  it('undo stack is bounded at 100 entries (oldest edits drop off)', async () => {
    const { iface } = setup();
    await iface.openFile('/home/user/project/notes.txt');
    // 120 edits; only the most recent 100 remain undoable.
    for (let i = 0; i < 120; i++) {
      await iface.replaceRange({ start: 0, end: 0, text: `${i} ` });
    }
    const undone = await iface.undo();
    expect(undone.success).toBe(true);
    // Undo restores text *before* the most recent edit: '118 ... 0 hello world'.
    expect(undone.data?.text).toContain('118 ');
    expect(undone.data?.text).not.toContain('119 ');
    // Undo back to the oldest remaining entry (text before edit 20 = '19 ... 0');
    // edits 0..19 have dropped off the stack, so '20 ' is absent.
    let text = undone.data?.text ?? '';
    for (let i = 0; i < 99; i++) {
      const prev = await iface.undo();
      expect(prev.success).toBe(true);
      text = prev.data?.text ?? '';
    }
    expect(text).toContain('19 ');
    expect(text).not.toContain('20 ');
    expect(text).toContain('0 ');
    // One more undo should exhaust the stack.
    const exhausted = await iface.undo();
    expect(exhausted.success).toBe(false);
    expect(exhausted.error).toBe('nothing to undo');
  });

  it('redo stack is bounded at 100 entries', async () => {
    const { iface } = setup();
    await iface.openFile('/home/user/project/notes.txt');
    // 120 edits, then undo the 100 undoable ones: redo stack holds 100.
    for (let i = 0; i < 120; i++) {
      await iface.replaceRange({ start: 0, end: 0, text: `${i} ` });
    }
    for (let i = 0; i < 100; i++) {
      const prev = await iface.undo();
      expect(prev.success).toBe(true);
    }
    expect((await iface.undo()).success).toBe(false);
    // Redoing 100 times restores forward to the newest state ('119 ...').
    let text = '';
    for (let i = 0; i < 100; i++) {
      const next = await iface.redo();
      expect(next.success).toBe(true);
      text = next.data?.text ?? '';
    }
    expect(text).toContain('119 ');
    expect((await iface.redo()).success).toBe(false);
    expect((await iface.redo()).error).toBe('nothing to redo');
  });

  it('propagates AgentAPI failures', async () => {
    const { iface, api } = setup();
    api.shouldFail = true;
    const result = await iface.openFile('/home/user/project/notes.txt');
    expect(result.success).toBe(false);
    expect(result.error).toBe('mock failure');
  });
});
