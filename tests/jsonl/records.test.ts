import { describe, expect, it } from 'vitest';
import {
  appendJsonlRecord,
  detectLineEnding,
  insertJsonlRecord,
  modifyJsonlRecord,
  parseJsonlRecords,
  removeJsonlRecord,
} from '../../src/jsonl/records';

describe('parseJsonlRecords', () => {
  it('parses valid records and flags invalid ones', () => {
    const records = parseJsonlRecords('{"a": 1}\n{bad}\n{"c": 3}\n');
    expect(records).toHaveLength(4);
    expect(records[0]!.valid).toBe(true);
    expect(records[0]!.parsed).toEqual({ a: 1 });
    expect(records[1]!.valid).toBe(false);
    expect(records[1]!.error).toBeTruthy();
    expect(records[2]!.valid).toBe(true);
    expect(records[2]!.parsed).toEqual({ c: 3 });
    expect(records[3]!.line).toBe('');
    expect(records[3]!.parsed).toBeNull();
  });

  it('treats empty lines as valid records with null parsed value', () => {
    const records = parseJsonlRecords('{"a": 1}\n\n{"b": 2}');
    expect(records[1]!.valid).toBe(true);
    expect(records[1]!.parsed).toBeNull();
    expect(records[2]!.lineIndex).toBe(2);
  });
});

describe('detectLineEnding', () => {
  it('detects CRLF, LF, and CR', () => {
    expect(detectLineEnding('a\r\nb\r\n')).toBe('CRLF');
    expect(detectLineEnding('a\nb\n')).toBe('LF');
    expect(detectLineEnding('a\rb\r')).toBe('CR');
    expect(detectLineEnding('a\nb\r\nc')).toBe('CRLF');
    expect(detectLineEnding('single')).toBe('LF');
  });
});

describe('appendJsonlRecord', () => {
  it('appends a record to a file without trailing newline', () => {
    const result = appendJsonlRecord('{"a": 1}\n{"b": 2}', { c: 3 });
    expect(result).toBe('{"a": 1}\n{"b": 2}\n{"c":3}');
  });

  it('appends before a trailing newline and preserves it', () => {
    const result = appendJsonlRecord('{"a": 1}\n{"b": 2}\n', { c: 3 });
    expect(result).toBe('{"a": 1}\n{"b": 2}\n{"c":3}\n');
  });

  it('handles an empty file', () => {
    expect(appendJsonlRecord('', { a: 1 })).toBe('{"a":1}');
  });

  it('preserves CRLF line endings', () => {
    const result = appendJsonlRecord('{"a": 1}\r\n{"b": 2}\r\n', { c: 3 });
    expect(result).toBe('{"a": 1}\r\n{"b": 2}\r\n{"c":3}\r\n');
  });

  it('preserves surrounding records', () => {
    const result = appendJsonlRecord('{"a": 1}\n{"b": 2}\n', { c: 3 });
    const records = parseJsonlRecords(result);
    expect(records.map((r) => r.parsed).slice(0, 3)).toEqual([{ a: 1 }, { b: 2 }, { c: 3 }]);
  });
});

describe('insertJsonlRecord', () => {
  it('inserts a record at the given line index', () => {
    const result = insertJsonlRecord('{"a": 1}\n{"c": 3}', 1, { b: 2 });
    expect(result).toBe('{"a": 1}\n{"b":2}\n{"c": 3}');
  });

  it('inserts at the end when index equals line count', () => {
    const result = insertJsonlRecord('{"a": 1}', 1, { b: 2 });
    expect(result).toBe('{"a": 1}\n{"b":2}');
  });

  it('throws on out-of-range index', () => {
    expect(() => insertJsonlRecord('{"a": 1}', 5, { b: 2 })).toThrow(RangeError);
    expect(() => insertJsonlRecord('{"a": 1}', -1, { b: 2 })).toThrow(RangeError);
  });
});

describe('modifyJsonlRecord', () => {
  it('replaces the record at the given line index', () => {
    const result = modifyJsonlRecord('{"a": 1}\n{"b": 2}', 1, { b: 99 });
    expect(result).toBe('{"a": 1}\n{"b":99}');
  });

  it('leaves surrounding records untouched', () => {
    const result = modifyJsonlRecord('{"a": 1}\n{"b": 2}\n{"c": 3}', 1, { b: 99 });
    expect(result).toBe('{"a": 1}\n{"b":99}\n{"c": 3}');
    const records = parseJsonlRecords(result);
    expect(records[0]!.parsed).toEqual({ a: 1 });
    expect(records[1]!.parsed).toEqual({ b: 99 });
    expect(records[2]!.parsed).toEqual({ c: 3 });
  });

  it('throws on out-of-range index', () => {
    expect(() => modifyJsonlRecord('{"a": 1}', 5, { b: 2 })).toThrow(RangeError);
    expect(() => modifyJsonlRecord('{"a": 1}', -1, { b: 2 })).toThrow(RangeError);
  });
});

describe('removeJsonlRecord', () => {
  it('removes the record at the given line index', () => {
    const result = removeJsonlRecord('{"a": 1}\n{"b": 2}\n{"c": 3}', 1);
    expect(result).toBe('{"a": 1}\n{"c": 3}');
  });

  it('throws on out-of-range index', () => {
    expect(() => removeJsonlRecord('{"a": 1}', 5)).toThrow(RangeError);
    expect(() => removeJsonlRecord('{"a": 1}', -1)).toThrow(RangeError);
  });
});
