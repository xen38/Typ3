/**
 * Typ3 — TCP/IPC Agent Interface E2E Harness (Swarm 3).
 *
 * Drives Typ3 purely through its TCP agent interface (the same command set
 * exposed over Tauri IPC), simulating an external AI agent controlling a live
 * app instance over a real TCP socket.
 *
 * Commands exercised: open_file, read_content, write_content, insert_text,
 * replace_range, get_active_document, list_open_files, close_file,
 * execute_keyboard_shortcut, undo, redo.
 *
 * File categories A–F plus AI agent formats (category E) are exercised through
 * real temp files on disk via NodeFileIO, verifying byte-identical reads/writes
 * and read-only binary enforcement.
 *
 * Runs in a Node environment (the browser cannot host the `net`-based TCP
 * server). See tests/e2e/computer-use.test.ts for UI-driven Playwright tests.
 *
 * Run: npx vitest run --config vitest.tcp.config.ts
 */

import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import net from 'net';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';

import { TcpAgentServer } from '@/agent/tcp-server';
import { AgentInterface } from '@/agent/agent-interface';
import type { AgentAPI, AgentOperation, DocId, OpResult, OpenDocumentResult } from '@/agent/schema';
import type { Document } from '@/core/document';
import { createDocument, applyEdit } from '@/core/document';
import { NodeFileIO } from '@/io/node-fs';
import type { FileIO } from '@/io/contracts';
import { DEFAULT_SHORTCUTS } from '@/keyboard/default-shortcuts';
import { keyboardManager } from '@/keyboard/manager';

/** ── A real AgentAPI backed by Node files on disk (temp dir) ─────────────── */

class DiskAgentAPI implements AgentAPI {
  private docs = new Map<DocId, Document>();
  private io: FileIO;

  constructor(io: FileIO) {
    this.io = io;
  }

  async execute(op: AgentOperation): Promise<OpResult> {
    if (op.type === 'openDocument') {
      let text = '';
      try {
        const read = await this.io.read(op.input.path);
        text = read.text;
      } catch {
        // createIfMissing → empty document
        text = '';
      }
      const doc = createDocument(text, op.input.path);
      this.docs.set(doc.id, doc);
      return {
        ok: true,
        docId: doc.id,
        version: doc.version,
        formatId: doc.formatId,
        encoding: doc.encoding,
        text: doc.text,
      } as OpenDocumentResult;
    }
    const doc = this.docs.get(op.input.docId);
    if (!doc) return { ok: false, docId: op.input.docId, version: 0, error: 'document not found' };
    let nextText = doc.text;
    if (op.type === 'insert') {
      const edit = { type: 'insert' as const, offset: op.input.offset, text: op.input.text };
      nextText = applyEdit(doc, edit).text;
    } else if (op.type === 'replaceRange') {
      const edit = { type: 'replaceRange' as const, start: op.input.range.start, end: op.input.range.end, text: op.input.text };
      nextText = applyEdit(doc, edit).text;
    } else if (op.type === 'append') {
      const edit = { type: 'append' as const, text: op.input.text };
      nextText = applyEdit(doc, edit).text;
    }
    const next = { ...doc, text: nextText, version: doc.version + 1, dirty: true };
    this.docs.set(doc.id, next);
    return { ok: true, docId: doc.id, version: next.version };
  }

  get(docId: DocId): Document | undefined {
    return this.docs.get(docId);
  }

  get size(): number {
    return this.docs.size;
  }

  async saveToDisk(docId: DocId, filePath: string) {
    const doc = this.docs.get(docId)!;
    await this.io.write({ path: filePath, text: doc.text });
    const next = { ...doc, path: filePath, dirty: false, version: doc.version + 1, lastSavedAt: Date.now() };
    this.docs.set(docId, next);
  }
}

/** ── TCP client helper ──────────────────────────────────────────────────── */

function connect(port: number): Promise<{ socket: any; send(line: string): void; nextLine(): Promise<string> }> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ port }, () => resolve({ socket, send, nextLine }));
    socket.on('error', reject);
    let buffer = '';
    socket.on('data', (chunk) => { buffer += chunk.toString('utf8'); });
    function send(line: string) { socket.write(line + '\n'); }
    function nextLine(): Promise<string> {
      return new Promise((res, rej) => {
        const check = () => {
          const idx = buffer.indexOf('\n');
          if (idx >= 0) { res(buffer.slice(0, idx)); buffer = buffer.slice(idx + 1); return; }
          if (buffer.length > 0 && socket.destroyed) { rej(new Error('socket closed')); return; }
          setTimeout(check, 10);
        };
        check();
      });
    }
  });
}

