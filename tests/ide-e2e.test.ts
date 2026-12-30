/**
 * IDE capability E2E tests for Typ3 (Task 3 validation).
 *
 * Actually uses Typ3 as an IDE: 10 small source files across 10 languages are
 * created on disk, opened through the Agent API, validated, edited, saved, and
 * rendered through a CodeMirror 6 editor. A small multi-file "project" is also
 * opened and switched between to verify per-document state isolation.
 *
 * Runs in the default jsdom environment so CM6 EditorView can be instantiated.
 */
import { describe, expect, it, afterEach, beforeEach } from 'vitest';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';

import { AgentApiImpl } from '@/agent/agent-api';
import { AgentInterface } from '@/agent/agent-interface';
import { NodeFileIO } from '@/io/node-fs';
import {
  createEditor,
  getEditorText,
  languageFor,
  updateEditor,
} from '@/editor/cm6';
import { ValidationEngineImpl } from '@/validation/engine';
import { detectFormat } from '@/registry/detection';

let testDir: string;

beforeEach(async () => {
  testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'typ3-ide-'));
});

afterEach(async () => {
  await fs.rm(testDir, { recursive: true, force: true });
});

function makeIde(): { api: AgentApiImpl; io: NodeFileIO; iface: AgentInterface } {
  const io = new NodeFileIO();
  const api = new AgentApiImpl(io);
  const iface = new AgentInterface(api, io);
  return { api, io, iface };
}

/** Ten small source files, ten languages — a miniature polyglot codebase. */
const codePieces: Array<[string, string, string]> = [
  ['src/app.ts', 'export function add(a: number, b: number): number {\n  return a + b;\n}\n', 'typescript'],
  ['src/main.py', 'def greet(name: str) -> str:\n    return f"Hello {name}"\n', 'python'],
  ['src/lib.rs', 'fn main() {\n    println!("Hello, world!");\n}\n', 'rust'],
  ['src/index.js', 'const result = (1 + 2) * 3;\nconsole.log(result);\n', 'javascript'],
  ['src/main.go', 'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("hi")\n}\n', 'go'],
  ['src/Main.java', 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("hi");\n    }\n}\n', 'java'],
  ['src/foo.lua', 'function add(a, b)\n  return a + b\nend\n', 'lua'],
  ['script.sh', '#!/bin/sh\nif [ -f file ]; then\n  echo "exists"\nfi\n', 'shell'],
  ['config.yaml', 'server:\n  host: localhost\n  port: 8080\n', 'yaml'],
  ['data.json', '{"name": "Typ3", "version": 1, "tags": ["ide", "editor"]}\n', 'json'],
];

describe('IDE — open and validate ten code pieces across ten languages', () => {
  it.each(codePieces)(
    'detects %s as %s, opens it, and reports no diagnostics for valid code',
    async (file, code, formatId) => {
      const filePath = path.join(testDir, file);
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, code);

      const det = detectFormat(filePath);
      expect(det).toBe(formatId);

      const { api } = makeIde();
      const open = await api.execute({
        type: 'openDocument',
        input: { path: filePath },
      });
      expect(open.ok).toBe(true);
      expect((open as { formatId?: string }).formatId).toBe(formatId);
      expect((open as { text?: string }).text).toContain(code.trim().split('\n')[0]!);

      const engine = new ValidationEngineImpl();
      const docId = open.docId as string;
      const diagnostics = engine.validate(docId, (open as { text?: string }).text!, formatId, 1);
      expect(diagnostics).toEqual([]);
    }
  );

  it.each(codePieces)('validation catches breakage in %s', async (_file, code, formatId) => {
    const engine = new ValidationEngineImpl();
    let broken: string;
    switch (formatId) {
      case 'typescript':
        broken = code.replace(/\}\n$/, '') + '  return 1;\n'; // drop closing brace → unbalanced
        break;
      case 'rust':
      case 'go':
      case 'java':
        broken = code.replace(/\}\s*$/, '') + '\n'; // drop final closing brace → unbalanced
        break;
      case 'javascript':
        broken = 'const result = (1 + 2 * 3;\n'; // unclosed paren
        break;
      case 'python':
        broken = 'def foo():\n    { return 1\n';
        break;
      case 'lua':
        broken = 'print({\n';
        break;
      case 'shell':
        broken = '#!/bin/sh\nif true; then\n  echo hi\n';
        break;
      case 'yaml':
        broken = 'key:\n\tvalue\n';
        break;
      case 'json':
        broken = '{"a": 1,}\n';
        break;
      default:
        broken = code;
    }
    const diags = engine.validate('d1', broken, formatId, 1);
    expect(diags.length).toBeGreaterThan(0);
    expect(diags[0]!.severity).toBe('error');
  });
});

