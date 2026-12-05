import { describe, it, expect } from 'vitest';
import { FormatRegistry } from '../../src/registry/registry';
import type { FileFormatHandler, DetectionHint } from '../../src/registry/format-handler';

function makeHandler(overrides: Partial<FileFormatHandler> = {}): FileFormatHandler {
  return {
    id: 'test-handler',
    name: 'Test Handler',
    extensions: ['.test'],
    filenames: [],
    mimeTypes: [],
    capabilities: { read: true, write: true, validate: false, syntaxHighlight: false, structuralEdit: false },
    precedence: 10,
    detect: () => 0.5,
    ...overrides,
  };
}

function hint(overrides: Partial<DetectionHint> = {}): DetectionHint {
  return {
    extension: '.txt',
    basename: 'file',
    mime: null,
    firstBytes: null,
    ...overrides,
  };
}

describe('FormatRegistry', () => {
  it('starts with plain-text fallback registered', () => {
    const registry = new FormatRegistry();
    const fallback = registry.fallback();
    expect(fallback.id).toBe('plain-text');
  });

  it('resolve returns registered handler by extension', () => {
    const registry = new FormatRegistry();
    const handler = makeHandler({ id: 'markdown', extensions: ['.md'] });
    registry.register(handler);
    const resolved = registry.resolve(hint({ extension: '.md', basename: 'note.md' }));
    expect(resolved?.id).toBe('markdown');
  });

  it('resolve returns plain-text fallback for unknown extension', () => {
    const registry = new FormatRegistry();
    const resolved = registry.resolve(hint({ extension: '.xyz', basename: 'file.xyz' }));
    expect(resolved?.id).toBe('plain-text');
  });

  it('resolve matches special filename when a handler claims it', () => {
    const registry = new FormatRegistry();
    const dockerfile = makeHandler({ id: 'dockerfile', filenames: ['Dockerfile', 'dockerfile'] });
    registry.register(dockerfile);
    const resolved = registry.resolve(hint({ extension: '', basename: 'Dockerfile' }));
    expect(resolved?.id).toBe('dockerfile');
  });

  it('fallback always returns plain-text handler', () => {
    const registry = new FormatRegistry();
    registry.register(makeHandler({ id: 'custom' }));
    expect(registry.fallback().id).toBe('plain-text');
  });

  it('extension match takes precedence over plain-text fallback', () => {
    const registry = new FormatRegistry();
    registry.register(makeHandler({ id: 'json', extensions: ['.json'] }));
    const resolved = registry.resolve(hint({ extension: '.json', basename: 'data.json' }));
    expect(resolved?.id).toBe('json');
    expect(resolved).not.toBe(registry.fallback());
  });
});
