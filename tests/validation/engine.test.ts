import { describe, expect, it } from 'vitest';
import { ValidationEngineImpl } from '../../src/validation/engine';

describe('ValidationEngineImpl', () => {
  it('returns no diagnostics for valid JSON', () => {
    const engine = new ValidationEngineImpl();
    const diagnostics = engine.validate('doc-1', '{"a": 1}', 'json');
    expect(diagnostics).toEqual([]);
  });

  it('produces one json.syntax diagnostic at the error location for invalid JSON', () => {
    const engine = new ValidationEngineImpl();
    const diagnostics = engine.validate('doc-1', '{1}', 'json');

    expect(diagnostics).toHaveLength(1);
    const diagnostic = diagnostics[0]!;
    expect(diagnostic.ruleId).toBe('json.syntax');
    expect(diagnostic.severity).toBe('error');
    expect(diagnostic.startLine).toBe(0);
    expect(diagnostic.startCol).toBe(1);
    expect(diagnostic.endLine).toBe(0);
    expect(diagnostic.endCol).toBe(2);
    expect(diagnostic.version).toBe(0);
  });

  it('reports the position from the JSON error message', () => {
    const engine = new ValidationEngineImpl();
    const diagnostics = engine.validate('doc-1', '{"a": 1', 'json');

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]!.ruleId).toBe('json.syntax');
    expect(diagnostics[0]!.startLine).toBe(0);
    expect(diagnostics[0]!.startCol).toBe(7);
  });

  it('returns no diagnostics for valid JSONL', () => {
    const engine = new ValidationEngineImpl();
    const diagnostics = engine.validate('doc-1', '{"a": 1}\n{"b": 2}\n', 'jsonl');
    expect(diagnostics).toEqual([]);
  });

  it('produces one jsonl.line diagnostic at the bad line number', () => {
    const engine = new ValidationEngineImpl();
    const text = ['{"a": 1}', '{bad}', '{"c": 3}'].join('\n');
    const diagnostics = engine.validate('doc-1', text, 'jsonl');

    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]!.ruleId).toBe('jsonl.line');
    expect(diagnostics[0]!.severity).toBe('error');
    expect(diagnostics[0]!.startLine).toBe(1);
    expect(diagnostics[0]!.startCol).toBe(1);
  });

  it('produces one diagnostic per bad JSONL line', () => {
    const engine = new ValidationEngineImpl();
    const text = ['{a}', '{"b": 2}', '{c}'].join('\n');
    const diagnostics = engine.validate('doc-1', text, 'jsonl');

    expect(diagnostics).toHaveLength(2);
    expect(diagnostics[0]!.startLine).toBe(0);
    expect(diagnostics[1]!.startLine).toBe(2);
  });

  it('returns no diagnostics for plain-text, markdown, or unknown formats', () => {
    const engine = new ValidationEngineImpl();
    expect(engine.validate('doc-1', 'hello world', 'plain-text')).toEqual([]);
    expect(engine.validate('doc-1', '# hi', 'markdown')).toEqual([]);
    expect(engine.validate('doc-1', '{bad', 'unknown-format')).toEqual([]);
  });

  it('supports custom validators registered via registerValidator', () => {
    const engine = new ValidationEngineImpl();
    let invocations = 0;
    engine.registerValidator('csv', (text) => {
      invocations += 1;
      return text.split(/\r?\n/).flatMap((line, lineIndex) =>
        line.includes(',')
          ? []
          : [
              {
                ruleId: 'csv.column',
                message: 'missing column',
                severity: 'warning',
                startLine: lineIndex,
                startCol: 0,
                endLine: lineIndex,
                endCol: line.length,
                version: 0,
              },
            ]
      );
    });

    const first = engine.validate('doc-1', 'a,b\nc', 'csv');
    expect(first).toHaveLength(1);
    expect(first[0]!.ruleId).toBe('csv.column');
    expect(invocations).toBe(1);

    const second = engine.validate('doc-1', 'a,b\nc', 'csv');
    expect(second).toEqual(first);
    expect(invocations).toBe(1);
  });

  it('clears cached diagnostics for a docId', () => {
    const engine = new ValidationEngineImpl();
    let invocations = 0;
    engine.registerValidator('csv', () => {
      invocations += 1;
      return [];
    });

    engine.validate('doc-1', 'x', 'csv');
    expect(invocations).toBe(1);
    engine.validate('doc-1', 'x', 'csv');
    expect(invocations).toBe(1);

    engine.clear('doc-1');
    engine.validate('doc-1', 'x', 'csv');
    expect(invocations).toBe(2);
  });

  it('accepts an optional document version and defaults to 0', () => {
    const engine = new ValidationEngineImpl();
    const versioned = engine.validate('doc-1', '{1}', 'json', 7);
    expect(versioned[0]!.version).toBe(7);

    const unversioned = engine.validate('doc-1', '{1}', 'json');
    expect(unversioned[0]!.version).toBe(0);
  });
});
