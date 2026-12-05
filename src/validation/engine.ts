/**
 * Validation engine for Typ3 (Phase 2).
 *
 * Provides built-in validators for the JSON family and JSONL formats, a
 * pluggable validator registry for format handlers, and per-document
 * diagnostic caching keyed by docId + text + formatId.
 */

import type { Diagnostic, ValidationEngine } from './diagnostic';

interface CacheEntry {
  text: string;
  diagnostics: Diagnostic[];
}

function extractJsonPosition(message: string): number | null {
  const match = /at position (\d+)/.exec(message);
  return match === null ? null : Number(match[1]);
}

function offsetToLineCol(text: string, offset: number): { line: number; col: number } {
  const clamped = Math.min(Math.max(offset, 0), text.length);
  const line = text.slice(0, clamped).split('\n').length - 1;
  const lastNewline = text.lastIndexOf('\n', clamped - 1);
  const col = clamped - (lastNewline === -1 ? 0 : lastNewline + 1);
  return { line, col };
}

function jsonSyntaxDiagnostic(text: string, error: unknown): Diagnostic {
  const message = error instanceof Error ? error.message : String(error);
  const position = extractJsonPosition(message);
  const { line, col } = position === null ? { line: 0, col: 0 } : offsetToLineCol(text, position);
  return {
    ruleId: 'json.syntax',
    message,
    severity: 'error',
    startLine: line,
    startCol: col,
    endLine: line,
    endCol: col + 1,
    version: 0,
  };
}

function validateJson(text: string): Diagnostic[] {
  try {
    JSON.parse(text);
    return [];
  } catch (error) {
    return [jsonSyntaxDiagnostic(text, error)];
  }
}

function validateJsonl(text: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const lines = text.split(/\r?\n/);
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const lineText = lines[lineIndex]!;
    if (lineText.trim() === '') {
      continue;
    }
    try {
      JSON.parse(lineText);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const position = extractJsonPosition(message);
      const col = position === null ? 0 : offsetToLineCol(lineText, position).col;
      diagnostics.push({
        ruleId: 'jsonl.line',
        message,
        severity: 'error',
        startLine: lineIndex,
        startCol: col,
        endLine: lineIndex,
        endCol: col + 1,
        version: 0,
      });
    }
  }
  return diagnostics;
}

function validatePlain(): Diagnostic[] {
  return [];
}

function builtinValidator(formatId: string): (text: string) => Diagnostic[] {
  switch (formatId) {
    case 'json':
    case 'jsonc':
    case 'json5':
      return validateJson;
    case 'jsonl':
      return validateJsonl;
    case 'plain-text':
    case 'markdown':
    default:
      return validatePlain;
  }
}

export class ValidationEngineImpl implements ValidationEngine {
  private validators = new Map<string, (text: string) => Diagnostic[]>();
  private cache = new Map<string, CacheEntry>();

  validate(docId: string, text: string, formatId: string, version: number = 0): Diagnostic[] {
    const key = `${docId}\0${formatId}`;
    const entry = this.cache.get(key);
    if (entry !== undefined && entry.text === text) {
      return entry.diagnostics.map((diagnostic) => ({ ...diagnostic, version }));
    }

    const validator = this.validators.get(formatId) ?? builtinValidator(formatId);
    const diagnostics = validator(text).map((diagnostic) => ({ ...diagnostic, version }));
    this.cache.set(key, { text, diagnostics });
    return diagnostics;
  }

  clear(docId: string): void {
    const prefix = `${docId}\0`;
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
      }
    }
  }

  registerValidator(formatId: string, validator: (text: string) => Diagnostic[]): void {
    this.validators.set(formatId, validator);
  }
}
