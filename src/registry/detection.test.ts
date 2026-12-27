import { describe, expect, it } from 'vitest';
import { detectFormat, detectFormatWithConfidence } from './detection';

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
    // AGENTS.md matches special filename agent-session (not markdown)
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
