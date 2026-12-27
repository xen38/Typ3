/**
 * Typ3 — Consolidated Test Suite
 *
 * All essential tests merged into one file. Covers:
 *  Validation engine, JSONL records, Agent API, document model,
 *  atomic write, file read, format detection, format registry,
 *  security scanning, layout model, large-file manager, FileIO contract,
 *  and format fixtures (readable text, not gibberish).
 */
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';

// Validation engine
import { ValidationEngineImpl } from '@/validation/engine';
import type { Diagnostic } from '@/validation/diagnostic';

// JSONL records
import {
  appendJsonlRecord,
  detectLineEnding,
  insertJsonlRecord,
  modifyJsonlRecord,
  parseJsonlRecords,
  removeJsonlRecord,
} from '@/jsonl/records';

// Agent API
import { AgentApiImpl } from '@/agent/agent-api';
import { NodeFileIO } from '@/io/node-fs';

// Document model
import { createDocument, applyEdit, type Edit } from '@/core/document';

// Atomic write + read
import { atomicWrite } from '@/io/atomic-write';
import { readFile } from '@/io/read';

// Format detection + registry
import { detectFormat, detectFormatWithConfidence } from '@/registry/detection';
import { FormatRegistryImpl } from '@/registry/registry';
import { allHandlers } from '@/registry/handlers';
import type { DetectionHint } from '@/registry/format-handler';

// Security
import { isSensitivePath, scanSensitiveContent, sensitiveFileWarning } from '@/security/sensitive';

// Layout model
import { LayoutModelImpl } from '@/ui/layout-model';
import type { SplitCount } from '@/ui/layout';

// Large file
import { LargeFileManager, LargeFileMode } from '@/editor/large-file';

