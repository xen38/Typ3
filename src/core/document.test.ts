import { describe, it, expect } from 'vitest';
import { createDocument, applyEdit, type Edit } from './document';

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
  ])('detects format from extension: %s -> %s', (path, expected) => {
    const doc = createDocument('', path);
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
    // original is unchanged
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