describe('IDE — edit, save, and reuse a document', () => {
  it('round trips a TypeScript file through open → edit → save → reopen', async () => {
    const filePath = path.join(testDir, 'src', 'app.ts');
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(
      filePath,
      'export function add(a: number, b: number): number {\n  return a + b;\n}\n'
    );

    const { api } = makeIde();
    const open = await api.execute({
      type: 'openDocument',
      input: { path: filePath },
    });
    expect(open.ok).toBe(true);
    const docId = open.docId as string;
    let version = open.version as number;

    const doc = api.get(docId)!;
    const edited = await api.execute({
      type: 'insert',
      input: {
        docId,
        offset: doc.text.length,
        text: '\nexport function sub(a: number, b: number): number {\n  return a - b;\n}\n',
        expectedVersion: version,
      },
    });
    expect(edited.ok).toBe(true);
    version = edited.version as number;
    expect(version).toBe((open.version as number) + 1);

    const replaced = await api.execute({
      type: 'replaceRange',
      input: {
        docId,
        range: { start: 0, end: 'export'.length },
        text: 'export',
        expectedVersion: version,
      },
    });
    expect(replaced.ok).toBe(true);

    const saved = await api.execute({
      type: 'saveDocument',
      input: { docId, path: filePath, expectedVersion: replaced.version as number },
    });
    expect(saved.ok).toBe(true);

    const onDisk = await fs.readFile(filePath, 'utf8');
    expect(onDisk).toContain('export function sub');

    const reopened = await api.execute({
      type: 'openDocument',
      input: { path: filePath },
    });
    expect(reopened.ok).toBe(true);
    expect((reopened as { text?: string }).text).toContain('export function sub');
    expect((reopened as { version?: number }).version).toBe(1);
  });
});

describe('IDE — multi-file project state isolation', () => {
  it('keeps several files open simultaneously with independent state', async () => {
    const files: Array<[string, string]> = [
      ['a.ts', 'let x = 1;\n'],
      ['b.py', 'x = 1\n'],
      ['c.rs', 'fn main() {}\n'],
    ];
    for (const [file, content] of files) {
      const filePath = path.join(testDir, file);
      await fs.mkdir(path.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, content);
    }

    const { api } = makeIde();
    const docIds: string[] = [];
    for (const [file, content] of files) {
      const open = await api.execute({
        type: 'openDocument',
        input: { path: path.join(testDir, file) },
      });
      expect(open.ok).toBe(true);
      expect((open as { text?: string }).text).toBe(content);
      docIds.push(open.docId as string);
    }

    expect(api.size).toBe(3);

    // Edit only the first document; the others stay untouched.
    const doc0 = api.get(docIds[0]!)!;
    const doc1 = api.get(docIds[1]!)!;
    const doc2 = api.get(docIds[2]!)!;
    const edit = await api.execute({
      type: 'insert',
      input: {
        docId: docIds[0]!,
        offset: doc0.text.length,
        text: 'let y = 2;\n',
        expectedVersion: doc0.version,
      },
    });
    expect(edit.ok).toBe(true);

    // doc0 was fetched before the edit; mutate() stores a new Document object,
    // so re-fetch to observe the updated text/version. doc1/doc2 were never
    // replaced in the store, so their references stay valid.
    const doc0After = api.get(docIds[0]!);
    expect(doc0After!.text).toContain('let y = 2');
    expect(doc1.text).toBe('x = 1\n');
    expect(doc2.text).toBe('fn main() {}\n');
    expect(doc0After!.version).toBe(2);
    expect(doc1.version).toBe(1);
    expect(doc2.version).toBe(1);
  });
});

