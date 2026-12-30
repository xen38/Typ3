/**
 * Typ3 — IDE Capability Tests (Task 3).
 *
 * Covers:
 *   1. Format detection for all extensions across categories A–E.
 *   2. Validation/diagnostics per format.
 *   3. CodeMirror 6 language pack registration.
 */
import { describe, expect, it } from 'vitest';

import { detectFormat, detectFormatWithConfidence } from '@/registry/detection';
import { ValidationEngineImpl } from '@/validation/engine';
import { languageFor } from '@/editor/cm6';
import type { Diagnostic } from '@/validation/diagnostic';

const engine = new ValidationEngineImpl();

// ============================================================================
// Detection tests — Categories A–E
// ============================================================================

describe('Format detection — Category A: Plain Text & Documentation', () => {
  const cases: Array<[string, string]> = [
    ['notes.txt', 'plain-text'],
    ['readme.text', 'plain-text'],
    ['app.log', 'plain-text'],
    ['guide.md', 'markdown'],
    ['page.mdx', 'markdown'],
    ['doc.markdown', 'markdown'],
    ['spec.rst', 'markdown'],
    ['book.adoc', 'markdown'],
    ['manual.asciidoc', 'markdown'],
    ['README.md', 'markdown'],
  ];

  it.each(cases)('detects %s as %s', (file, expected) => {
    expect(detectFormat(file)).toBe(expected);
    const det = detectFormatWithConfidence(file);
    expect(det.handlerId).toBe(expected);
    expect(det.confidence).toBeGreaterThan(0);
  });
});

describe('Format detection — Category B: Programming Languages', () => {
  const cases: Array<[string, string]> = [
    ['main.ts', 'typescript'],
    ['component.tsx', 'typescript'],
    ['script.js', 'javascript'],
    ['app.jsx', 'javascript'],
    ['module.mjs', 'javascript'],
    ['config.cjs', 'javascript'],
    ['main.py', 'python'],
    ['script.pyw', 'python'],
    ['lib.rs', 'rust'],
    ['main.go', 'go'],
    ['Main.java', 'java'],
    ['program.c', 'c'],
    ['header.h', 'c'],
    ['module.cpp', 'cpp'],
    ['file.cc', 'cpp'],
    ['types.hpp', 'cpp'],
    ['Program.cs', 'csharp'],
    ['script.rb', 'ruby'],
    ['app.php', 'php'],
    ['main.swift', 'swift'],
    ['Main.kt', 'kotlin'],
    ['script.kts', 'kotlin'],
    ['main.dart', 'dart'],
    ['script.lua', 'lua'],
    ['analysis.r', 'r'],
    ['main.jl', 'julia'],
    ['script.pl', 'perl'],
    ['Main.scala', 'scala'],
    ['main.ex', 'elixir'],
    ['test.exs', 'elixir'],
    ['Main.hs', 'haskell'],
    ['main.zig', 'zig'],
    ['boot.asm', 'asm'],
    ['syscall.s', 'asm'],
  ];

  it.each(cases)('detects %s as %s', (file, expected) => {
    expect(detectFormat(file)).toBe(expected);
    const det = detectFormatWithConfidence(file);
    expect(det.handlerId).toBe(expected);
    expect(det.confidence).toBeGreaterThan(0);
  });
});

describe('Format detection — Category C: Web & Markup', () => {
  const cases: Array<[string, string]> = [
    ['index.html', 'html'],
    ['page.htm', 'html'],
    ['page.xhtml', 'xml'],
    ['style.css', 'css'],
    ['styles.scss', 'css'],
    ['styles.sass', 'css'],
    ['theme.less', 'css'],
    ['diagram.svg', 'svg'],
    ['data.xml', 'xml'],
    ['App.vue', 'vue'],
    ['Component.svelte', 'svelte'],
    ['page.astro', 'astro'],
    ['schema.graphql', 'graphql'],
    ['query.gql', 'graphql'],
  ];

  it.each(cases)('detects %s as %s', (file, expected) => {
    expect(detectFormat(file)).toBe(expected);
    const det = detectFormatWithConfidence(file);
    expect(det.handlerId).toBe(expected);
    expect(det.confidence).toBeGreaterThan(0);
  });
});

