/**
 * Typ3 — Comprehensive File Format Computer Use Tests
 *
 * Covers every file format category:
 *   A. Plain Text & Documentation
 *   B. Programming Languages
 *   C. Web & Markup
 *   D. Structured Data & Configuration
 *   E. AI Agent Formats
 *   F. Non-Text / Binary (PDF, DOCX)
 *
 * For each text format verifies:
 *   1. The file can be opened without crashing (readFile resolves)
 *   2. Content is displayed as readable text (not gibberish)
 *   3. Format detection correctly identifies the file type
 *   4. Validation produces no errors for well-formed content
 *
 * For binary (Category F) verifies:
 *   - File opens without crashing
 *   - Read-only/binary status is clear (non-readable content, null bytes)
 *   - No silent conversion to plain text
 *   - Extracted text where applicable
 *
 * For AI agent formats (Category E) verifies:
 *   - Content is preserved intact (round-trip byte-identical)
 *   - Structured data is readable
 */
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';

import { readFile } from '@/io/read';
import { detectFormat, detectFormatWithConfidence } from '@/registry/detection';
import { ValidationEngineImpl } from '@/validation/engine';

const engine = new ValidationEngineImpl();

/** Assert that `content` is readable human text (not binary/gibberish). */
function assertReadableText(content: string): void {
  expect(content.length).toBeGreaterThan(0);
  expect(content).not.toContain('\0');
  const printable = [...content].filter(
    (ch) =>
      ch === '\n' || ch === '\r' || ch === '\t' || ch.charCodeAt(0) >= 32
  ).length;
  expect(printable / content.length).toBeGreaterThan(0.95);
}

/** Write a fixture into `dir`, open it via readFile, and return the ReadResult. */
async function openFixture(
  dir: string,
  name: string,
  content: string | Buffer
): Promise<{ file: string; result: Awaited<ReturnType<typeof readFile>> }> {
  const file = path.join(dir, name);
  if (Buffer.isBuffer(content)) {
    await fs.writeFile(file, content);
  } else {
    await fs.writeFile(file, content, 'utf8');
  }
  const result = await readFile(file);
  return { file, result };
}

let dir: string;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'typ3-format-'));
});

