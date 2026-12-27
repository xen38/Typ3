import { describe, expect, it } from 'vitest';
import { ValidationEngineImpl } from './engine';
import type { Diagnostic } from './diagnostic';

describe('ValidationEngineImpl', () => {
  const engine = new ValidationEngineImpl();

  const errorAt = (diagnostics: Diagnostic[], line: number, col: number) =>
    diagnostics.some(
      (d) =>
        d.severity === 'error' &&
        d.startLine === line &&
        d.startCol === col
    );

  describe('validateJson', () => {
    it('returns no diagnostics for valid JSON', () => {
      const diagnostics = engine.validate('doc1', '{"a": 1}', 'json', 1);
      expect(diagnostics).toEqual([]);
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
      expect(engine.validate('doc1', 'just some text', 'plain-text', 1)).toEqual([]);
    });

    it('returns no diagnostics for markdown', () => {
      expect(
        engine.validate('doc1', '# Heading\n\nSome *text*', 'markdown', 1)
      ).toEqual([]);
    });
  });

  describe('unknown formatId', () => {
    it('falls back to plain validation with no diagnostics', () => {
      expect(engine.validate('doc1', 'anything at all', 'unknown-format', 1)).toEqual([]);
      expect(engine.validate('doc1', 'anything at all', '', 'patch')).toEqual([]);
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