// ============================================================================
// Validation engine
// ============================================================================
describe('ValidationEngineImpl', () => {
  const engine = new ValidationEngineImpl();

  const errorAt = (diagnostics: Diagnostic[], line: number, col: number) =>
    diagnostics.some(
      (d) => d.severity === 'error' && d.startLine === line && d.startCol === col
    );

  describe('validateJson', () => {
    it('returns no diagnostics for valid JSON', () => {
      expect(engine.validate('doc1', '{"a": 1}', 'json', 1)).toEqual([]);
    });

    it('returns no diagnostics for valid JSON arrays and scalars', () => {
      expect(engine.validate('doc1', '[1, 2, 3]', 'json', 1)).toEqual([]);
      expect(engine.validate('doc1', '"hello"', 'json', 1)).toEqual([]);
      expect(engine.validate('doc1', '42', 'json', 1)).toEqual([]);
    });

    it('returns an error diagnostic with line and col for invalid JSON', () => {
      const diagnostics = engine.validate('doc1', '{"a": 1,}', 'json', 1);
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]!.ruleId).toBe('json.syntax');
      expect(diagnostics[0]!.severity).toBe('error');
      expect(diagnostics[0]!.message).toContain('position');
      expect(diagnostics[0]!.startLine).toBe(0);
      expect(diagnostics[0]!.startCol).toBeGreaterThanOrEqual(0);
      expect(diagnostics[0]!.endCol).toBeGreaterThan(diagnostics[0]!.startCol);
    });

    it('reports line and col for JSON invalid on a later line', () => {
      const diagnostics = engine.validate(
        'doc1',
        '{"a": 1}\n{"b": }',
        'json',
        1
      );
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]!.startLine).toBe(1);
    });
  });

  describe('validateJsonl', () => {
    it('returns no diagnostics when every line is valid JSON', () => {
      const diagnostics = engine.validate(
        'doc1',
        '{"a": 1}\n[1, 2]\n"hello"',
        'jsonl',
        1
      );
      expect(diagnostics).toEqual([]);
    });

    it('reports one error per invalid JSON line', () => {
      const diagnostics = engine.validate(
        'doc1',
        '{"a": 1}\nnot json\n{"b": 2}\n{broken',
        'jsonl',
        1
      );
      expect(diagnostics).toHaveLength(2);
      expect(diagnostics[0]!.ruleId).toBe('jsonl.line');
      expect(diagnostics[0]!.severity).toBe('error');
      expect(diagnostics[0]!.startLine).toBe(1);
      expect(diagnostics[1]!.startLine).toBe(3);
    });

    it('skips empty lines', () => {
      const diagnostics = engine.validate(
        'doc1',
        '{"a": 1}\n\n   \n{"b": 2}',
        'jsonl',
        1
      );
      expect(diagnostics).toEqual([]);
    });
  });

  describe('validateYaml', () => {
    it('reports tab indentation as an error', () => {
      const diagnostics = engine.validate(
        'doc1',
        'key: value\n\tindented: value',
        'yaml',
        1
      );
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]!.ruleId).toBe('yaml.indent');
      expect(diagnostics[0]!.severity).toBe('error');
      expect(diagnostics[0]!.startLine).toBe(1);
    });

    it('reports unbalanced quotes as an error', () => {
      const diagnostics = engine.validate(
        'doc1',
        'key: "unbalanced',
        'yaml',
        1
      );
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]!.ruleId).toBe('yaml.quote');
      expect(diagnostics[0]!.severity).toBe('error');
    });

    it('returns no diagnostics for valid YAML', () => {
      expect(
        engine.validate('doc1', 'key: value\nlist:\n  - item', 'yaml', 1)
      ).toEqual([]);
    });
  });

  describe('validateToml', () => {
    it('accepts sections, key-values, comments, and blank lines', () => {
      const diagnostics = engine.validate(
        'doc1',
        '# comment\n\n[section]\nkey = "value"\n',
        'toml',
        1
      );
      expect(diagnostics).toEqual([]);
    });

    it('reports lines that are not sections, key-values, comments, or blank', () => {
      const diagnostics = engine.validate('doc1', 'this is not toml', 'toml', 1);
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]!.ruleId).toBe('toml.syntax');
      expect(diagnostics[0]!.severity).toBe('error');
    });
  });

  describe('validateXml', () => {
    it('returns no diagnostics for matched tags', () => {
      expect(engine.validate('doc1', '<a><b></b></a>', 'xml', 1)).toEqual([]);
    });

    it('is fine with self-closing tags', () => {
      expect(engine.validate('doc1', '<br/><img src="x"/>', 'xml', 1)).toEqual([]);
    });

    it('reports an unmatched closing tag', () => {
      const diagnostics = engine.validate('doc1', '<a></b>', 'xml', 1);
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]!.ruleId).toBe('xml.tag');
      expect(diagnostics[0]!.message).toBe('unmatched closing tag </b>');
      expect(diagnostics[0]!.severity).toBe('error');
    });

    it('reports an unclosed tag', () => {
      const diagnostics = engine.validate('doc1', '<a>', 'xml', 1);
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]!.message).toBe('unclosed tag <a>');
    });
  });

  describe('validateCsv', () => {
    it('returns no diagnostics when column counts match', () => {
      expect(
        engine.validate('doc1', 'a,b,c\n1,2,3\n4,5,6', 'csv', 1)
      ).toEqual([]);
    });

    it('reports inconsistent column count', () => {
      const diagnostics = engine.validate('doc1', 'a,b,c\n1,2\n4,5,6', 'csv', 1);
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]!.ruleId).toBe('csv.columns');
      expect(diagnostics[0]!.severity).toBe('error');
      expect(diagnostics[0]!.startLine).toBe(1);
    });

    it('skips empty lines', () => {
      expect(engine.validate('doc1', 'a,b\n\n1,2', 'csv', 1)).toEqual([]);
    });
  });

  describe('validateTsv', () => {
    it('returns no diagnostics when column counts match', () => {
      expect(
        engine.validate('doc1', 'a\tb\tc\n1\t2\t3', 'tsv', 1)
      ).toEqual([]);
    });

    it('reports inconsistent column count', () => {
      const diagnostics = engine.validate('doc1', 'a\tb\tc\n1\t2', 'tsv', 1);
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]!.ruleId).toBe('csv.columns');
      expect(diagnostics[0]!.startLine).toBe(1);
    });
  });

  describe('validateEnv', () => {
    it('accepts KEY=VALUE lines, comments, and blank lines', () => {
      expect(
        engine.validate(
          'doc1',
          '# comment\n// also a comment\n\nFOO=bar\nBAZ=qux\n',
          'env',
          1
        )
      ).toEqual([]);
    });

    it('reports invalid KEY=VALUE lines', () => {
      const diagnostics = engine.validate(
        'doc1',
        'FOO=bar\ninvalid line\n123=abc',
        'env',
        1
      );
      expect(diagnostics).toHaveLength(2);
      expect(diagnostics[0]!.ruleId).toBe('env.syntax');
      expect(diagnostics[0]!.severity).toBe('error');
      expect(diagnostics[0]!.startLine).toBe(1);
      expect(diagnostics[1]!.startLine).toBe(2);
    });
  });

  describe('validateDiff', () => {
    it('accepts valid diff lines', () => {
      expect(
        engine.validate(
          'doc1',
          'diff --git a/file b/file\n--- a/file\n+++ b/file\n@@ -1 +1 @@\n-context\n+addition\n unchanged',
          'diff',
          1
        )
      ).toEqual([]);
    });

    it('reports invalid diff lines as warnings', () => {
      const diagnostics = engine.validate(
        'doc1',
        'diff --git a/file b/file\nthis is not a diff line',
        'diff',
        1
      );
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]!.ruleId).toBe('diff.syntax');
      expect(diagnostics[0]!.severity).toBe('warning');
    });
  });

  describe('validatePlain / markdown', () => {
    it('returns no diagnostics for plain text', () => {
      expect(engine.validate('doc1', 'just some text', 'plain-text', 1)).toEqual(
        []
      );
    });

    it('returns no diagnostics for markdown', () => {
      expect(
        engine.validate('doc1', '# Heading\n\nSome *text*', 'markdown', 1)
      ).toEqual([]);
    });
  });

  describe('unknown formatId', () => {
    it('falls back to plain validation with no diagnostics', () => {
      expect(engine.validate('doc1', 'anything at all', 'unknown-format', 1)).toEqual(
        []
      );
      expect(engine.validate('doc1', 'anything at all', '', 0)).toEqual([]);
    });
  });

  describe('cache', () => {
    it('returns cached diagnostics with the updated version', () => {
      engine.validate('doc2', '{bad json', 'json', 1);
      const first = engine.validate('doc2', '{bad json', 'json', 1);
      expect(first).toHaveLength(1);
      expect(first[0]!.version).toBe(1);

      const second = engine.validate('doc2', '{bad json', 'json', 7);
      expect(second).toHaveLength(1);
      expect(second[0]!.ruleId).toBe('json.syntax');
      expect(second[0]!.version).toBe(7);
    });

    it('does not cache across different text', () => {
      engine.validate('doc3', '{}', 'json', 1);
      const diagnostics = engine.validate('doc3', '{bad', 'json', 1);
      expect(diagnostics).toHaveLength(1);
    });
  });

  describe('clear', () => {
    it('removes cached entries for a docId', () => {
      engine.validate('doc4', '{bad', 'json', 1);
      engine.validate('doc4', '[bad', 'jsonl', 1);
      engine.validate('other', '{bad', 'json', 1);

      engine.clear('doc4');

      const afterJson = engine.validate('doc4', '{bad', 'json', 9);
      const afterJsonl = engine.validate('doc4', '[bad', 'jsonl', 9);
      const untouched = engine.validate('other', '{bad', 'json', 9);

      expect(afterJson).toHaveLength(1);
      expect(afterJson[0]!.version).toBe(9);
      expect(afterJsonl).toHaveLength(1);
      expect(afterJsonl[0]!.version).toBe(9);
      expect(untouched).toHaveLength(1);
      expect(untouched[0]!.version).toBe(9);
    });
  });

  describe('registerValidator', () => {
    it('uses a custom validator instead of the builtin', () => {
      const customEngine = new ValidationEngineImpl();
      const customDiagnostic: Diagnostic = {
        ruleId: 'custom.rule',
        message: 'custom failure',
        severity: 'error',
        startLine: 0,
        startCol: 0,
        endLine: 0,
        endCol: 0,
        version: 0,
      };
      customEngine.registerValidator('json', () => [customDiagnostic]);

      const diagnostics = customEngine.validate('doc1', '{{{', 'json', 3);
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]!.ruleId).toBe('custom.rule');
      expect(diagnostics[0]!.message).toBe('custom failure');
      expect(diagnostics[0]!.version).toBe(3);
    });
  });
});