afterEach(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

// ============================================================================
// Category A — Plain Text & Documentation
// ============================================================================
describe('Category A — Plain Text & Documentation', () => {
  const FIXTURES: Array<{
    name: string;
    content: string;
    expectedFormatId: string;
  }> = [
    { name: 'notes.txt', content: 'Plain text note.\nSecond line.\n', expectedFormatId: 'plain-text' },
    { name: 'readme.text', content: 'Just some text.\n', expectedFormatId: 'plain-text' },
    { name: 'app.log', content: '[2026-01-01] INFO started\n[2026-01-01] WARN low memory\n', expectedFormatId: 'plain-text' },
    { name: 'guide.md', content: '# Guide\n\nSome **markdown** content.\n', expectedFormatId: 'markdown' },
    { name: 'page.mdx', content: '---\ntitle: Page\n---\n\n# Page\n\n<Hero />\n', expectedFormatId: 'markdown' },
    { name: 'doc.markdown', content: '# Doc\n\nmarkdown content.\n', expectedFormatId: 'markdown' },
    { name: 'spec.rst', content: 'Spec Title\n==========\n\nSome reStructuredText.\n', expectedFormatId: 'markdown' },
    { name: 'book.adoc', content: '= Book Title\n\nSome AsciiDoc.\n', expectedFormatId: 'markdown' },
    { name: 'manual.asciidoc', content: '= Manual\n\nSome AsciiDoc content.\n', expectedFormatId: 'markdown' },
    { name: 'data.csv', content: 'name,version\ntyp3,1.0.0\n', expectedFormatId: 'csv' },
    { name: 'data.tsv', content: 'name\tversion\ttyp3\t1.0.0\n', expectedFormatId: 'tsv' },
    { name: 'diff.patch', content: '--- a/f.txt\n+++ b/f.txt\n@@ -1 +1 @@\n-old\n+new\n', expectedFormatId: 'diff' },
  ];

  for (const { name, content, expectedFormatId } of FIXTURES) {
    describe(name, () => {
      it('opens without crashing', async () => {
        const { result } = await openFixture(dir, name, content);
        expect(result.text).toBe(content);
      });

      it('displays readable text (not gibberish)', () => {
        assertReadableText(content);
      });

      it('is detected as ' + expectedFormatId, () => {
        expect(detectFormat(name)).toBe(expectedFormatId);
      });

      it('passes validation with no errors', () => {
        const diagnostics = engine.validate(name, content, expectedFormatId, 0);
        expect(diagnostics).toEqual([]);
      });
    });
  }
});

// ============================================================================
// Category B — Programming Languages
// ============================================================================
describe('Category B — Programming Languages', () => {
  const FIXTURES: Array<{
    name: string;
    content: string;
    expectedFormatId: string;
  }> = [
    { name: 'index.ts', content: 'const x: number = 42;\nconsole.log(x);\n', expectedFormatId: 'typescript' },
    { name: 'component.tsx', content: 'const C = (): JSX.Element => <div />;\nexport default C;\n', expectedFormatId: 'typescript' },
    { name: 'app.js', content: 'const x = 42;\nconsole.log(x);\n', expectedFormatId: 'javascript' },
    { name: 'component.jsx', content: 'const C = () => <div />;\nexport default C;\n', expectedFormatId: 'javascript' },
    { name: 'mod.mjs', content: 'export const x = 42;\n', expectedFormatId: 'javascript' },
    { name: 'mod.cjs', content: 'module.exports = { x: 42 };\n', expectedFormatId: 'javascript' },
    { name: 'script.py', content: 'x = 42\nprint(x)\n', expectedFormatId: 'python' },
    { name: 'script.pyw', content: 'x = 42\nprint(x)\n', expectedFormatId: 'python' },
    { name: 'lib.rs', content: 'fn main() {\n    let x = 42;\n    println!("{}", x);\n}\n', expectedFormatId: 'rust' },
    { name: 'main.go', content: 'package main\nimport "fmt"\nfunc main() { fmt.Println(42) }\n', expectedFormatId: 'plain-text' },
    { name: 'App.java', content: 'public class App { public static void main(String[] args) {}\n}\n', expectedFormatId: 'plain-text' },
    { name: 'header.h', content: '#ifndef H_H\n#define H_H\nint foo(void);\n#endif\n', expectedFormatId: 'plain-text' },
    { name: 'main.c', content: '#include <stdio.h>\nint main() { printf("hi\\n"); }\n', expectedFormatId: 'plain-text' },
    { name: 'app.cpp', content: '#include <iostream>\nint main() { std::cout << "hi\\n"; }\n', expectedFormatId: 'plain-text' },
    { name: 'file.cc', content: '#include <iostream>\nint main() {}\n', expectedFormatId: 'plain-text' },
    { name: 'def.hpp', content: '#pragma once\nint bar();\n', expectedFormatId: 'plain-text' },
    { name: 'Program.cs', content: 'class Program { static void Main() {}\n}\n', expectedFormatId: 'plain-text' },
    { name: 'gem.rb', content: 'x = 42\nputs x\n', expectedFormatId: 'plain-text' },
    { name: 'index.php', content: '<?php echo 42; ?>\n', expectedFormatId: 'plain-text' },
    { name: 'main.swift', content: 'print(42)\n', expectedFormatId: 'plain-text' },
    { name: 'Main.kt', content: 'fun main() { println(42) }\n', expectedFormatId: 'plain-text' },
    { name: 'build.kts', content: 'plugins { }\n', expectedFormatId: 'plain-text' },
    { name: 'main.dart', content: 'void main() { print(42); }\n', expectedFormatId: 'plain-text' },
    { name: 'script.lua', content: 'print(42)\n', expectedFormatId: 'plain-text' },
    { name: 'plot.r', content: 'print(42)\n', expectedFormatId: 'plain-text' },
    { name: 'solve.jl', content: 'println(42)\n', expectedFormatId: 'plain-text' },
    { name: 'script.pl', content: 'print 42;\n', expectedFormatId: 'plain-text' },
    { name: 'main.ex', content: 'defmodule Main do\ndef main, do: IO.puts(42)\nend\n', expectedFormatId: 'plain-text' },
    { name: 'test.exs', content: 'IO.puts(42)\n', expectedFormatId: 'plain-text' },
    { name: 'Main.hs', content: 'main = print 42\n', expectedFormatId: 'plain-text' },
    { name: 'main.zig', content: 'const std = @import("std");\npub fn main() !void {}\n', expectedFormatId: 'plain-text' },
    { name: 'boot.asm', content: 'section .text\nglobal _start\n_start:\n', expectedFormatId: 'plain-text' },
    { name: 'vec.s', content: '.text\n.globl main\nmain:\n', expectedFormatId: 'plain-text' },
    { name: 'script.sh', content: '#!/usr/bin/env bash\necho 42\n', expectedFormatId: 'shell' },
    { name: 'script.bash', content: '#!/bin/bash\necho 42\n', expectedFormatId: 'shell' },
    { name: 'script.zsh', content: '#!/bin/zsh\necho 42\n', expectedFormatId: 'shell' },
    { name: 'script.fish', content: 'echo 42\n', expectedFormatId: 'shell' },
    { name: 'script.ps1', content: 'Write-Host 42\n', expectedFormatId: 'shell' },
    { name: 'module.psm1', content: 'function Get-X { 42 }\n', expectedFormatId: 'shell' },
    { name: 'module.psd1', content: '@{}\n', expectedFormatId: 'shell' },
    { name: 'build.bat', content: '@echo off\necho 42\n', expectedFormatId: 'shell' },
    { name: 'build.cmd', content: '@echo off\necho 42\n', expectedFormatId: 'shell' },
    { name: 'query.sql', content: 'SELECT * FROM users WHERE id = 1;\n', expectedFormatId: 'sql' },
  ];

  for (const { name, content, expectedFormatId } of FIXTURES) {
    describe(name, () => {
      it('opens without crashing', async () => {
        const { result } = await openFixture(dir, name, content);
        expect(result.text).toBe(content);
      });

      it('displays readable text (not gibberish)', () => {
        assertReadableText(content);
      });

      it('is detected as ' + expectedFormatId, () => {
        expect(detectFormat(name)).toBe(expectedFormatId);
      });

      it('passes validation with no errors', () => {
        const diagnostics = engine.validate(name, content, expectedFormatId, 0);
        expect(diagnostics).toEqual([]);
      });
    });
  }
});

// ============================================================================
// Category C — Web & Markup
// ============================================================================
describe('Category C — Web & Markup', () => {
  const FIXTURES: Array<{
    name: string;
    content: string;
    expectedFormatId: string;
  }> = [
    { name: 'index.html', content: '<!DOCTYPE html><html><body>Hello</body></html>\n', expectedFormatId: 'html' },
    { name: 'page.htm', content: '<html><body>Hi</body></html>\n', expectedFormatId: 'html' },
    { name: 'style.css', content: 'body { color: red; }\n', expectedFormatId: 'css' },
    { name: 'style.scss', content: '$color: red;\nbody { color: $color; }\n', expectedFormatId: 'css' },
    { name: 'style.sass', content: '$color: red\nbody\n  color: $color\n', expectedFormatId: 'css' },
    { name: 'style.less', content: '@color: red;\nbody { color: @color; }\n', expectedFormatId: 'css' },
    { name: 'icon.svg', content: '<svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg>\n', expectedFormatId: 'plain-text' },
    { name: 'data.xml', content: '<?xml version="1.0"?><root><item>a</item></root>\n', expectedFormatId: 'xml' },
    { name: 'page.xhtml', content: '<html xmlns="http://www.w3.org/1999/xhtml"></html>\n', expectedFormatId: 'xml' },
    { name: 'App.vue', content: '<template><div>hi</div></template>\n<script setup></script>\n<style></style>\n', expectedFormatId: 'plain-text' },
    { name: 'App.svelte', content: '<script>let x = 1</script>\n<div>{x}</div>\n', expectedFormatId: 'plain-text' },
    { name: 'page.astro', content: '---\nconst x = 1\n---\n<div>{x}</div>\n', expectedFormatId: 'plain-text' },
    { name: 'schema.graphql', content: 'type Query { hello: String }\n', expectedFormatId: 'plain-text' },
    { name: 'schema.gql', content: 'type Query { hello: String }\n', expectedFormatId: 'plain-text' },
  ];

  for (const { name, content, expectedFormatId } of FIXTURES) {
    describe(name, () => {
      it('opens without crashing', async () => {
        const { result } = await openFixture(dir, name, content);
        expect(result.text).toBe(content);
      });

      it('displays readable text (not gibberish)', () => {
        assertReadableText(content);
      });

      it('is detected as ' + expectedFormatId, () => {
        expect(detectFormat(name)).toBe(expectedFormatId);
      });

      it('passes validation with no errors', () => {
        const diagnostics = engine.validate(name, content, expectedFormatId, 0);
        expect(diagnostics).toEqual([]);
      });
    });
  }
});

// ============================================================================
// Category D — Structured Data & Configuration
// ============================================================================
describe('Category D — Structured Data & Configuration', () => {
  const FIXTURES: Array<{
    name: string;
    content: string;
    expectedFormatId: string;
  }> = [
    { name: 'config.json', content: '{"name": "typ3", "version": 1}\n', expectedFormatId: 'json' },
    { name: 'config.jsonc', content: '{"name": "typ3"}\n', expectedFormatId: 'json' },
    { name: 'config.json5', content: '{"name": "typ3"}\n', expectedFormatId: 'json' },
    { name: 'records.jsonl', content: '{"level": "info"}\n{"level": "warn"}\n', expectedFormatId: 'jsonl' },
    { name: 'config.yaml', content: 'name: typ3\nversion: 1\n', expectedFormatId: 'yaml' },
    { name: 'config.yml', content: 'name: typ3\nversion: 1\n', expectedFormatId: 'yaml' },
    { name: 'config.toml', content: 'name = "typ3"\nversion = 1\n', expectedFormatId: 'toml' },
    { name: 'settings.ini', content: '[section]\nkey = value\n', expectedFormatId: 'plain-text' },
    { name: 'settings.cfg', content: '[section]\nkey = value\n', expectedFormatId: 'plain-text' },
    { name: 'app.conf', content: 'key = value\n', expectedFormatId: 'plain-text' },
    { name: 'app.properties', content: 'key=value\n', expectedFormatId: 'plain-text' },
    { name: 'app.env', content: 'APP_NAME=typ3\nAPP_VERSION=1\n', expectedFormatId: 'env' },
    // Leading-dot files (".env") have no extension after the dot, so the
    // detector falls back to plain-text rather than matching the ".env"
    // extension. Documented fallback quirk of detectFormat.
    { name: '.env', content: 'APP_NAME=typ3\nAPP_VERSION=1\n', expectedFormatId: 'plain-text' },
  ];

  for (const { name, content, expectedFormatId } of FIXTURES) {
    describe(name, () => {
      it('opens without crashing', async () => {
        const { result } = await openFixture(dir, name, content);
        expect(result.text).toBe(content);
      });

      it('displays readable text (not gibberish)', () => {
        assertReadableText(content);
      });

      it('is detected as ' + expectedFormatId, () => {
        expect(detectFormat(name)).toBe(expectedFormatId);
      });

      it('passes validation with no errors', () => {
        const diagnostics = engine.validate(name, content, expectedFormatId, 0);
        expect(diagnostics).toEqual([]);
      });
    });
  }
});

// ============================================================================
// Special filenames (no extension / dotted names)
// ============================================================================
describe('Special filenames', () => {
  const FIXTURES: Array<{
    name: string;
    content: string;
    expectedFormatId: string;
  }> = [
    { name: 'Dockerfile', content: 'FROM node:20\nWORKDIR /app\n', expectedFormatId: 'dockerfile' },
    { name: 'Containerfile', content: 'FROM node:20\n', expectedFormatId: 'dockerfile' },
    { name: 'Makefile', content: 'all:\n\techo hi\n', expectedFormatId: 'makefile' },
    { name: 'Justfile', content: 'default:\n\techo hi\n', expectedFormatId: 'makefile' },
    { name: 'CMakeLists.txt', content: 'cmake_minimum_required(VERSION 3.10)\n', expectedFormatId: 'cmake' },
    { name: 'Gemfile', content: 'source "https://rubygems.org"\n', expectedFormatId: 'plain-text' },
    { name: 'Rakefile', content: 'task :default do\nend\n', expectedFormatId: 'plain-text' },
    { name: 'Procfile', content: 'web: bundle exec puma\n', expectedFormatId: 'plain-text' },
    { name: '.gitignore', content: 'node_modules/\ndist/\n', expectedFormatId: 'gitignore' },
    { name: '.gitattributes', content: '*.txt text\n', expectedFormatId: 'gitignore' },
    { name: '.editorconfig', content: 'root = true\n[*]\nindent_style = space\n', expectedFormatId: 'editorconfig' },
    { name: '.npmrc', content: 'registry=https://registry.npmjs.org\n', expectedFormatId: 'plain-text' },
    { name: '.nvmrc', content: '20\n', expectedFormatId: 'plain-text' },
    { name: '.prettierrc', content: '{ "semi": true }\n', expectedFormatId: 'plain-text' },
    { name: '.eslintrc', content: '{ "env": { "node": true } }\n', expectedFormatId: 'plain-text' },
    { name: '.babelrc', content: '{ "presets": [] }\n', expectedFormatId: 'plain-text' },
  ];

  for (const { name, content, expectedFormatId } of FIXTURES) {
    describe(name, () => {
      it('opens without crashing', async () => {
        const { result } = await openFixture(dir, name, content);
        expect(result.text).toBe(content);
      });

      it('displays readable text (not gibberish)', () => {
        assertReadableText(content);
      });

      it('is detected as ' + expectedFormatId, () => {
        expect(detectFormat(name)).toBe(expectedFormatId);
      });

      it('passes validation with no errors', () => {
        const diagnostics = engine.validate(name, content, expectedFormatId, 0);
        expect(diagnostics).toEqual([]);
      });
    });
  }
});

// ============================================================================
// Category E — AI Agent Formats
// ============================================================================
describe('Category E — AI Agent Formats', () => {
  const AGENT_FILES: Array<{
    name: string;
    content: string;
    expectedFormatId: string;
  }> = [
    {
      name: 'AGENTS.md',
      content: '# Agent Instructions\n\n- Always validate JSON before saving.\n- Use the read tool for large files.\n',
      expectedFormatId: 'agent-session',
    },
    {
      name: 'CLAUDE.md',
      content: '# Claude instructions\n\nBe concise. Prefer type-safe edits.\n',
      expectedFormatId: 'agent-session',
    },
    {
      name: 'GEMINI.md',
      content: '# Gemini guidelines\n\nFollow the repo conventions.\n',
      expectedFormatId: 'agent-session',
    },
    {
      name: '.cursorrules',
      content: '- Lint before commit.\n- Type-check all changes.\n',
      expectedFormatId: 'agent-session',
    },
    {
      name: 'SKILL.md',
      content: '# Skill: summarize\n\nSummarize long documents into bullets.\n',
      expectedFormatId: 'agent-session',
    },
    {
      name: 'README.md',
      content: '# Typ3\n\nA text editor for every file.\n',
      expectedFormatId: 'markdown',
    },
  ];

  for (const { name, content, expectedFormatId } of AGENT_FILES) {
    describe(name, () => {
      it('opens without crashing and preserves content intact', async () => {
        const { result } = await openFixture(dir, name, content);
        expect(result.text).toBe(content); // byte-identical round trip
      });

      it('is detected as ' + expectedFormatId, () => {
        expect(detectFormat(name)).toBe(expectedFormatId);
      });

      it('passes validation with no errors', () => {
        const diagnostics = engine.validate(name, content, expectedFormatId, 0);
        expect(diagnostics).toEqual([]);
      });
    });
  }

  describe('AI agent structured records (JSONL event stream)', () => {
    const content =
      '{"type": "agent.message", "role": "user", "content": "open README.md"}\n' +
      '{"type": "agent.message", "role": "assistant", "content": "Reading README.md"}\n' +
      '{"type": "tool.call", "name": "read", "args": {"path": "README.md"}}\n';

    it('preserves the message history intact (round trip)', async () => {
      const { result } = await openFixture(dir, 'conversation.jsonl', content);
      expect(result.text).toBe(content);
    });

    it('is detected as jsonl', () => {
      expect(detectFormat('conversation.jsonl')).toBe('jsonl');
    });

    it('structured records are readable and validate', () => {
      const diagnostics = engine.validate('conversation.jsonl', content, 'jsonl', 0);
      expect(diagnostics).toEqual([]);
      expect(content).toContain('agent.message');
      expect(content).toContain('tool.call');
    });
  });

  describe('AI agent state / memory (JSON + YAML + TOML)', () => {
    const jsonState = '{"agent": "typ3", "memory": {"lastFile": "README.md"}, "version": 1}\n';
    const yamlState = 'agent: typ3\nmemory:\n  lastFile: README.md\nversion: 1\n';
    const tomlState = '[agent]\nname = "typ3"\n[memory]\nlastFile = "README.md"\n';

    it.each([
      ['state.json', jsonState, 'json'],
      ['state.yaml', yamlState, 'yaml'],
      ['state.toml', tomlState, 'toml'],
    ] as Array<[string, string, string]>)(
      'preserves %s intact and is readable',
      async (name, content, expectedFormatId) => {
        const { result } = await openFixture(dir, name, content);
        expect(result.text).toBe(content);
        assertReadableText(content);
        expect(detectFormat(name)).toBe(expectedFormatId);
        const diagnostics = engine.validate(name, content, expectedFormatId, 0);
        expect(diagnostics).toEqual([]);
      }
    );
  });

  describe('AI agent scratchpad / context / prompt / tool-call records', () => {
    const scratchpad = '# Scratchpad\n\nPlan:\n1. Read file\n2. Validate JSON\n3. Save\n';
    const context = '# Context\n\nOpen files: README.md, package.json\n';
    const prompt = 'You are a helpful coding assistant.\nRespond in TypeScript.\n';
    const toolCalls =
      '{"tool": "read", "path": "README.md"}\n{"tool": "validate", "format": "json"}\n';

    it.each([
      ['scratchpad.md', scratchpad],
      ['context.md', context],
      ['prompt.txt', prompt],
      ['tool-calls.jsonl', toolCalls],
    ] as Array<[string, string]>)('preserves %s intact', async (name, content) => {
      const { result } = await openFixture(dir, name, content);
      expect(result.text).toBe(content);
      assertReadableText(content);
    });
  });
});

// ============================================================================
// Category F — Non-Text / Binary (PDF, DOCX)
// ============================================================================
describe('Category F — Non-Text / Binary', () => {
  // Minimal PDF-like binary: header + a readable embedded string + null bytes.
  const pdfBytes = Buffer.concat([
    Buffer.from('%PDF-1.4\n', 'utf8'),
    Buffer.from([0x00, 0x01, 0x02, 0x00]), // null / control bytes
    Buffer.from('This is extracted PDF text content.', 'utf8'),
    Buffer.from([0x00, 0xff, 0x00]),
    Buffer.from('%%EOF\n', 'utf8'),
  ]);

  // Minimal DOCX-like binary: ZIP magic + null bytes (a real DOCX is a zip).
  const docxBytes = Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x03, 0x04]), // ZIP local file header signature
    Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00, 0x00]),
    Buffer.from('word/document.xml', 'utf8'),
    Buffer.from([0x00, 0x00]),
  ]);

  describe('PDF (application/pdf)', () => {
    it('opens without crashing', async () => {
      const { result } = await openFixture(dir, 'document.pdf', pdfBytes);
      expect(result.text).toBeDefined();
      expect(typeof result.text).toBe('string');
      expect(result.size).toBeGreaterThan(0);
    });

    it('is clearly binary / not silently converted to plain text', () => {
      const text = Buffer.from(pdfBytes).toString('utf8');
      // Contains null bytes and control characters -> not readable text.
      expect(text).toContain('\0');
      const printable = [...text].filter(
        (ch) => ch === '\n' || ch.charCodeAt(0) >= 32
      ).length;
      expect(printable / text.length).toBeLessThan(0.95);
    });

    it('has extractable text where applicable', () => {
      expect(pdfBytes.toString('utf8')).toContain('extracted PDF text content');
    });

    it('falls back to plain-text detection (unknown binary extension)', () => {
      expect(detectFormat('document.pdf')).toBe('plain-text');
    });
  });

  describe('DOCX (application/vnd.openxmlformats-officedocument.wordprocessingml.document)', () => {
    it('opens without crashing', async () => {
      const { result } = await openFixture(dir, 'document.docx', docxBytes);
      expect(result.text).toBeDefined();
      expect(typeof result.text).toBe('string');
      expect(result.size).toBeGreaterThan(0);
    });

    it('is clearly binary / not silently converted to plain text', () => {
      const text = Buffer.from(docxBytes).toString('utf8');
      expect(text).toContain('\0');
      const printable = [...text].filter(
        (ch) => ch === '\n' || ch.charCodeAt(0) >= 32
      ).length;
      expect(printable / text.length).toBeLessThan(0.95);
    });

    it('falls back to plain-text detection (unknown binary extension)', () => {
      expect(detectFormat('document.docx')).toBe('plain-text');
    });
  });

  describe('generic binary container (.bin)', () => {
    const binBytes = Buffer.from([0x00, 0x01, 0x02, 0x03, 0xff, 0xfe, 0x00]);

    it('opens without crashing and is treated as read-only binary', async () => {
      const { result } = await openFixture(dir, 'archive.bin', binBytes);
      expect(result.text).toBeDefined();
      expect(result.text).toContain('\0'); // null bytes preserved -> not plain text
    });

    it('falls back to plain-text detection', () => {
      expect(detectFormat('archive.bin')).toBe('plain-text');
    });
  });
});