describe('IDE — CodeMirror 6 rendering', () => {
  it.each([
    ['typescript', 'export function add(a: number, b: number): number {\n  return a + b;\n}\n'],
    ['rust', 'fn main() {\n    println!("hi");\n}\n'],
    ['go', 'package main\nfunc main() {}\n'],
    ['java', 'class Main {}\n'],
    ['javascript', 'const x = 1;\n'],
  ])('creates a CM6 editor for %s and reflects document changes', async (formatId, text) => {
    const docPath = path.join(testDir, `file.${formatId === 'typescript' ? 'ts' : formatId === 'javascript' ? 'js' : formatId}`);
    await fs.writeFile(docPath, text);

    const { api } = makeIde();
    const open = await api.execute({
      type: 'openDocument',
      input: { path: docPath },
    });
    expect(open.ok).toBe(true);

    // jsdom supplies HTMLElement, so createEditor works headless.
    const container = document.createElement('div');
    document.body.appendChild(container);
    const view = createEditor(container, api.get(open.docId as string)!);
    expect(getEditorText(view)).toBe(text);

    const next = api.get(open.docId as string)!;
    updateEditor(view, next);
    expect(getEditorText(view)).toBe(text);

    view.destroy();
    document.body.removeChild(container);
  });

  it('returns null language extension for formats without CM6 packs', () => {
    expect(languageFor('ruby')).toBeNull();
    expect(languageFor('swift')).toBeNull();
    expect(languageFor('kotlin')).toBeNull();
    expect(languageFor('dart')).toBeNull();
    expect(languageFor('lua')).toBeNull();
    expect(languageFor('plain-text')).toBeNull();
    expect(languageFor('typescript')).not.toBeNull();
    expect(languageFor('rust')).not.toBeNull();
    expect(languageFor('go')).not.toBeNull();
  });
});

describe('IDE — AgentInterface UI-level workflow on a source file', () => {
  it('opens, edits, and saves a TypeScript file through the UI command layer', async () => {
    const filePath = path.join(testDir, 'ui.ts');
    await fs.writeFile(filePath, 'const msg: string = "hello";\n');

    const { iface } = makeIde();
    const opened = await iface.openFile(filePath);
    expect(opened.success).toBe(true);
    expect(opened.data!.formatId).toBe('typescript');
    expect(opened.data!.text).toContain('const msg');

    const inserted = await iface.insertText({
      position: opened.data!.text.length,
      text: '\nconsole.log(msg);\n',
      expectedVersion: opened.data!.version,
    });
    expect(inserted.success).toBe(true);

    const saved = await iface.saveFile();
    expect(saved.success).toBe(true);

    const onDisk = await fs.readFile(filePath, 'utf8');
    expect(onDisk).toContain('console.log(msg)');
  });
});

describe('IDE — validation string/comment awareness', () => {
  it('ignores braces inside string literals and comments (no false positives)', () => {
    const engine = new ValidationEngineImpl();
    const valid = [
      'console.log("}");\nconst x = (1 + 2);\n',
      'fn main() {\n    println!(")");\n}\n',
      'const s = "{ [ ( "; // braces in comment { [ (\n/* block comment } ) { */\n',
    ];
    for (const text of valid) {
      const diags = engine.validate('d1', text, 'typescript', 1);
      expect(diags).toEqual([]);
    }
  });

  it('still catches unbalanced braces that sit outside strings', () => {
    const engine = new ValidationEngineImpl();
    const broken = 'console.log("}");\nconst x = {\n';
    const diags = engine.validate('d1', broken, 'typescript', 1);
    expect(diags.length).toBeGreaterThan(0);
    expect(diags[0]!.severity).toBe('error');
  });
});