describe('Format detection — Category D: Structured Data & Configuration', () => {
  const cases: Array<[string, string]> = [
    ['config.json', 'json'],
    ['config.jsonc', 'json'],
    ['config.json5', 'json'],
    ['events.jsonl', 'jsonl'],
    ['config.yaml', 'yaml'],
    ['config.yml', 'yaml'],
    ['config.toml', 'toml'],
    ['config.ini', 'ini'],
    ['config.cfg', 'ini'],
    ['app.conf', 'ini'],
    ['app.properties', 'properties'],
    ['.env', 'env'],
    ['changes.diff', 'diff'],
    ['changes.patch', 'diff'],
    ['query.sql', 'sql'],
    ['script.sh', 'shell'],
    ['script.bash', 'shell'],
    ['script.zsh', 'shell'],
    ['script.fish', 'shell'],
    ['script.ps1', 'shell'],
    ['module.psm1', 'shell'],
    ['module.psd1', 'shell'],
    ['script.bat', 'shell'],
    ['script.cmd', 'shell'],
    ['data.csv', 'csv'],
    ['data.tsv', 'tsv'],
  ];

  it.each(cases)('detects %s as %s', (file, expected) => {
    expect(detectFormat(file)).toBe(expected);
    const det = detectFormatWithConfidence(file);
    expect(det.handlerId).toBe(expected);
    expect(det.confidence).toBeGreaterThan(0);
  });
});

describe('Format detection — Category E: AI Agent Formats (special filenames)', () => {
  const cases: Array<[string, string]> = [
    ['AGENTS.md', 'agent-session'],
    ['CLAUDE.md', 'agent-session'],
    ['GEMINI.md', 'agent-session'],
    ['.cursorrules', 'agent-session'],
    ['SKILL.md', 'agent-session'],
    ['Dockerfile', 'dockerfile'],
    ['Containerfile', 'dockerfile'],
    ['Makefile', 'makefile'],
    ['Justfile', 'makefile'],
    ['CMakeLists.txt', 'cmake'],
    ['Gemfile', 'gemfile'],
    ['Rakefile', 'rakefile'],
    ['Procfile', 'procfile'],
    ['.gitignore', 'gitignore'],
    ['.gitattributes', 'gitignore'],
    ['.editorconfig', 'editorconfig'],
    ['.npmrc', 'npmrc'],
    ['.nvmrc', 'nvmrc'],
    ['.prettierrc', 'prettierrc'],
    ['.eslintrc', 'eslintrc'],
    ['.babelrc', 'babelrc'],
  ];

  it.each(cases)('detects %s as %s', (file, expected) => {
    expect(detectFormat(file)).toBe(expected);
    const det = detectFormatWithConfidence(file);
    expect(det.handlerId).toBe(expected);
    expect(det.confidence).toBe(1.0);
  });
});

describe('Format detection — unknown / fallback', () => {
  it('detects unknown extension as plain-text', () => {
    expect(detectFormat('unknown.xyz')).toBe('plain-text');
    const det = detectFormatWithConfidence('unknown.xyz');
    expect(det.handlerId).toBe('plain-text');
    expect(det.confidence).toBe(0.5);
  });

  it('detects no-extension file as plain-text', () => {
    expect(detectFormat('README')).toBe('plain-text');
  });
});

// ============================================================================
// Validation tests per format
// ============================================================================

describe('Validation — JSON family', () => {
  it('accepts valid JSON', () => {
    expect(engine.validate('d1', '{"a": 1, "b": [1,2,3]}', 'json', 1)).toEqual([]);
  });

  it('rejects invalid JSON', () => {
    const diags = engine.validate('d1', '{"a": 1,}', 'json', 1);
    expect(diags).toHaveLength(1);
    expect(diags[0]!.severity).toBe('error');
  });

  it('accepts valid JSONC / JSON5', () => {
    expect(engine.validate('d1', '{"a": 1} // comment', 'jsonc', 1)).toEqual([]);
    expect(engine.validate('d1', '{"a": 1}', 'json5', 1)).toEqual([]);
  });
});