function cmd(command: string, payload?: unknown, id?: string) {
  return JSON.stringify({ command, id: id ?? command, payload });
}

let dir: string;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'typ3-tcp-'));
  // Register default shortcuts (no-op handlers, as in app.tsx) so the agent
  // interface can execute them programmatically.
  for (const reg of DEFAULT_SHORTCUTS) {
    keyboardManager.register(reg);
  }
});

afterEach(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

describe('TCP agent interface — real socket, real files on disk', () => {
  it('round-trips every agent command over a live TCP socket', async () => {
    const io = new NodeFileIO();
    const api = new DiskAgentAPI(io);
    const iface = new AgentInterface(api, io);
    const server = new TcpAgentServer(iface);
    const port = await server.start(0);
    try {
      const { socket, send, nextLine } = await connect(port);

      const rpc = async (command: string, payload?: unknown) => {
        send(cmd(command, payload));
        const line = await nextLine();
        return JSON.parse(line);
      };

      // open_file → create + open a text file
      const txtPath = path.join(dir, 'notes.txt');
      await fs.writeFile(txtPath, 'hello world\n');
      const openRes = await rpc('open_file', { path: txtPath });
      expect(openRes.success).toBe(true);
      expect(openRes.data?.text).toBe('hello world\n');
      expect(openRes.data?.formatId).toBe('plain-text');
      const docId = openRes.data.docId;

      // read_content
      const readRes = await rpc('read_content', { path: txtPath });
      expect(readRes.success).toBe(true);
      expect(readRes.data?.text).toBe('hello world\n');

      // get_active_document
      const active = await rpc('get_active_document');
      expect(active.success).toBe(true);
      expect(active.data?.docId).toBe(docId);
      expect(active.data?.text).toBe('hello world\n');

      // list_open_files
      const list = await rpc('list_open_files');
      expect(list.success).toBe(true);
      expect(list.data?.some((f: any) => f.docId === docId)).toBe(true);

      // insert_text
      const ins = await rpc('insert_text', { docId, position: 6, text: 'beautiful ' });
      expect(ins.success).toBe(true);
      const afterInsert = await rpc('get_active_document');
      expect(afterInsert.data?.text).toBe('hello beautiful world\n');

      // replace_range
      const rep = await rpc('replace_range', { docId, start: 0, end: 5, text: 'hi' });
      expect(rep.success).toBe(true);
      const afterReplace = await rpc('get_active_document');
      expect(afterReplace.data?.text).toBe('hi beautiful world\n');

      // write_content (save to a new path)
      const outPath = path.join(dir, 'out.txt');
      const written = await rpc('write_content', { path: outPath, text: 'saved via tcp' });
      expect(written.success).toBe(true);
      const disk = await fs.readFile(outPath, 'utf8');
      expect(disk).toBe('saved via tcp');

      // undo / redo
      const undone = await rpc('undo', { docId });
      expect(undone.success).toBe(true);
      const redone = await rpc('redo', { docId });
      expect(redone.success).toBe(true);

      // close_file
      const closed = await rpc('close_file', { docId });
      expect(closed.success).toBe(true);

      // unknown command
      const bad = await rpc('no.such.command');
      expect(bad.success).toBe(false);
      expect(bad.error).toContain('unknown command');

      socket.destroy();
    } finally {
      server.stop();
    }
  });

  it('executes keyboard shortcuts via the agent interface', async () => {
    const io = new NodeFileIO();
    const api = new DiskAgentAPI(io);
    const iface = new AgentInterface(api, io);
    const server = new TcpAgentServer(iface);
    const port = await server.start(0);
    try {
      const { send, nextLine } = await connect(port);
      const rpc = async (command: string, payload?: unknown) => {
        send(cmd(command, payload));
        return JSON.parse(await nextLine());
      };
      const ok = await rpc('execute_keyboard_shortcut', { shortcut: 'file.new' });
      expect(ok.success).toBe(true);
      const missing = await rpc('execute_keyboard_shortcut', { shortcut: 'no.such.shortcut' });
      expect(missing.success).toBe(false);
    } finally {
      server.stop();
    }
  });
});

describe('TCP agent interface — all file categories A–F and agent formats', () => {
  const FIXTURES = [
    // A — Plain text & docs
    { name: 'notes.txt', text: 'Plain text note.\nSecond line.\n', writable: true },
    { name: 'readme.md', text: '# Guide\n\nSome content.\n', writable: true },
    { name: 'app.log', text: '[2026-01-01] INFO started\n', writable: true },
    // B — Programming languages
    { name: 'index.ts', text: 'const x: number = 42;\n', writable: true },
    { name: 'script.py', text: 'x = 42\n', writable: true },
    { name: 'lib.rs', text: 'fn main() {}\n', writable: true },
    // C — Web & markup
    { name: 'index.html', text: '<html><body>Hi</body></html>\n', writable: true },
    { name: 'style.css', text: 'body { color: red; }\n', writable: true },
    { name: 'data.xml', text: '<root><item>a</item></root>\n', writable: true },
    // D — Structured data & config
    { name: 'config.json', text: '{"name":"typ3","version":1}\n', writable: true },
    { name: 'config.yaml', text: 'name: typ3\nversion: 1\n', writable: true },
    { name: 'config.toml', text: 'name = "typ3"\nversion = 1\n', writable: true },
    { name: 'records.jsonl', text: '{"level":"info"}\n{"level":"warn"}\n', writable: true },
    { name: 'data.csv', text: 'name,version\ntyp3,1.0.0\n', writable: true },
    // E — AI agent formats (byte-identical round trip)
    { name: 'AGENTS.md', text: '# Agent Instructions\n\n- Validate JSON before saving.\n', writable: true },
    { name: 'CLAUDE.md', text: '# Claude instructions\n\nBe concise.\n', writable: true },
    { name: '.cursorrules', text: '- Lint before commit.\n', writable: true },
    { name: 'SKILL.md', text: '# Skill: summarize\n\nSummarize docs.\n', writable: true },
    { name: 'prompt.txt', text: 'You are a helpful assistant.\n', writable: true },
    { name: 'scratchpad.md', text: '# Scratchpad\n\nPlan: read, validate, save.\n', writable: true },
    { name: 'context.md', text: '# Context\n\nOpen: README.md\n', writable: true },
    { name: 'tool-calls.jsonl', text: '{"tool":"read","path":"README.md"}\n', writable: true },
    { name: 'state.json', text: '{"agent":"typ3","version":1}\n', writable: true },
    { name: 'state.yaml', text: 'agent: typ3\nversion: 1\n', writable: true },
    { name: 'state.toml', text: '[agent]\nname = "typ3"\n', writable: true },
    // F — Binary / read-only
    { name: 'document.pdf', text: '%PDF-1.4\n\x00\x00\x01 extracted PDF text\n%%EOF\n', writable: false },
    { name: 'archive.bin', text: '\x00\x01\x02\xff\x00', writable: false },
  ];

  for (const f of FIXTURES) {
    it(`${f.name} — open, read byte-identical, ${f.writable ? 'write' : 'read-only'}`, async () => {
      const io = new NodeFileIO();
      const api = new DiskAgentAPI(io);
      const iface = new AgentInterface(api, io);
      const server = new TcpAgentServer(iface);
      const port = await server.start(0);
      try {
        const { send, nextLine } = await connect(port);
        const rpc = async (command: string, payload?: unknown) => {
          send(cmd(command, payload));
          return JSON.parse(await nextLine());
        };

        const filePath = path.join(dir, f.name);
        await fs.writeFile(filePath, f.text);

        // read_content works on every file category (binary included — raw bytes).
        const readRes = await rpc('read_content', { path: filePath });
        expect(readRes.success).toBe(true);
        expect(readRes.data?.text).toBe(f.text);
        expect(readRes.data?.encoding.hasBOM).toBe(false);

        if (f.writable) {
          // Text files: open byte-identical, write round-trips to disk.
          const openRes = await rpc('open_file', { path: filePath });
          expect(openRes.success).toBe(true);
          expect(openRes.data?.text).toBe(f.text);
          expect(openRes.data?.encoding.charset).toBe('UTF-8');

          const written = await rpc('write_content', { path: filePath, text: f.text + ' (appended via agent)\n' });
          expect(written.success).toBe(true);
          const disk = await fs.readFile(filePath, 'utf8');
          expect(disk).toBe(f.text + ' (appended via agent)\n');
        } else {
          // Binary files (F): open_for_editing is rejected with a clear message.
          const openRes = await rpc('open_file', { path: filePath });
          expect(openRes.success).toBe(false);
          expect(openRes.error).toMatch(/binary|read-only/i);

          // write_content is rejected and the file on disk is unchanged.
          const writeBinary = await rpc('write_content', { path: filePath, text: 'attempted overwrite' });
          expect(writeBinary.success).toBe(false);
          expect(writeBinary.error).toContain('read-only');
          const disk = await fs.readFile(filePath, 'utf8');
          expect(disk).toBe(f.text);
        }
      } finally {
        server.stop();
      }
    });
  }
});