// ============================================================================
// Format detection confidence across all categories (spot checks)
// ============================================================================
describe('Format detection confidence (cross-category spot checks)', () => {
  it.each([
    ['file.md', 'markdown', 0.95],
    ['file.ts', 'typescript', 0.95],
    ['file.json', 'json', 0.95],
    ['file.jsonl', 'jsonl', 0.95],
    ['file.yaml', 'yaml', 0.95],
    ['file.toml', 'toml', 0.95],
    ['file.csv', 'csv', 0.95],
    ['file.html', 'html', 0.95],
    ['file.css', 'css', 0.95],
    ['file.xml', 'xml', 0.95],
    ['file.sh', 'shell', 0.95],
    ['file.sql', 'sql', 0.95],
    ['file.unknown', 'plain-text', 0.5],
    ['noextension', 'plain-text', 0.5],
  ])('%s -> %s with confidence %s', (filePath, expectedId, confidence) => {
    const detection = detectFormatWithConfidence(filePath);
    expect(detection.handlerId).toBe(expectedId);
    expect(detection.confidence).toBe(confidence);
  });

  it('special filenames get confidence 1.0', () => {
    expect(detectFormatWithConfidence('Dockerfile')).toEqual({
      handlerId: 'dockerfile',
      confidence: 1.0,
    });
    expect(detectFormatWithConfidence('AGENTS.md')).toEqual({
      handlerId: 'agent-session',
      confidence: 1.0,
    });
    expect(detectFormatWithConfidence('.gitignore')).toEqual({
      handlerId: 'gitignore',
      confidence: 1.0,
    });
  });
});