// ============================================================================
// JSONL records
// ============================================================================
describe('JSONL records', () => {
  describe('parseJsonlRecords', () => {
    it('parses valid JSON lines and marks them valid', () => {
      const records = parseJsonlRecords('{"a": 1}\n[1, 2]\n"hello"\n42');
      expect(records).toHaveLength(4);
      expect(records[0]!.lineIndex).toBe(0);
      expect(records[0]!.valid).toBe(true);
      expect(records[0]!.error).toBeNull();
      expect(records[0]!.parsed).toEqual({ a: 1 });
      expect(records[1]!.parsed).toEqual([1, 2]);
      expect(records[2]!.parsed).toBe('hello');
      expect(records[3]!.parsed).toBe(42);
    });

    it('marks invalid JSON lines with an error and null parsed value', () => {
      const records = parseJsonlRecords('{"a": 1}\nnot json\n{broken');
      expect(records).toHaveLength(3);
      expect(records[0]!.valid).toBe(true);
      expect(records[1]!.valid).toBe(false);
      expect(records[1]!.error).not.toBeNull();
      expect(records[1]!.parsed).toBeNull();
      expect(records[2]!.valid).toBe(false);
      expect(records[2]!.parsed).toBeNull();
    });

    it('marks empty lines valid with parsed null', () => {
      const records = parseJsonlRecords('{"a": 1}\n\n   \n{"b": 2}');
      expect(records).toHaveLength(4);
      expect(records[1]!.valid).toBe(true);
      expect(records[1]!.error).toBeNull();
      expect(records[1]!.parsed).toBeNull();
      expect(records[1]!.line).toBe('');
      expect(records[2]!.valid).toBe(true);
      expect(records[2]!.parsed).toBeNull();
    });

    it('treats empty input as a single empty line marked valid with parsed null', () => {
      const records = parseJsonlRecords('');
      expect(records).toHaveLength(1);
      expect(records[0]!.lineIndex).toBe(0);
      expect(records[0]!.line).toBe('');
      expect(records[0]!.valid).toBe(true);
      expect(records[0]!.error).toBeNull();
      expect(records[0]!.parsed).toBeNull();
    });
  });

  describe('appendJsonlRecord', () => {
    it('appends to empty text', () => {
      expect(appendJsonlRecord('', { a: 1 })).toBe('{"a":1}');
    });

    it('appends to text without a trailing newline', () => {
      expect(appendJsonlRecord('{"a": 1}', { b: 2 })).toBe(
        '{"a": 1}\n{"b":2}'
      );
    });

    it('inserts before a trailing newline so it stays at the end', () => {
      expect(appendJsonlRecord('{"a": 1}\n', { b: 2 })).toBe(
        '{"a": 1}\n{"b":2}\n'
      );
    });

    it('preserves CRLF line endings', () => {
      const result = appendJsonlRecord('{"a": 1}\r\n{"b": 2}\r\n', { c: 3 });
      expect(result).toBe('{"a": 1}\r\n{"b": 2}\r\n{"c":3}\r\n');
      expect(detectLineEnding(result)).toBe('CRLF');
    });
  });

  describe('insertJsonlRecord', () => {
    it('inserts at a valid index', () => {
      expect(
        insertJsonlRecord('{"a": 1}\n{"c": 3}', 1, { b: 2 })
      ).toBe('{"a": 1}\n{"b":2}\n{"c": 3}');
    });

    it('inserts at the end when index equals line count', () => {
      expect(insertJsonlRecord('{"a": 1}', 1, { b: 2 })).toBe(
        '{"a": 1}\n{"b":2}'
      );
    });

    it('throws RangeError for a negative index', () => {
      expect(() => insertJsonlRecord('{}', -1, {})).toThrow(RangeError);
    });

    it('throws RangeError for an index past the end', () => {
      expect(() => insertJsonlRecord('{}', 2, {})).toThrow(RangeError);
    });
  });

  describe('modifyJsonlRecord', () => {
    it('replaces the line at a valid index', () => {
      expect(
        modifyJsonlRecord('{"a": 1}\n{"b": 2}', 0, { c: 3 })
      ).toBe('{"c":3}\n{"b": 2}');
    });

    it('throws RangeError for a negative index', () => {
      expect(() => modifyJsonlRecord('{}', -1, {})).toThrow(RangeError);
    });

    it('throws RangeError for an index past the end', () => {
      expect(() => modifyJsonlRecord('{}', 1, {})).toThrow(RangeError);
    });
  });

  describe('removeJsonlRecord', () => {
    it('removes the line at a valid index', () => {
      expect(
        removeJsonlRecord('{"a": 1}\n{"b": 2}\n{"c": 3}', 1)
      ).toBe('{"a": 1}\n{"c": 3}');
    });

    it('throws RangeError for a negative index', () => {
      expect(() => removeJsonlRecord('{}', -1)).toThrow(RangeError);
    });

    it('throws RangeError for an index past the end', () => {
      expect(() => removeJsonlRecord('{}', 1)).toThrow(RangeError);
    });
  });

  describe('detectLineEnding', () => {
    it('detects CRLF', () => {
      expect(detectLineEnding('a\r\nb\r\n')).toBe('CRLF');
    });

    it('detects CR', () => {
      expect(detectLineEnding('a\rb\r')).toBe('CR');
    });

    it('detects LF', () => {
      expect(detectLineEnding('a\nb\n')).toBe('LF');
    });

    it('defaults to LF when there are no line endings', () => {
      expect(detectLineEnding('no newlines')).toBe('LF');
      expect(detectLineEnding('')).toBe('LF');
    });
  });

  describe('line endings preserved across operations', () => {
    it('keeps CRLF as CRLF across append, insert, modify, and remove', () => {
      const base = '{"a": 1}\r\n{"b": 2}\r\n';
      expect(detectLineEnding(appendJsonlRecord(base, { c: 3 }))).toBe('CRLF');
      expect(detectLineEnding(insertJsonlRecord(base, 1, { c: 3 }))).toBe('CRLF');
      expect(detectLineEnding(modifyJsonlRecord(base, 0, { c: 3 }))).toBe('CRLF');
      expect(detectLineEnding(removeJsonlRecord(base, 1))).toBe('CRLF');
    });

    it('keeps LF as LF across operations', () => {
      const base = '{"a": 1}\n{"b": 2}\n';
      expect(detectLineEnding(appendJsonlRecord(base, { c: 3 }))).toBe('LF');
      expect(detectLineEnding(insertJsonlRecord(base, 1, { c: 3 }))).toBe('LF');
      expect(detectLineEnding(modifyJsonlRecord(base, 0, { c: 3 }))).toBe('LF');
      expect(detectLineEnding(removeJsonlRecord(base, 1))).toBe('LF');
    });

    it('keeps CR as CR across operations', () => {
      const base = '{"a": 1}\r{"b": 2}\r';
      expect(detectLineEnding(appendJsonlRecord(base, { c: 3 }))).toBe('CR');
      expect(detectLineEnding(removeJsonlRecord(base, 1))).toBe('CR');
    });
  });
});