describe('Validation — JSONL', () => {
  it('accepts valid JSONL', () => {
    const content =
      '{"type": "agent.message", "role": "user"}\n{"type": "tool.call", "name": "read"}\n';
    expect(engine.validate('d1', content, 'jsonl', 1)).toEqual([]);
  });

  it('rejects invalid JSONL lines', () => {
    const content = '{"valid": true}\n{invalid json}\n{"also": true}\n';
    const diags = engine.validate('d1', content, 'jsonl', 1);
    expect(diags).toHaveLength(1);
    expect(diags[0]!.ruleId).toBe('jsonl.line');
  });
});

describe('Validation — YAML', () => {
  it('accepts valid YAML', () => {
    expect(engine.validate('d1', 'key: value\nlist:\n  - item1\n  - item2\n', 'yaml', 1)).toEqual([]);
  });

  it('rejects tab indentation', () => {
    const diags = engine.validate('d1', 'key:\n\tvalue\n', 'yaml', 1);
    expect(diags).toHaveLength(1);
    expect(diags[0]!.ruleId).toBe('yaml.indent');
  });
});

describe('Validation — TOML', () => {
  it('accepts valid TOML', () => {
    expect(
      engine.validate('d1', '[section]\nkey = "value"\nnumber = 42\n', 'toml', 1)
    ).toEqual([]);
  });

  it('rejects invalid TOML lines', () => {
    const diags = engine.validate('d1', 'not valid toml!!!\n', 'toml', 1);
    expect(diags).toHaveLength(1);
    expect(diags[0]!.ruleId).toBe('toml.syntax');
  });
});

describe('Validation — XML', () => {
  it('accepts well-formed XML', () => {
    expect(engine.validate('d1', '<root><child/></root>', 'xml', 1)).toEqual([]);
  });

  it('rejects unclosed tags', () => {
    const diags = engine.validate('d1', '<root><child></root>', 'xml', 1);
    expect(diags.length).toBeGreaterThan(0);
  });
});

describe('Validation — CSV / TSV', () => {
  it('accepts consistent CSV', () => {
    expect(engine.validate('d1', 'a,b,c\n1,2,3\n4,5,6\n', 'csv', 1)).toEqual([]);
  });

  it('rejects inconsistent CSV columns', () => {
    const diags = engine.validate('d1', 'a,b,c\n1,2\n', 'csv', 1);
    expect(diags).toHaveLength(1);
    expect(diags[0]!.ruleId).toBe('csv.columns');
  });

  it('accepts consistent TSV', () => {
    expect(engine.validate('d1', 'a\tb\tc\n1\t2\t3\n', 'tsv', 1)).toEqual([]);
  });
});

describe('Validation — ENV', () => {
  it('accepts valid env file', () => {
    expect(
      engine.validate('d1', '# comment\nFOO=bar\nBAZ=qux\n', 'env', 1)
    ).toEqual([]);
  });

  it('rejects invalid env lines', () => {
    const diags = engine.validate('d1', 'invalid line without equals\n', 'env', 1);
    expect(diags).toHaveLength(1);
    expect(diags[0]!.ruleId).toBe('env.syntax');
  });
});

describe('Validation — Diff / Patch', () => {
  it('accepts valid diff', () => {
    const content =
      '--- a/f.txt\n+++ b/f.txt\n@@ -1 +1 @@\n-old\n+new\n';
    expect(engine.validate('d1', content, 'diff', 1)).toEqual([]);
  });

  it('warns on invalid diff lines', () => {
    const diags = engine.validate('d1', 'garbage line\n', 'diff', 1);
    expect(diags).toHaveLength(1);
    expect(diags[0]!.severity).toBe('warning');
  });
});

