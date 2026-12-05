import { describe, it, expect } from 'vitest';

// TDD: These tests exist before the format registry implementation.
// They should FAIL until the registry is implemented in Phase 2/3.

describe('Format Registry - Detection', () => {
  it('detects TypeScript files by extension', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { detectFormat } = require('../src/registry/detection');
    expect(detectFormat('example.ts')).toBe('typescript');
  });

  it('detects JavaScript files by extension', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { detectFormat } = require('../src/registry/detection');
    expect(detectFormat('example.js')).toBe('javascript');
  });

  it('detects Markdown files by extension', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { detectFormat } = require('../src/registry/detection');
    expect(detectFormat('README.md')).toBe('markdown');
  });

  it('detects JSON files by extension', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { detectFormat } = require('../src/registry/detection');
    expect(detectFormat('package.json')).toBe('json');
  });

  it('falls back to plain text for unknown extensions', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { detectFormat } = require('../src/registry/detection');
    expect(detectFormat('example.unknown')).toBe('plain-text');
  });

  it('detects special filenames without extensions', () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { detectFormat } = require('../src/registry/detection');
    expect(detectFormat('Dockerfile')).toBe('dockerfile');
    expect(detectFormat('.gitignore')).toBe('gitignore');
  });
});