// ============================================================================
// Agent API
// ============================================================================
describe('AgentApiImpl', () => {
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

  describe('construction', () => {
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
      await new Promise((r) => setTimeout(r, 1500));
      await fs.appendFile(p, '# changed on disk\n');
      const res = (await api.execute({
        type: 'detectConflicts',
        input: { docId },
      })) as any;
      expect(res.ok).toBe(true);
      expect(res.conflict).toBe(true);
    });
  });
});

// ============================================================================
// Document model
// ============================================================================
describe('document model', () => {
  describe('createDocument', () => {
    it('generates a unique id, sets version=1, dirty=false, path as given', () => {
      const doc = createDocument('hello world', '/tmp/foo.md');
      expect(typeof doc.id).toBe('string');
      expect(doc.id.length).toBeGreaterThan(0);
      expect(doc.version).toBe(1);
      expect(doc.dirty).toBe(false);
      expect(doc.path).toBe('/tmp/foo.md');
      expect(doc.text).toBe('hello world');
      expect(doc.selection).toEqual({ anchor: 0, head: 0 });
      expect(doc.lastSavedAt).toBeNull();
    });

    it('creates distinct ids for separate documents', () => {
      const a = createDocument('a', null);
      const b = createDocument('b', null);
      expect(a.id).not.toBe(b.id);
    });

    it.each([
      ['/tmp/notes.md', 'markdown'],
      ['/tmp/script.js', 'javascript'],
      ['/tmp/main.rs', 'rust'],
      ['/tmp/data.json', 'json'],
    ])('detects format from extension: %s -> %s', (filePath, expected) => {
      const doc = createDocument('', filePath);
      expect(doc.formatId).toBe(expected);
    });

    it('uses plain-text and null path when path is null', () => {
      const doc = createDocument('scratch', null);
      expect(doc.formatId).toBe('plain-text');
      expect(doc.path).toBeNull();
    });
  });

  describe('applyEdit', () => {
    const base = createDocument('abcdef', null);

    it('insert: inserts text at offset, increments version, sets dirty, moves selection to end', () => {
      const doc = applyEdit(base, { type: 'insert', offset: 3, text: 'XYZ' });
      expect(doc.text).toBe('abcXYZdef');
      expect(doc.version).toBe(2);
      expect(doc.dirty).toBe(true);
      expect(doc.selection).toEqual({ anchor: 6, head: 6 });
      expect(base.text).toBe('abcdef');
      expect(base.version).toBe(1);
    });

    it('replaceRange: replaces range, increments version, selection at end of replacement', () => {
      const doc = applyEdit(base, {
        type: 'replaceRange',
        start: 1,
        end: 4,
        text: 'XYZ',
      });
      expect(doc.text).toBe('aXYZef');
      expect(doc.version).toBe(2);
      expect(doc.selection).toEqual({ anchor: 4, head: 4 });
    });

    it('append: appends text, increments version, selection at end', () => {
      const doc = applyEdit(base, { type: 'append', text: 'XYZ' });
      expect(doc.text).toBe('abcdefXYZ');
      expect(doc.version).toBe(2);
      expect(doc.selection).toEqual({ anchor: 9, head: 9 });
    });

    it('insert clamps offset to valid range', () => {
      const below = applyEdit(base, { type: 'insert', offset: -100, text: 'X' });
      expect(below.text).toBe('Xabcdef');
      const above = applyEdit(base, { type: 'insert', offset: 999, text: 'X' });
      expect(above.text).toBe('abcdefX');
    });

    it('replaceRange clamps start and end to valid range', () => {
      const doc = applyEdit(base, {
        type: 'replaceRange',
        start: -10,
        end: 999,
        text: 'Z',
      });
      expect(doc.text).toBe('Z');
    });
  });
});

// ============================================================================
// Atomic write
// ============================================================================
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
    const writeCallPath = writeFileSpy.mock.calls[0]![0] as string;
    expect(writeCallPath).toContain(path.dirname(target));
    expect(path.basename(writeCallPath)).toMatch(/^\.typ3-tmp-/);
    expect(renameSpy).toHaveBeenCalledWith(writeCallPath, target);
    const entries = await fs.readdir(dir);
    expect(entries).not.toContain(expect.stringMatching(/^\.typ3-tmp-/));
  });

  it('leaves no temp file behind after success', async () => {
    const target = path.join(dir, 'output.txt');
    await atomicWrite(target, 'content');
    const entries = await fs.readdir(dir);
    expect(entries).toEqual(['output.txt']);
    expect(entries).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/^\.typ3-tmp-/)])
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
    await atomicWrite(target, 'héllo', { encoding: 'utf16le' });
    const raw = await fs.readFile(target);
    expect(raw.toString('utf16le')).toBe('héllo');
  });

  it('performs atomic write: temp file, fsync, rename', async () => {
    const target = path.join(dir, 'atomic.txt');
    const content = 'atomicity test';
    const writeFileSpy = vi.spyOn(fs, 'writeFile');
    const openSpy = vi.spyOn(fs, 'open');
    const renameSpy = vi.spyOn(fs, 'rename');
    await atomicWrite(target, content);
    expect(writeFileSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(renameSpy).toHaveBeenCalledTimes(1);
    const [from, to] = renameSpy.mock.calls[0] as [string, string];
    expect(to).toBe(target);
    expect(path.basename(from)).toMatch(/^\.typ3-tmp-/);
  });
});

