import { describe, it, expect } from 'vitest';
import { detectFormat } from '../../src/registry/detection';

// TDD: These tests exist before the format registry implementation.
// They should FAIL until the registry is implemented in Phase 2/3.

describe('Format Registry - Detection', () => {
  it('detects TypeScript files by extension', () => {
    expect(detectFormat('example.ts')).toBe('typescript');
  });

  it('detects JavaScript files by extension', () => {
    expect(detectFormat('example.js')).toBe('javascript');
  });

  it('detects Markdown files by extension', () => {
    expect(detectFormat('README.md')).toBe('markdown');
  });

  it('detects JSON files by extension', () => {
    expect(detectFormat('package.json')).toBe('json');
  });

  it('falls back to plain text for unknown extensions', () => {
    expect(detectFormat('example.unknown')).toBe('plain-text');
  });

  it('detects special filenames without extensions', () => {
    expect(detectFormat('Dockerfile')).toBe('dockerfile');
    expect(detectFormat('.gitignore')).toBe('gitignore');
  });
});