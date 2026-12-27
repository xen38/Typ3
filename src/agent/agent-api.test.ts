import { describe, it, expect } from 'vitest';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { AgentApiImpl } from './agent-api';
import type { AgentOperation } from './schema';
import { NodeFileIO } from '../io/node-fs';

const tmpDir = os.tmpdir();
let counter = 0;

function tmpFile(name: string): string {
  counter += 1;
  return path.join(tmpDir, `typ3-agent-test-${counter}-${name}`);
}

async function writeTemp(name: string, content: string): Promise<string> {
  const p = tmpFile(name);
  await fs.writeFile(p, content);
  return p;
}

async function openDoc(
  api: AgentApiImpl,
  name: string,
  content: string
): Promise<{ path: string; docId: string; version: number }> {
  const p = await writeTemp(name, content);
  const res = (await api.execute({
    type: 'openDocument',
    input: { path: p },
  })) as any;
  expect(res.ok).toBe(true);
  expect(res.text).toBe(content);
  expect(res.version).toBe(1);
  expect(typeof res.docId).toBe('string');
  expect(typeof res.formatId).toBe('string');
  expect(res.encoding).toMatchObject({ charset: 'UTF-8' });
  return { path: p, docId: res.docId, version: res.version };
}

describe('AgentApiImpl construction', () => {
  it('defaults to NodeFileIO when no io is given', async () => {
    const api = new AgentApiImpl();
    const p = await writeTemp('default-io.md', '# hi');
    const res = (await api.execute({
      type: 'openDocument',
      input: { path: p },
    })) as any;
    expect(res.ok).toBe(true);
    expect(api.size).toBe(1);
  });

  it('size getter returns number of open documents', async () => {
    const api = new AgentApiImpl();
    expect(api.size).toBe(0);
    await openDoc(api, 'size-a.md', 'a');
    await openDoc(api, 'size-b.md', 'b');
    expect(api.size).toBe(2);
  });

  it('get(docId) returns document or undefined', async () => {
    const api = new AgentApiImpl();
    const { docId } = await openDoc(api, 'get.md', 'content');
    const doc = api.get(docId);
    expect(doc).toBeDefined();
    expect(doc!.id).toBe(docId);
    expect(doc!.text).toBe('content');
    expect(api.get('does-not-exist')).toBeUndefined();
  });
});

describe('openDocument', () => {
  it('reads file, creates doc, returns id, version, text, encoding, formatId', async () => {
    const api = new AgentApiImpl();
    const { docId, version, path: p } = await openDoc(api, 'open.md', '# Hello\n');
    expect(docId).toBeDefined();
    expect(version).toBe(1);
    expect(api.get(docId)!.path).toBe(p);
    expect(api.get(docId)!.formatId).toBe('markdown');
  });

  it('detects format from extension', async () => {
    const api = new AgentApiImpl();
    const md = (await openDoc(api, 'fmt.md', 'x')).docId;
    const js = (await openDoc(api, 'fmt.js', 'x')).docId;
    expect(api.get(md)!.formatId).toBe('markdown');
    expect(api.get(js)!.formatId).toBe('javascript');
  });

  it('nonexistent path returns ok=false with error message', async () => {
    const api = new AgentApiImpl();
    const res = (await api.execute({
      type: 'openDocument',
      input: { path: path.join(tmpDir, 'no-such-file-xyz.md') },
    })) as any;
    expect(res.ok).toBe(false);
    expect(typeof res.error).toBe('string');
    expect(res.error.length).toBeGreaterThan(0);
    expect(api.size).toBe(0);
  });
});

describe('readRange', () => {
  it('returns text slice for given range', async () => {
    const api = new AgentApiImpl();
    const { docId } = await openDoc(api, 'range.md', 'abcdef');
    const res = (await api.execute({
      type: 'readRange',
      input: { docId, range: { start: 2, end: 5 } },
    })) as any;
    expect(res.ok).toBe(true);
    expect(res.text).toBe('cde');
    expect(res.lineCount).toBe(1);
  });

  it('clamps out-of-bounds range', async () => {
    const api = new AgentApiImpl();
    const { docId } = await openDoc(api, 'clamp.md', 'abc');
    const res = (await api.execute({
      type: 'readRange',
      input: { docId, range: { start: -5, end: 999 } },
    })) as any;
    expect(res.ok).toBe(true);
    expect(res.text).toBe('abc');
  });
});