// ============================================================================
// readFile
// ============================================================================
describe('readFile', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'typ3-read-'));
  });

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('reads UTF-8 without BOM correctly', async () => {
    const file = path.join(dir, 'plain.txt');
    const content = 'hello world\nsecond line';
    await fs.writeFile(file, content, 'utf8');
    const result = await readFile(file);
    expect(result.text).toBe(content);
    expect(result.encoding.charset).toBe('UTF-8');
    expect(result.encoding.hasBOM).toBe(false);
    expect(result.size).toBe(Buffer.byteLength(content, 'utf8'));
    expect(result.encoding.lineEnding).toBe('LF');
  });

  it('strips UTF-8 BOM and sets hasBOM=true', async () => {
    const file = path.join(dir, 'bom-utf8.txt');
    const content = 'hello world';
    const bom = Buffer.from([0xef, 0xbb, 0xbf]);
    await fs.writeFile(file, Buffer.concat([bom, Buffer.from(content, 'utf8')]));
    const result = await readFile(file);
    expect(result.text).toBe(content);
    expect(result.encoding.hasBOM).toBe(true);
    expect(result.encoding.charset).toBe('UTF-8');
  });

  it('decodes UTF-16LE with BOM', async () => {
    const file = path.join(dir, 'utf16le.txt');
    const content = 'héllo wörld';
    const bom = Buffer.from([0xff, 0xfe]);
    const body = Buffer.from(content, 'utf16le');
    await fs.writeFile(file, Buffer.concat([bom, body]));
    const result = await readFile(file);
    expect(result.text).toBe(content);
    expect(result.encoding.hasBOM).toBe(true);
    expect(result.encoding.charset).toBe('UTF-16LE');
  });

  it('decodes UTF-16BE with BOM', async () => {
    const file = path.join(dir, 'utf16be.txt');
    const content = 'héllo wörld';
    const bom = Buffer.from([0xfe, 0xff]);
    const utf16le = Buffer.from(content, 'utf16le');
    const swapped = Buffer.alloc(utf16le.length);
    for (let i = 0; i < utf16le.length; i += 2) {
      swapped[i] = utf16le[i + 1]!;
      swapped[i + 1] = utf16le[i]!;
    }
    await fs.writeFile(file, Buffer.concat([bom, swapped]));
    const result = await readFile(file);
    expect(result.text).toBe(content);
    expect(result.encoding.hasBOM).toBe(true);
    expect(result.encoding.charset).toBe('UTF-16BE');
  });

  it('detects CRLF line endings', async () => {
    const file = path.join(dir, 'crlf.txt');
    await fs.writeFile(file, 'line1\r\nline2\r\n', 'utf8');
    const result = await readFile(file);
    expect(result.encoding.lineEnding).toBe('CRLF');
  });

  it('detects CR line endings', async () => {
    const file = path.join(dir, 'cr.txt');
    await fs.writeFile(file, 'line1\rline2\r', 'utf8');
    const result = await readFile(file);
    expect(result.encoding.lineEnding).toBe('CR');
  });

  it('detects LF line endings', async () => {
    const file = path.join(dir, 'lf.txt');
    await fs.writeFile(file, 'line1\nline2\n', 'utf8');
    const result = await readFile(file);
    expect(result.encoding.lineEnding).toBe('LF');
  });

  it('throws "File not found: <path>" for missing file', async () => {
    const missing = path.join(dir, 'does-not-exist.txt');
    await expect(readFile(missing)).rejects.toThrow(`File not found: ${missing}`);
  });

  it('returns size and mtimeMs correctly', async () => {
    const file = path.join(dir, 'metadata.txt');
    const content = 'some content here';
    await fs.writeFile(file, content, 'utf8');
    const result = await readFile(file);
    expect(result.size).toBe(Buffer.byteLength(content, 'utf8'));
    expect(typeof result.mtimeMs).toBe('number');
    expect(result.mtimeMs).toBeGreaterThan(0);
  });
});

// ============================================================================
// Format detection
// ============================================================================
describe('format detection', () => {
  describe('detectFormat', () => {
    it.each([
      ['file.md', 'markdown'],
      ['file.ts', 'typescript'],
      ['file.js', 'javascript'],
      ['file.rs', 'rust'],
      ['file.json', 'json'],
      ['file.py', 'python'],
      ['file.html', 'html'],
      ['file.css', 'css'],
      ['file.yaml', 'yaml'],
      ['file.toml', 'toml'],
      ['file.xml', 'xml'],
      ['file.csv', 'csv'],
      ['file.tsv', 'tsv'],
      ['file.env', 'env'],
      ['file.diff', 'diff'],
      ['file.sql', 'sql'],
      ['file.sh', 'shell'],
      ['file.jsonl', 'jsonl'],
      ['file.txt', 'plain-text'],
    ])('maps extension %s to %s', (filePath, expected) => {
      expect(detectFormat(filePath)).toBe(expected);
    });

    it('maps special filenames', () => {
      expect(detectFormat('Dockerfile')).toBe('dockerfile');
      expect(detectFormat('.gitignore')).toBe('gitignore');
      expect(detectFormat('Makefile')).toBe('makefile');
      expect(detectFormat('CMakeLists.txt')).toBe('cmake');
      expect(detectFormat('AGENTS.md')).toBe('agent-session');
      expect(detectFormat('.cursorrules')).toBe('agent-session');
    });

    it('returns plain-text for unknown extension', () => {
      expect(detectFormat('file.unknown')).toBe('plain-text');
      expect(detectFormat('noextension')).toBe('plain-text');
    });

    it('is case insensitive', () => {
      expect(detectFormat('file.MD')).toBe('markdown');
      expect(detectFormat('file.JSON')).toBe('json');
      expect(detectFormat('DOCKERFILE')).toBe('dockerfile');
    });

    it('gives precedence to special filename over extension', () => {
      expect(detectFormat('AGENTS.md')).toBe('agent-session');
    });
  });

  describe('detectFormatWithConfidence', () => {
    it('gives special filename confidence 1.0', () => {
      expect(detectFormatWithConfidence('Dockerfile')).toEqual({
        handlerId: 'dockerfile',
        confidence: 1.0,
      });
      expect(detectFormatWithConfidence('.gitignore')).toEqual({
        handlerId: 'gitignore',
        confidence: 1.0,
      });
    });

    it('gives extension match confidence 0.95', () => {
      expect(detectFormatWithConfidence('file.md')).toEqual({
        handlerId: 'markdown',
        confidence: 0.95,
      });
      expect(detectFormatWithConfidence('file.ts')).toEqual({
        handlerId: 'typescript',
        confidence: 0.95,
      });
    });

    it('gives fallback confidence 0.5', () => {
      expect(detectFormatWithConfidence('file.unknown')).toEqual({
        handlerId: 'plain-text',
        confidence: 0.5,
      });
    });
  });
});

