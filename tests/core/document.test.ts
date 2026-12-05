import { describe, it, expect } from 'vitest';
import { createDocument, applyEdit } from '../../src/core/document';

describe('Document model', () => {
  it('createDocument assigns id, path, text, format, encoding, version, dirty flag', () => {
    const doc = createDocument('# Hello\n', '/tmp/note.md');

    expect(typeof doc.id).toBe('string');
    expect(doc.id.length).toBeGreaterThan(0);
    expect(doc.path).toBe('/tmp/note.md');
    expect(doc.text).toBe('# Hello\n');
    expect(doc.formatId).toBe('markdown');
    expect(doc.encoding).toEqual({
      charset: 'UTF-8',
      hasBOM: false,
      lineEnding: 'LF',
    });
    expect(doc.version).toBe(1);
    expect(doc.dirty).toBe(false);
    expect(doc.lastSavedAt).toBeNull();
    expect(doc.selection).toEqual({ anchor: 0, head: 0 });
  });

  it('createDocument uses plain-text fallback for unknown extension', () => {
    const doc = createDocument('hello', '/tmp/unknown.xyz');
    expect(doc.formatId).toBe('plain-text');
  });

  it('createDocument handles scratch document with no path', () => {
    const doc = createDocument('scratch', null);
    expect(doc.path).toBeNull();
    expect(doc.formatId).toBe('plain-text');
  });

  it('applyEdit returns new document with incremented version and dirty flag', () => {
    const original = createDocument('foo', '/tmp/note.md');
    const edited = applyEdit(original, { type: 'insert', offset: 0, text: 'bar' });

    expect(edited).not.toBe(original);
    expect(edited.id).toBe(original.id); // same document identity
    expect(edited.version).toBe(original.version + 1);
    expect(edited.dirty).toBe(true);
    expect(edited.text).toBe('barfoo');
  });

  it('applyEdit preserves path, format, encoding, and lastSavedAt', () => {
    const original = createDocument('foo', '/tmp/note.md');
    original.lastSavedAt = 1234567890;
    const edited = applyEdit(original, { type: 'insert', offset: 0, text: 'bar' });

    expect(edited.path).toBe('/tmp/note.md');
    expect(edited.formatId).toBe('markdown');
    expect(edited.encoding).toEqual(original.encoding);
    expect(edited.lastSavedAt).toBe(1234567890);
  });

  it('applyEdit on a scratch document keeps path null', () => {
    const original = createDocument('scratch', null);
    const edited = applyEdit(original, { type: 'insert', offset: 0, text: 'x' });

    expect(edited.path).toBeNull();
    expect(edited.dirty).toBe(true);
  });
});