describe('insert', () => {
  it('inserts text at offset and returns new version', async () => {
    const api = new AgentApiImpl();
    const { docId } = await openDoc(api, 'insert.md', 'abcdef');
    const res = (await api.execute({
      type: 'insert',
      input: { docId, offset: 3, text: 'XYZ', expectedVersion: 1 },
    })) as any;
    expect(res.ok).toBe(true);
    expect(res.version).toBe(2);
    expect(api.get(docId)!.text).toBe('abcXYZdef');
  });

  it('wrong expectedVersion returns ok=false with version mismatch error', async () => {
    const api = new AgentApiImpl();
    const { docId } = await openDoc(api, 'ver.md', 'abcdef');
    const res = (await api.execute({
      type: 'insert',
      input: { docId, offset: 0, text: 'X', expectedVersion: 99 },
    })) as any;
    expect(res.ok).toBe(false);
    expect(res.version).toBe(1);
    expect(res.error).toContain('version');
    expect(api.get(docId)!.text).toBe('abcdef'); // unchanged
  });
});

describe('replaceRange', () => {
  it('replaces range and returns new version', async () => {
    const api = new AgentApiImpl();
    const { docId } = await openDoc(api, 'replace.md', 'abcdef');
    const res = (await api.execute({
      type: 'replaceRange',
      input: { docId, range: { start: 1, end: 4 }, text: 'XYZ', expectedVersion: 1 },
    })) as any;
    expect(res.ok).toBe(true);
    expect(res.version).toBe(2);
    expect(api.get(docId)!.text).toBe('aXYZef');
  });
});

describe('append', () => {
  it('appends text and returns new version', async () => {
    const api = new AgentApiImpl();
    const { docId } = await openDoc(api, 'append.md', 'abc');
    const res = (await api.execute({
      type: 'append',
      input: { docId, text: 'XYZ', expectedVersion: 1 },
    })) as any;
    expect(res.ok).toBe(true);
    expect(res.version).toBe(2);
    expect(api.get(docId)!.text).toBe('abcXYZ');
  });
});

describe('applyPatch', () => {
  it('applies unified diff patch and increments version', async () => {
    const api = new AgentApiImpl();
    const { docId } = await openDoc(api, 'patch.md', 'line1\nline2\nline3\n');
    const patch = `@@ -1,3 +1,3 @@\n line1\n-line2\n+line2-edited\n line3\n`;
    const res = (await api.execute({
      type: 'applyPatch',
      input: { docId, patch, expectedVersion: 1 },
    })) as any;
    expect(res.ok).toBe(true);
    expect(res.version).toBe(2);
    expect(api.get(docId)!.text).toBe('line1\nline2-edited\nline3\n');
  });

  it('context mismatch throws error and returns ok=false', async () => {
    const api = new AgentApiImpl();
    const { docId } = await openDoc(api, 'patchfail.md', 'apple\nbanana\n');
    const patch = `@@ -1,2 +1,2 @@\ngrape\n-apple\n+apricot\n`;
    const res = (await api.execute({
      type: 'applyPatch',
      input: { docId, patch, expectedVersion: 1 },
    })) as any;
    expect(res.ok).toBe(false);
    expect(typeof res.error).toBe('string');
    expect(res.version).toBe(1);
    expect(api.get(docId)!.text).toBe('apple\nbanana\n');
  });
});