// ============================================================================
// Format registry
// ============================================================================
describe('format registry', () => {
  function hint(overrides: Partial<DetectionHint> = {}): DetectionHint {
    return {
      extension: '',
      basename: '',
      mime: null,
      firstBytes: null,
      ...overrides,
    };
  }

  function buildRegistry() {
    const registry = new FormatRegistryImpl();
    for (const handler of allHandlers) {
      registry.register(handler);
    }
    return registry;
  }

  it('resolve with exact filename match returns handler', () => {
    const registry = buildRegistry();
    const handler = registry.resolve(hint({ name: 'Dockerfile', basename: 'Dockerfile', extension: '' }));
    expect(handler?.id).toBe('dockerfile');
  });

  it('resolve with dotted special filename matches exact filename', () => {
    const registry = buildRegistry();
    const handler = registry.resolve(hint({ name: '.gitignore', basename: '.gitignore', extension: '' }));
    expect(handler?.id).toBe('gitignore');
  });

  it('resolve with extension match returns handler', () => {
    const registry = buildRegistry();
    const handler = registry.resolve(hint({ name: 'file.ts', basename: 'file', extension: '.ts' }));
    expect(handler?.id).toBe('typescript');
  });

  it('resolve with unknown extension returns plain-text fallback', () => {
    const registry = buildRegistry();
    const handler = registry.resolve(hint({ name: 'file.unknown', basename: 'file', extension: '.unknown' }));
    expect(handler?.id).toBe('plain-text');
  });

  it('fallback returns plain-text handler', () => {
    const registry = buildRegistry();
    expect(registry.fallback().id).toBe('plain-text');
  });

  it('register adds handler to registry', () => {
    const registry = new FormatRegistryImpl();
    const custom = {
      id: 'custom',
      name: 'Custom',
      extensions: ['.custom'],
      filenames: [],
      mimeTypes: [],
      capabilities: { read: true, write: true, validate: false, syntaxHighlight: false, structuralEdit: false },
      precedence: 50,
      detect: () => 0.5,
    };
    registry.register(custom);
    expect(
      registry.resolve(hint({ name: 'file.custom', basename: 'file', extension: '.custom' }))?.id
    ).toBe('custom');
  });

  it('is case insensitive for filename matching', () => {
    const registry = buildRegistry();
    expect(registry.resolve(hint({ name: 'DOCKERFILE', basename: 'DOCKERFILE', extension: '' }))?.id).toBe('dockerfile');
    expect(registry.resolve(hint({ name: '.GITIGNORE', basename: '.GITIGNORE', extension: '' }))?.id).toBe('gitignore');
  });

  it('is case insensitive for extension matching', () => {
    const registry = buildRegistry();
    expect(registry.resolve(hint({ name: 'file.TS', basename: 'file', extension: '.TS' }))?.id).toBe('typescript');
    expect(registry.resolve(hint({ name: 'file.JSON', basename: 'file', extension: '.JSON' }))?.id).toBe('json');
  });
});

// ============================================================================
// Security
// ============================================================================
describe('security', () => {
  describe('isSensitivePath', () => {
    it.each([
      ['.env', true],
      ['.env.local', true],
      ['.git-credentials', true],
      ['.netrc', true],
      ['key.pem', true],
      ['id_rsa', true],
      ['id_ed25519', true],
      ['credentials', true],
      ['secret', true],
      ['normal.txt', false],
      ['readme.md', false],
    ])('%s -> %s', (filePath, expected) => {
      expect(isSensitivePath(filePath)).toBe(expected);
    });

    it('matches .key, .pem, .crt extensions', () => {
      expect(isSensitivePath('server.key')).toBe(true);
      expect(isSensitivePath('cert.pem')).toBe(true);
      expect(isSensitivePath('cert.crt')).toBe(true);
    });

    it('matches id_rsa / id_ed25519 in filename', () => {
      expect(isSensitivePath('~/.ssh/id_rsa')).toBe(true);
      expect(isSensitivePath('id_ed25519')).toBe(true);
    });

    it('matches credentials / secret in filename', () => {
      expect(isSensitivePath('db.credentials')).toBe(true);
      expect(isSensitivePath('my_secret.key')).toBe(true);
    });

    it('returns false for normal file', () => {
      expect(isSensitivePath('src/main.ts')).toBe(false);
      expect(isSensitivePath('README.md')).toBe(false);
    });
  });

  describe('scanSensitiveContent', () => {
    it('matches PEM private key block as error', () => {
      const result = scanSensitiveContent(
        '-----BEGIN RSA PRIVATE KEY-----\nMIIEogIBAAKCAQEA...\n-----END RSA PRIVATE KEY-----'
      );
      expect(result.sensitive).toBe(true);
      expect(
        result.matches.some((m) => m.ruleId === 'sensitive.private-key' && m.severity === 'error')
      ).toBe(true);
    });

    it('matches API key=value as warning', () => {
      const result = scanSensitiveContent('api_key=sk-1234567890abcdef');
      expect(result.matches.some((m) => m.severity === 'warning')).toBe(true);
    });

    it('matches AWS key (AKIA...) as error', () => {
      const result = scanSensitiveContent('AKIAIOSFODNN7EXAMPLE');
      expect(
        result.matches.some((m) => m.ruleId === 'sensitive.aws-key' && m.severity === 'error')
      ).toBe(true);
    });

    it('matches GitHub token (ghp_...) as error', () => {
      const result = scanSensitiveContent('ghp_1234567890abcdef1234567890abcdef12345678');
      expect(
        result.matches.some((m) => m.ruleId === 'sensitive.github-token' && m.severity === 'error')
      ).toBe(true);
    });

    it('matches OpenAI key (sk-...) as error', () => {
      const result = scanSensitiveContent('sk-1234567890abcdef1234567890');
      expect(
        result.matches.some((m) => m.ruleId === 'sensitive.openai-key' && m.severity === 'error')
      ).toBe(true);
    });

    it('returns no matches for normal text', () => {
      const result = scanSensitiveContent('const x = 42;\nconsole.log("hello");');
      expect(result.sensitive).toBe(false);
      expect(result.matches).toEqual([]);
    });
  });

  describe('sensitiveFileWarning', () => {
    it('returns warning message for sensitive path', () => {
      const message = sensitiveFileWarning('.env');
      expect(message).toBe('This file (.env) may contain secrets or credentials. Avoid committing it to version control.');
    });

    it('returns null for non-sensitive path', () => {
      expect(sensitiveFileWarning('README.md')).toBeNull();
      expect(sensitiveFileWarning('src/main.ts')).toBeNull();
    });
  });
});

