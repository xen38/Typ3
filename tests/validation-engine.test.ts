import { describe, expect, it } from 'vitest';
import { ValidationEngineImpl } from '@/validation/engine';

const engine = new ValidationEngineImpl();

function diags(text: string, formatId: string, docId = 'doc1') {
  return engine.validate(docId, text, formatId);
}

describe('validation engine', () => {
  describe('JSON family', () => {
    it('json accepts valid JSON', () => {
      expect(diags('{"a": 1}', 'json')).toEqual([]);
    });

    it('json rejects trailing comma', () => {
      const d = diags('{"a": 1,}', 'json');
      expect(d).toHaveLength(1);
      expect(d[0]!.ruleId).toBe('json.syntax');
      expect(d[0]!.severity).toBe('error');
    });

    it('jsonc strips line and block comments', () => {
      expect(diags('{"a": 1 // c\n/* b */}', 'jsonc')).toEqual([]);
    });

    it('jsonc still reports real syntax errors after comment strip', () => {
      const d = diags('{"a": 1,}', 'jsonc');
      expect(d).toHaveLength(1);
      expect(d[0]!.ruleId).toBe('json.syntax');
    });

    it('json5 accepts trailing comma and comments', () => {
      expect(diags('{"a": 1, // c\n}', 'json5')).toEqual([]);
    });

    it('jsonl reports one diagnostic per invalid line', () => {
      const d = diags('{"a": 1}\n{bad\n{"c": 3}', 'jsonl');
      expect(d).toHaveLength(1);
      expect(d[0]!.ruleId).toBe('jsonl.line');
      expect(d[0]!.startLine).toBe(1);
    });

    it('jsonl skips blank lines', () => {
      expect(diags('{"a": 1}\n\n{"c": 3}', 'jsonl')).toEqual([]);
    });
  });

  describe('INI / SQL / HTML / CSS', () => {
    it('ini accepts sections and key=value', () => {
      expect(
        diags('[section]\nkey = value\n; comment\n# other', 'ini')
      ).toEqual([]);
    });

    it('ini rejects invalid lines', () => {
      const d = diags('[section]\nthis is not valid\nkey=value', 'ini');
      expect(d).toHaveLength(1);
      expect(d[0]!.ruleId).toBe('ini.syntax');
    });

    it('sql balances parentheses', () => {
      expect(diags('SELECT * FROM t WHERE (a = 1)', 'sql')).toEqual([]);
    });

    it('sql reports unmatched closing parenthesis', () => {
      const d = diags('SELECT * FROM t)', 'sql');
      expect(d).toHaveLength(1);
      expect(d[0]!.ruleId).toBe('sql.syntax');
    });

    it('sql reports unclosed parenthesis', () => {
      const d = diags('SELECT * FROM (t', 'sql');
      expect(d).toHaveLength(1);
      expect(d[0]!.ruleId).toBe('sql.syntax');
      expect(d[0]!.message).toBe('unclosed parenthesis');
    });

    it('html matches tags and ignores void elements', () => {
      expect(diags('<div><br/><p>text</p></div>', 'html')).toEqual([]);
    });

    it('html reports unmatched closing tag', () => {
      const d = diags('<div></span>', 'html');
      expect(d).toHaveLength(1);
      expect(d[0]!.ruleId).toBe('html.tag');
    });

    it('html reports unclosed tag', () => {
      const d = diags('<div><p>text', 'html');
      expect(d).toHaveLength(2);
      expect(d.every((x) => x!.ruleId === 'html.tag')).toBe(true);
    });

    it('css balances braces', () => {
      expect(diags('a { color: red; }', 'css')).toEqual([]);
    });

    it('css reports unbalanced brace', () => {
      const d = diags('a { color: red;', 'css');
      expect(d).toHaveLength(1);
      expect(d[0]!.ruleId).toBe('css.syntax');
    });
  });

  describe('CSV / TSV delimiter sniffing', () => {
    it('csv sniffs comma delimiter and checks column count', () => {
      expect(diags('a,b,c\n1,2,3', 'csv')).toEqual([]);
    });

    it('csv reports inconsistent column count', () => {
      const d = diags('a,b,c\n1,2', 'csv');
      expect(d).toHaveLength(1);
      expect(d[0]!.ruleId).toBe('csv.columns');
    });

    it('tsv sniffs tab delimiter and checks column count', () => {
      expect(diags('a\tb\tc\n1\t2\t3', 'tsv')).toEqual([]);
    });

    it('tsv reports inconsistent column count', () => {
      const d = diags('a\tb\tc\n1\t2', 'tsv');
      expect(d).toHaveLength(1);
      expect(d[0]!.ruleId).toBe('csv.columns');
    });
  });

  describe('registerValidator / clear / cache', () => {
    it('registerValidator overrides builtin for a formatId', () => {
      engine.registerValidator('csv', () => [
        {
          ruleId: 'custom',
          message: 'custom',
          severity: 'warning',
          startLine: 0,
          startCol: 0,
          endLine: 0,
          endCol: 0,
          version: 0,
        },
      ]);
      const d = diags('a,b\n1', 'csv', 'doc-custom');
      expect(d).toHaveLength(1);
      expect(d[0]!.ruleId).toBe('custom');
    });

    it('clear removes cached diagnostics for a docId', () => {
      engine.validate('doc-clear', '{"a": 1,}', 'json');
      expect(engine.validate('doc-clear', '{"a": 1,}', 'json')).toHaveLength(1);
      engine.clear('doc-clear');
      // After clear, re-validating runs the validator fresh (still 1 diagnostic).
      const d = engine.validate('doc-clear', '{"a": 1,}', 'json');
      expect(d).toHaveLength(1);
    });

    it('validate returns version on diagnostics', () => {
      const d = engine.validate('doc-ver', '{"a": 1,}', 'json', 5);
      expect(d[0]!.version).toBe(5);
    });
  });
});