describe('Validation — C-family brace balance', () => {
  const cases: Array<[string, string]> = [
    ['javascript', 'function foo() { return 1; }'],
    ['typescript', 'const x: number = 42;'],
    ['c', 'int main() { return 0; }'],
    ['cpp', 'int main() { return 0; }'],
    ['java', 'public class Main { public static void main(String[] args) {} }'],
    ['csharp', 'class Program { static void Main() {} }'],
    ['go', 'func main() { println("hi") }'],
    ['php', '<?php echo "hi"; ?>'],
    ['dart', 'void main() { print("hi"); }'],
    ['swift', 'func main() { print("hi") }'],
    ['kotlin', 'fun main() { println("hi") }'],
    ['scala', 'object Main { def main(args: Array[String]): Unit = {} }'],
  ];

  it.each(cases)('accepts balanced braces for %s', (formatId, content) => {
    expect(engine.validate('d1', content, formatId, 1)).toEqual([]);
  });

  it('rejects unbalanced braces', () => {
    const diags = engine.validate('d1', 'function foo() { return 1;', 'javascript', 1);
    expect(diags.length).toBeGreaterThan(0);
    expect(diags[0]!.ruleId).toBe('typescript.syntax');
  });
});

describe('Validation — Python', () => {
  it('accepts valid Python', () => {
    expect(engine.validate('d1', 'def foo():\n    return 1\n', 'python', 1)).toEqual([]);
  });

  it('rejects unbalanced braces', () => {
    const diags = engine.validate('d1', 'def foo():\n    { return 1\n', 'python', 1);
    expect(diags.length).toBeGreaterThan(0);
  });
});

describe('Validation — Ruby', () => {
  it('accepts valid Ruby', () => {
    expect(engine.validate('d1', 'def foo\n  return 1\nend\n', 'ruby', 1)).toEqual([]);
  });
});

describe('Validation — Lua', () => {
  it('accepts valid Lua', () => {
    expect(engine.validate('d1', 'function foo()\n  return 1\nend\n', 'lua', 1)).toEqual([]);
  });
});

describe('Validation — Shell', () => {
  it('accepts valid shell script', () => {
    expect(
      engine.validate('d1', '#!/bin/sh\nif true; then\n  echo hi\nfi\n', 'shell', 1)
    ).toEqual([]);
  });

  it('rejects unclosed if', () => {
    const diags = engine.validate('d1', 'if true; then\n  echo hi\n', 'shell', 1);
    expect(diags.length).toBeGreaterThan(0);
  });
});

describe('Validation — GraphQL', () => {
  it('accepts valid GraphQL', () => {
    expect(
      engine.validate('d1', '{ user { id name } }', 'graphql', 1)
    ).toEqual([]);
  });

  it('rejects unbalanced braces', () => {
    const diags = engine.validate('d1', '{ user { id }', 'graphql', 1);
    expect(diags.length).toBeGreaterThan(0);
  });
});

describe('Validation — plain text / markdown', () => {
  it('returns no diagnostics for plain text', () => {
    expect(engine.validate('d1', 'just some text\n', 'plain-text', 1)).toEqual([]);
  });

  it('returns no diagnostics for markdown', () => {
    expect(engine.validate('d1', '# Hello\n\nSome text.\n', 'markdown', 1)).toEqual([]);
  });
});

// ============================================================================
// CodeMirror 6 language pack registration tests
// ============================================================================

describe('CM6 languageFor() — available language packs', () => {
  const available: Array<[string, string]> = [
    ['javascript', 'javascript'],
    ['json', 'json'],
    ['python', 'python'],
    ['rust', 'rust'],
    ['html', 'html'],
    ['css', 'css'],
    ['markdown', 'markdown'],
    ['sql', 'sql'],
    ['xml', 'xml'],
    ['yaml', 'yaml'],
    ['go', 'go'],
    ['java', 'java'],
    ['cpp', 'cpp'],
    ['php', 'php'],
    ['vue', 'vue'],
  ];

  it.each(available)('returns a language extension for %s', (_formatId, _label) => {
    // Just check it doesn't return null for formats with CM6 packs.
    expect(languageFor(_formatId)).not.toBeNull();
  });

  it('returns null for formats without CM6 packs', () => {
    expect(languageFor('ruby')).toBeNull();
    expect(languageFor('swift')).toBeNull();
    expect(languageFor('kotlin')).toBeNull();
    expect(languageFor('dart')).toBeNull();
    expect(languageFor('lua')).toBeNull();
    expect(languageFor('plain-text')).toBeNull();
  });
});
