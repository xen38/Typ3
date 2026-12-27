import { describe, expect, it } from 'vitest';
import {
  appendJsonlRecord,
  detectLineEnding,
  insertJsonlRecord,
  modifyJsonlRecord,
  parseJsonlRecords,
  removeJsonlRecord,
} from './records';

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
    expect(records[1]!.lineIndex).toBe(1);
    expect(records[2]!.lineIndex).toBe(2);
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
    expect(records[0]!.parsed).toEqual({ a: 1 });
    expect(records[3]!.parsed).toEqual({ b: 2 });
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

describe('line endings are preserved in serialize', () => {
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