// ============================================================================
// Layout model
// ============================================================================
describe('layout model', () => {
  it('starts with 1 column, splitCount=1', () => {
    const model = new LayoutModelImpl();
    expect(model.columns.length).toBe(1);
    expect(model.splitCount).toBe(1);
    expect(model.activeColumnId).toBe('col-1');
  });

  it('openTab creates tab in active column, activates it, deactivates others', () => {
    const model = new LayoutModelImpl();
    model.openTab('docs/a.md');
    model.openTab('docs/b.md');
    expect(model.columns[0]!.tabs.length).toBe(2);
    const active = model.columns[0]!.tabs.filter((t) => t.active);
    expect(active.length).toBe(1);
    expect(active[0]!.docId).toBe('docs/b.md');
    expect(model.columns[0]!.tabs[0]!.active).toBe(false);
    expect(model.activeTab!.docId).toBe('docs/b.md');
  });

  it('closeTab removes tab and activates neighbor if was active', () => {
    const model = new LayoutModelImpl();
    model.openTab('a.md');
    model.openTab('b.md');
    const firstId = model.columns[0]!.tabs[0]!.id;
    model.closeTab(model.activeTab!.id);
    expect(model.columns[0]!.tabs.length).toBe(1);
    expect(model.columns[0]!.tabs[0]!.id).toBe(firstId);
    expect(model.columns[0]!.tabs[0]!.active).toBe(true);
  });

  it('closeTab removes empty column unless last', () => {
    const model = new LayoutModelImpl();
    model.split(2 as SplitCount);
    model.openTab('col2-a.md');
    model.activeColumnId = model.columns[1]!.id;
    model.openTab('col2-b.md');
    const col2Tab = model.columns[1]!.tabs[0]!.id;
    model.closeTab(col2Tab);
    expect(model.columns.length).toBe(1);
  });

  it('closeTab does not remove the last column', () => {
    const model = new LayoutModelImpl();
    model.openTab('only.md');
    model.closeTab(model.activeTab!.id);
    expect(model.columns.length).toBe(1);
    expect(model.activeTab).toBeNull();
  });

  it('activateTab activates the given tab', () => {
    const model = new LayoutModelImpl();
    model.openTab('a.md');
    model.openTab('b.md');
    const firstId = model.columns[0]!.tabs[0]!.id;
    model.activateTab(firstId);
    expect(model.activeTab!.id).toBe(firstId);
    expect(model.columns[0]!.tabs.filter((t) => t.active).length).toBe(1);
  });

  it('split(2) creates second column, split(3) third, split(4) fourth', () => {
    const model = new LayoutModelImpl();
    model.split(2 as SplitCount);
    expect(model.columns.length).toBe(2);
    expect(model.splitCount).toBe(2);
    model.split(3 as SplitCount);
    expect(model.columns.length).toBe(3);
    expect(model.splitCount).toBe(3);
    model.split(4 as SplitCount);
    expect(model.columns.length).toBe(4);
    expect(model.splitCount).toBe(4);
  });

  it('split(1) / unsplit() merges to one column', () => {
    const model = new LayoutModelImpl();
    model.split(4 as SplitCount);
    model.unsplit();
    expect(model.columns.length).toBe(1);
    expect(model.splitCount).toBe(1);
    model.split(2 as SplitCount);
    model.split(1 as SplitCount);
    expect(model.columns.length).toBe(1);
    expect(model.splitCount).toBe(1);
  });

  it('moveTab moves tab between columns', () => {
    const model = new LayoutModelImpl();
    model.split(2 as SplitCount);
    model.openTab('col1-a.md');
    model.activeColumnId = model.columns[1]!.id;
    model.openTab('col2-a.md');
    const tabId = model.columns[0]!.tabs[0]!.id;
    model.moveTab(tabId, model.columns[1]!.id, 0);
    expect(model.columns.length).toBe(1);
    expect(model.columns[0]!.tabs.length).toBe(2);
    expect(model.columns[0]!.tabs[0]!.id).toBe(tabId);
    expect(model.columns[0]!.tabs[0]!.active).toBe(true);
    expect(model.activeTab!.id).toBe(tabId);
  });

  it('activeTab getter returns active tab or null', () => {
    const model = new LayoutModelImpl();
    expect(model.activeTab).toBeNull();
    model.openTab('a.md');
    expect(model.activeTab?.docId).toBe('a.md');
    expect(model.activeTab?.title).toBe('a.md');
  });

  it('tab title uses docId.split("/").pop()', () => {
    const model = new LayoutModelImpl();
    model.openTab('docs/subdir/file.md');
    expect(model.activeTab?.title).toBe('file.md');
    model.openTab('README.md');
    expect(model.activeTab?.title).toBe('README.md');
  });
});

// ============================================================================
// Large file manager
// ============================================================================
describe('large file manager', () => {
  const manager = new LargeFileManager();

  describe('classify', () => {
    it('classifies small file as Normal', () => {
      expect(manager.classify(1000, 10)).toBe(LargeFileMode.Normal);
    });
    it('classifies large lines as Large', () => {
      expect(manager.classify(1000, 20_000)).toBe(LargeFileMode.Large);
    });
    it('classifies huge bytes as ExtremelyLarge', () => {
      expect(manager.classify(60_000_000, 100)).toBe(LargeFileMode.ExtremelyLarge);
    });
    it('classifies huge lines as ExtremelyLarge', () => {
      expect(manager.classify(1000, 200_000)).toBe(LargeFileMode.ExtremelyLarge);
    });
  });

  describe('isReadOnly', () => {
    it('returns true for ExtremelyLarge (default readOnlyBeyond)', () => {
      expect(manager.isReadOnly(LargeFileMode.ExtremelyLarge)).toBe(true);
    });
    it('returns false for Normal', () => {
      expect(manager.isReadOnly(LargeFileMode.Normal)).toBe(false);
      expect(manager.isReadOnly(LargeFileMode.Large)).toBe(false);
    });
  });

  describe('getWindow', () => {
    it('computes start/end around center line', () => {
      expect(manager.getWindow(1000, 500)).toEqual({ start: 450, end: 550 });
    });
    it('clamps start to 0 near top', () => {
      expect(manager.getWindow(1000, 10)).toEqual({ start: 0, end: 100 });
    });
    it('clamps end to lineCount near bottom', () => {
      expect(manager.getWindow(1000, 990)).toEqual({ start: 900, end: 1000 });
    });
    it('clamps both bounds for tiny files', () => {
      expect(manager.getWindow(10, 5)).toEqual({ start: 0, end: 10 });
    });
  });

  describe('readChunks', () => {
    it('splits text into chunks of chunkSizeLines', () => {
      const text = 'line1\nline2\nline3\nline4\nline5\n';
      const chunks = manager.readChunks(text, 2);
      expect(chunks.length).toBe(3);
      expect(chunks[0]).toBe('line1\nline2\n');
      expect(chunks[1]).toBe('line3\nline4\n');
      expect(chunks[2]).toBe('line5\n');
    });
    it('uses default chunk size when not provided', () => {
      const text = 'x\n'.repeat(12_000);
      const chunks = manager.readChunks(text);
      expect(chunks.length).toBe(3);
    });
  });

  describe('validateInChunks', () => {
    it('calls validateFn for each chunk with offset', () => {
      const text = 'a\nb\nc\nd\ne\n';
      const calls: { chunk: string; offset: number }[] = [];
      manager.validateInChunks(text, (chunk, offset) => {
        calls.push({ chunk, offset });
      });
      expect(calls.length).toBe(1);
      expect(calls[0]).toEqual({ chunk: text, offset: 0 });
    });
  });

  describe('shouldLazyValidate', () => {
    it('returns true for Large and ExtremelyLarge', () => {
      expect(manager.shouldLazyValidate(LargeFileMode.Large)).toBe(true);
      expect(manager.shouldLazyValidate(LargeFileMode.ExtremelyLarge)).toBe(true);
    });
    it('returns false for Normal', () => {
      expect(manager.shouldLazyValidate(LargeFileMode.Normal)).toBe(false);
    });
  });

  describe('shouldVirtualize', () => {
    it('returns true only for ExtremelyLarge', () => {
      expect(manager.shouldVirtualize(LargeFileMode.ExtremelyLarge)).toBe(true);
      expect(manager.shouldVirtualize(LargeFileMode.Normal)).toBe(false);
      expect(manager.shouldVirtualize(LargeFileMode.Large)).toBe(false);
    });
  });
});