describe('editJsonlRecord', () => {
  it('finds record by key, modifies it, returns new version', async () => {
    const api = new AgentApiImpl();
    const { docId } = await openDoc(
      api,
      'records.jsonl',
      '{"id":"a","v":1}\n{"id":"b","v":2}\n'
    );
    const res = (await api.execute({
      type: 'editJsonlRecord',
      input: { docId, key: 'b', record: { id: 'b', v: 99 }, expectedVersion: 1 },
    })) as any;
    expect(res.ok).toBe(true);
    expect(res.version).toBe(2);
    const lines = api.get(docId)!.text.split('\n');
    expect(lines[1]).toBe('{"id":"b","v":99}');
  });

  it('missing key returns ok=false', async () => {
    const api = new AgentApiImpl();
    const { docId } = await openDoc(api, 'records2.jsonl', '{"id":"a","v":1}\n');
    const res = (await api.execute({
      type: 'editJsonlRecord',
      input: { docId, key: 'nope', record: { id: 'nope' }, expectedVersion: 1 },
    })) as any;
    expect(res.ok).toBe(false);
    expect(typeof res.error).toBe('string');
    expect(res.version).toBe(1);
  });
});

describe('validateDocument', () => {
  it('returns diagnostics from validation engine', async () => {
    const api = new AgentApiImpl();
    const { docId } = await openDoc(api, 'bad.json', '{ not valid json');
    const res = (await api.execute({
      type: 'validateDocument',
      input: { docId },
    })) as any;
    expect(res.ok).toBe(true);
    expect(Array.isArray(res.diagnostics)).toBe(true);
    expect(res.diagnostics.length).toBeGreaterThan(0);
    expect(res.diagnostics[0]!.ruleId).toBe('json.syntax');
  });
});

describe('saveDocument', () => {
  it('writes via io adapter, marks dirty=false, sets lastSavedAt', async () => {
    const api = new AgentApiImpl();
    const { docId, path: p } = await openDoc(api, 'save.md', '# orig');
    // make it dirty
    await api.execute({
      type: 'insert',
      input: { docId, offset: 0, text: 'x', expectedVersion: 1 },
    });
    expect(api.get(docId)!.dirty).toBe(true);

    const res = (await api.execute({
      type: 'saveDocument',
      input: { docId, path: p, expectedVersion: 2 },
    })) as any;
    expect(res.ok).toBe(true);
    expect(api.get(docId)!.dirty).toBe(false);
    expect(api.get(docId)!.lastSavedAt).not.toBeNull();
    expect((await fs.readFile(p, 'utf8')).startsWith('x# orig')).toBe(true);
  });

  it('expectedVersion mismatch returns ok=false', async () => {
    const api = new AgentApiImpl();
    const { docId, path: p } = await openDoc(api, 'savever.md', '# orig');
    const res = (await api.execute({
      type: 'saveDocument',
      input: { docId, path: p, expectedVersion: 99 },
    })) as any;
    expect(res.ok).toBe(false);
    expect(res.error).toContain('version');
    expect(api.get(docId)!.dirty).toBe(false);
  });
});

describe('detectConflicts', () => {
  it('returns conflict=false when file not modified since last save', async () => {
    const api = new AgentApiImpl();
    const { docId, path: p } = await openDoc(api, 'conflict-no.md', '# stable\n');
    await api.execute({
      type: 'saveDocument',
      input: { docId, path: p, expectedVersion: 1 },
    });
    const res = (await api.execute({
      type: 'detectConflicts',
      input: { docId },
    })) as any;
    expect(res.ok).toBe(true);
    expect(res.conflict).toBe(false);
  });

  it('returns conflict=true when on-disk mtime is newer than lastSavedAt', async () => {
    const api = new AgentApiImpl();
    const { docId, path: p } = await openDoc(api, 'conflict-yes.md', '# stable\n');
    await api.execute({
      type: 'saveDocument',
      input: { docId, path: p, expectedVersion: 1 },
    });
    // Delay so the next on-disk write clearly post-dates lastSavedAt.
    await new Promise((r) => setTimeout(r, 1500));
    // Modify the file on disk so its mtime is newer than lastSavedAt.
    await fs.appendFile(p, '# changed on disk\n');
    const res = (await api.execute({
      type: 'detectConflicts',
      input: { docId },
    })) as any;
    expect(res.ok).toBe(true);
    expect(res.conflict).toBe(true);
  });
});
