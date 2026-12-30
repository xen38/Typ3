import { describe, expect, it } from 'vitest';
import { validatePath, isReadOnlyPath, isBinaryPath, basename } from '@/agent/path-security';

const ROOT = '/home/user/project';

describe('validatePath', () => {
  it('accepts a plain path under the root', () => {
    const result = validatePath('src/main.ts', { allowedRoots: [ROOT] });
    expect(result.ok).toBe(true);
    expect(result.resolved).toBe('src/main.ts');
  });

  it('accepts an absolute path under the root', () => {
    const result = validatePath(`${ROOT}/src/main.ts`, { allowedRoots: [ROOT] });
    expect(result.ok).toBe(true);
    expect(result.resolved).toBe('src/main.ts');
  });

  it('rejects directory traversal with ..', () => {
    const result = validatePath('src/../../etc/passwd', { allowedRoots: [ROOT] });
    expect(result.ok).toBe(false);
    expect(result.error).toBe('directory traversal is not allowed');
  });

  it('rejects paths outside the allowed root', () => {
    const result = validatePath('/etc/passwd', { allowedRoots: [ROOT] });
    expect(result.ok).toBe(false);
    expect(result.error).toBe('path is outside the allowed root');
  });

  it('rejects empty or root-resolving paths', () => {
    expect(validatePath('', { allowedRoots: [ROOT] }).ok).toBe(false);
    expect(validatePath('.', { allowedRoots: [ROOT] }).ok).toBe(false);
  });

  it('handles backslash separators on Windows-style paths', () => {
    const result = validatePath('src\\main.ts', { allowedRoots: [ROOT] });
    expect(result.ok).toBe(true);
    expect(result.resolved).toBe('src/main.ts');
  });

  it('works with multiple allowed roots', () => {
    const ok1 = validatePath('/home/user/project/a.txt', { allowedRoots: ['/home/user/project', '/tmp'] }).ok;
    const ok2 = validatePath('/tmp/b.txt', { allowedRoots: ['/home/user/project', '/tmp'] }).ok;
    const bad = validatePath('/etc/x', { allowedRoots: ['/home/user/project', '/tmp'] }).ok;
    expect(ok1).toBe(true);
    expect(ok2).toBe(true);
    expect(bad).toBe(false);
  });
});

describe('isReadOnlyPath / isBinaryPath', () => {
  it('treats binary extensions as read-only', () => {
    expect(isBinaryPath('image.png')).toBe(true);
    expect(isBinaryPath('image.PNG')).toBe(true);
    expect(isBinaryPath('archive.zip')).toBe(true);
    expect(isReadOnlyPath('image.png')).toBe(true);
  });

  it('treats pdf/docx as read-only binary (lossy editable via handlers only)', () => {
    expect(isBinaryPath('document.pdf')).toBe(true);
    expect(isBinaryPath('document.docx')).toBe(true);
    expect(isReadOnlyPath('document.pdf')).toBe(true);
    expect(isReadOnlyPath('document.docx')).toBe(true);
  });

  it('treats text files as writable', () => {
    expect(isBinaryPath('notes.txt')).toBe(false);
    expect(isBinaryPath('code.ts')).toBe(false);
    expect(isReadOnlyPath('notes.txt')).toBe(false);
  });
});

describe('basename', () => {
  it('returns the last path segment cross-platform', () => {
    expect(basename('src/main.ts')).toBe('main.ts');
    expect(basename('src\\main.ts')).toBe('main.ts');
    expect(basename('/a/b/c.md')).toBe('c.md');
  });
});