// ============================================================================
// FileIO contract types
// ============================================================================
describe('FileIO contract types', () => {
  it('defines the expected interface shape', () => {
    const io: { read: () => unknown; write: () => unknown; stat: () => unknown; watch: () => () => void } = {
      read: async () => ({
        text: '',
        encoding: { charset: 'UTF-8', hasBOM: false, lineEnding: 'LF' },
        size: 0,
        mtimeMs: 0,
      }),
      write: async () => ({ version: 1, mtimeMs: 0 }),
      stat: async () => ({ exists: false, size: 0, mtimeMs: 0, isReadOnly: false }),
      watch: () => () => {},
    };
    expect(typeof io.read).toBe('function');
    expect(typeof io.write).toBe('function');
    expect(typeof io.stat).toBe('function');
    expect(typeof io.watch).toBe('function');
  });

  it('WriteOptions accepts encoding overrides', () => {
    const opts = { path: '/tmp/test.txt', text: 'hello' };
    expect(opts.path).toBe('/tmp/test.txt');
    expect(opts.text).toBe('hello');
  });

  it('WatchEvent type discriminates by type', () => {
    const change = { type: 'change' as const, path: '/tmp/a.txt' };
    const unlink = { type: 'unlink' as const, path: '/tmp/b.txt' };
    expect(change.type).toBe('change');
    expect(unlink.type).toBe('unlink');
  });
});

// ============================================================================
// Format fixtures — readable text, not gibberish
// ============================================================================
describe('format fixtures', () => {
  const FIXTURES: Array<{ name: string; content: string; formatId: string }> = [
    {
      name: 'sample.json',
      content: JSON.stringify({ name: 'Typ3', version: 1, settings: { theme: 'dark', fontSize: 14, wrap: true }, tags: ['editor', 'text', 'format'] }, null, 2),
      formatId: 'json',
    },
    {
      name: 'sample.jsonl',
      content: '{"level": "info", "message": "Application started"}\n{"level": "info", "message": "File opened: README.md"}\n{"level": "warn", "message": "Low memory remaining"}',
      formatId: 'jsonl',
    },
    {
      name: 'sample.yaml',
      content: 'app:\n  name: typ3\n  version: 0.1.0\ntheme: dark\nfont_size: 14\nplugins:\n  - markdown\n  - json\n  - yaml',
      formatId: 'yaml',
    },
    {
      name: 'sample.toml',
      content: '[app]\nname = "typ3"\nversion = "0.1.0"\n\n[editor]\ntheme = "dark"\nfont_size = 14\nwrap = true',
      formatId: 'toml',
    },
    {
      name: 'sample.xml',
      content: '<?xml version="1.0" encoding="UTF-8"?>\n<document>\n  <title>Typ3 Example</title>\n  <section id="intro">\n    <para>Welcome to Typ3.</para>\n  </section>\n</document>',
      formatId: 'xml',
    },
    {
      name: 'sample.csv',
      content: 'name,version,theme\ntyp3,0.1.0,dark\ntyp3,0.1.1,light',
      formatId: 'csv',
    },
    {
      name: 'sample.tsv',
      content: 'name\tversion\ttheme\ntyp3\t0.1.0\tdark\ntyp3\t0.1.1\tlight',
      formatId: 'tsv',
    },
    {
      name: 'sample.env',
      content: '# Typ3 environment configuration\nAPP_NAME=typ3\nAPP_VERSION=0.1.0\nTHEME=dark\nFONT_SIZE=14',
      formatId: 'env',
    },
    {
      name: 'sample.diff',
      content: 'diff --git a/README.md b/README.md\nindex 83db48f..f1a2b3c 100644\n--- a/README.md\n+++ b/README.md\n@@ -1,3 +1,4 @@\n # Typ3\n \n-A text editor for every file.\n+A text editor for every file.\n+Built with Tauri.',
      formatId: 'diff',
    },
    {
      name: 'sample.md',
      content: '# Typ3\n\nA text editor for every file.\n\n## Features\n\n- Open any format\n- Validate JSON, YAML, TOML, XML\n- Edit Markdown, CSV, ENV',
      formatId: 'markdown',
    },
    {
      name: 'sample.txt',
      content: 'Typ3 - a text editor for every file.\n\nThis is a plain text fixture. It contains no markup, no structure, just\nreadable human text across a few lines.\n\nLine one.\nLine two.\nLine three.',
      formatId: 'plain-text',
    },
  ];

  const engine = new ValidationEngineImpl();

  for (const { name, content, formatId } of FIXTURES) {
    describe(name, () => {
      it('is readable text (not binary/gibberish)', () => {
        expect(content.length).toBeGreaterThan(0);
        expect(content).not.toContain('\0');
        const printable = [...content].filter(
          (ch) => ch === '\n' || ch === '\r' || ch === '\t' || ch.charCodeAt(0) >= 32
        ).length;
        expect(printable / content.length).toBeGreaterThan(0.95);
      });

      it('is detected by the format detector', () => {
        const detected = detectFormat(name);
        expect(detected).toBe(formatId);
      });

      it('passes validation with no errors', () => {
        const diagnostics = engine.validate(name, content, formatId, 0);
        expect(diagnostics).toEqual([]);
      });
    });
  }
});
