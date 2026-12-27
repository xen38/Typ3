import { describe, expect, it } from 'vitest';
import { FormatRegistryImpl } from './registry';
import { allHandlers } from './handlers';
import type { DetectionHint } from './format-handler';

function hint(overrides: Partial<DetectionHint> = {}): DetectionHint {
  return {
    extension: '',
    basename: '',
    mime: null,
    firstBytes: null,
    ...overrides,
  };
}

function buildRegistry() {
  const registry = new FormatRegistryImpl();
  for (const handler of allHandlers) {
    registry.register(handler);
  }
  return registry;
}

describe('FormatRegistryImpl', () => {
  it('resolve with exact filename match returns handler', () => {
    const registry = buildRegistry();
    const handler = registry.resolve(hint({ name: 'Dockerfile', basename: 'Dockerfile', extension: '' }));
    expect(handler?.id).toBe('dockerfile');
  });

  it('resolve with dotted special filename matches exact filename', () => {
    const registry = buildRegistry();
    const handler = registry.resolve(hint({ name: '.gitignore', basename: '.gitignore', extension: '' }));
    expect(handler?.id).toBe('gitignore');
  });

  it('resolve with extension match returns handler', () => {
    const registry = buildRegistry();
    const handler = registry.resolve(hint({ name: 'file.ts', basename: 'file', extension: '.ts' }));
    expect(handler?.id).toBe('typescript');
  });

  it('resolve with unknown extension returns plain-text fallback', () => {
    const registry = buildRegistry();
    const handler = registry.resolve(hint({ name: 'file.unknown', basename: 'file', extension: '.unknown' }));
    expect(handler?.id).toBe('plain-text');
  });

  it('fallback returns plain-text handler', () => {
    const registry = buildRegistry();
    expect(registry.fallback().id).toBe('plain-text');
  });

  it('register adds handler to registry', () => {
    const registry = new FormatRegistryImpl();
    const custom = {
      id: 'custom',
      name: 'Custom',
      extensions: ['.custom'],
      filenames: [],
      mimeTypes: [],
      capabilities: { read: true, write: true, validate: false, syntaxHighlight: false, structuralEdit: false },
      precedence: 50,
      detect: () => 0.5,
    };
    registry.register(custom);
    expect(registry.resolve(hint({ name: 'file.custom', basename: 'file', extension: '.custom' }))?.id).toBe('custom');
  });

  it('is case insensitive for filename matching', () => {
    const registry = buildRegistry();
    expect(registry.resolve(hint({ name: 'DOCKERFILE', basename: 'DOCKERFILE', extension: '' }))?.id).toBe('dockerfile');
    expect(registry.resolve(hint({ name: '.GITIGNORE', basename: '.GITIGNORE', extension: '' }))?.id).toBe('gitignore');
  });

  it('is case insensitive for extension matching', () => {
    const registry = buildRegistry();
    expect(registry.resolve(hint({ name: 'file.TS', basename: 'file', extension: '.TS' }))?.id).toBe('typescript');
    expect(registry.resolve(hint({ name: 'file.JSON', basename: 'file', extension: '.JSON' }))?.id).toBe('json');
  });
});
