import { describe, it, expect } from 'vitest';
import { FormatRegistry } from '../../src/registry/registry';
import type { DetectionHint } from '../../src/registry/format-handler';
import { registerAllHandlers, allHandlers } from '../../src/registry/handlers';

function hint(overrides: Partial<DetectionHint> = {}): DetectionHint {
  return {
    extension: '.txt',
    basename: 'file',
    mime: null,
    firstBytes: null,
    ...overrides,
  };
}

describe('registerAllHandlers', () => {
  it('registers plain-text fallback plus all concrete handlers', () => {
    const registry = new FormatRegistry();
    registerAllHandlers(registry);
    const ids = allHandlers.map((h) => h.id);
    expect(ids).toContain('plain-text');
    expect(ids).toContain('markdown');
    expect(ids).toContain('typescript');
    expect(ids).toContain('javascript');
    expect(ids).toContain('json');
    expect(ids).toContain('python');
    expect(ids).toContain('rust');
    expect(ids).toContain('html');
    expect(ids).toContain('css');
    expect(ids).toContain('yaml');
    expect(ids).toContain('toml');
    expect(ids).toContain('xml');
    expect(ids).toContain('csv');
    expect(ids).toContain('tsv');
    expect(ids).toContain('env');
    expect(ids).toContain('diff');
    expect(ids).toContain('shell');
    expect(ids).toContain('sql');
    expect(ids).toContain('jsonl');
    expect(ids).toContain('dockerfile');
    expect(ids).toContain('gitignore');
    expect(ids).toContain('editorconfig');
    expect(ids).toContain('makefile');
    expect(ids).toContain('cmake');
    expect(ids).toContain('agent-session');
  });

  it('every handler has a non-empty id, name, and capabilities', () => {
    const registry = new FormatRegistry();
    registerAllHandlers(registry);
    for (const handler of allHandlers) {
      expect(handler.id.length).toBeGreaterThan(0);
      expect(handler.name.length).toBeGreaterThan(0);
      expect(handler.capabilities.read).toBe(true);
      expect(handler.capabilities.write).toBe(true);
      expect(typeof handler.detect).toBe('function');
    }
  });
});

describe('format detection via registry', () => {
  const cases: Array<[string, string]> = [
    ['note.md', 'markdown'],
    ['README.md', 'markdown'],
    ['index.ts', 'typescript'],
    ['component.tsx', 'typescript'],
    ['app.js', 'javascript'],
    ['package.json', 'json'],
    ['script.py', 'python'],
    ['lib.rs', 'rust'],
    ['page.html', 'html'],
    ['style.css', 'css'],
    ['config.yaml', 'yaml'],
    ['data.toml', 'toml'],
    ['feed.xml', 'xml'],
    ['rows.csv', 'csv'],
    ['matrix.tsv', 'tsv'],
    ['settings.env', 'env'],
    ['changes.diff', 'diff'],
    ['query.sql', 'sql'],
    ['logfile.log', 'plain-text'],
    ['data.jsonl', 'jsonl'],
    ['Dockerfile', 'dockerfile'],
    ['.gitignore', 'gitignore'],
    ['.editorconfig', 'editorconfig'],
    ['Makefile', 'makefile'],
    ['AGENTS.md', 'agent-session'],
  ];

  it.each(cases)('resolves %s to %s', (path, expectedId) => {
    const registry = new FormatRegistry();
    registerAllHandlers(registry);
    const base = path.split(/[/\\]/).pop()!;
    const dot = base.lastIndexOf('.');
    const extension = dot > 0 ? base.slice(dot) : '';
    const resolved = registry.resolve(hint({ extension, basename: base, name: base }));
    expect(resolved?.id).toBe(expectedId);
  });

  it('falls back to plain-text for unknown extensions', () => {
    const registry = new FormatRegistry();
    registerAllHandlers(registry);
    const resolved = registry.resolve(hint({ extension: '.xyz', basename: 'file' }));
    expect(resolved?.id).toBe('plain-text');
  });
});

describe('handler capabilities', () => {
  it('json family supports validation', () => {
    const json = allHandlers.find((h) => h.id === 'json')!;
    expect(json.capabilities.validate).toBe(true);
    expect(json.capabilities.syntaxHighlight).toBe(true);
  });

  it('jsonl supports structural editing (record-level)', () => {
    const jsonl = allHandlers.find((h) => h.id === 'jsonl')!;
    expect(jsonl.capabilities.structuralEdit).toBe(true);
    expect(jsonl.capabilities.validate).toBe(true);
  });

  it('plain-text does not validate or highlight', () => {
    const pt = allHandlers.find((h) => h.id === 'plain-text')!;
    expect(pt.capabilities.validate).toBe(false);
    expect(pt.capabilities.syntaxHighlight).toBe(false);
  });

  it('markdown supports syntax highlighting', () => {
    const md = allHandlers.find((h) => h.id === 'markdown')!;
    expect(md.capabilities.syntaxHighlight).toBe(true);
  });
});
