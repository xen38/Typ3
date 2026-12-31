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

/** Remove trailing commas in objects/arrays (JSON5 / JSONC relaxation). */
function stripTrailingCommas(text: string): string {
  return text.replace(/,(\s*[}\]])/g, '$1');
}

/** Strip line comments and block comments (JSONC / JSON5 relaxation). */
function stripComments(text: string): string {
  return text
    .replace(/\/\/[^\n\r]*/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');
}

function validateJsonStrict(text: string): Diagnostic[] {
  try {
    JSON.parse(text);
    return [];
  } catch (error) {
    return [jsonSyntaxDiagnostic(text, error)];
  }
}

function validateJsonc(text: string): Diagnostic[] {
  try {
    JSON.parse(stripComments(text));
    return [];
  } catch (error) {
    return [jsonSyntaxDiagnostic(text, error)];
  }
}

function validateJson5(text: string): Diagnostic[] {
  try {
    JSON.parse(stripTrailingCommas(stripComments(text)));
    return [];
  } catch (error) {
    return [jsonSyntaxDiagnostic(text, error)];
  }
}

/** Sniff the delimiter from the first non-empty line (comma vs tab). */
function sniffDelimiter(text: string): ',' | '\t' {
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    if (line.trim() === '') continue;
    const tabs = (line.match(/\t/g) || []).length;
    const commas = (line.match(/,/g) || []).length;
    return tabs > commas ? '\t' : ',';
  }
  return ',';
}

function validateCsv(text: string): Diagnostic[] {
  return validateDelimited(text, sniffDelimiter(text), 'csv.columns');
}

function validateTsv(text: string): Diagnostic[] {
  return validateDelimited(text, sniffDelimiter(text), 'csv.columns');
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

/** Lightweight brace-balance validator for C-family languages.
 *
 * Braces inside string literals ('', "", ``) and comments (single-line //
 * and multi-line comments) are ignored so they don't produce false
 * "unmatched bracket" diagnostics.
 */
function validateBraces(text: string, ruleId: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const stack: { ch: string; line: number; col: number }[] = [];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  const lines = text.split(/\r?\n/);

  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inTemplate = false;
  let inBlockComment = false;

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex]!;
    let inLineComment = false;
    let i = 0;
    while (i < line.length) {
      const ch = line[i]!;
      const next = line[i + 1];

      if (!inSingleQuote && !inDoubleQuote && !inTemplate && !inBlockComment) {
        if (ch === '/' && next === '/') {
          inLineComment = true;
        } else if (ch === '/' && next === '*') {
          inBlockComment = true;
          i += 2;
          continue;
        }
      }

      if (inLineComment || inBlockComment) {
        if (inBlockComment && ch === '*' && next === '/') {
          inBlockComment = false;
          i += 2;
          continue;
        }
        i += 1;
        continue;
      }

      if (inSingleQuote) {
        if (ch === '\\') { i += 2; continue; }
        if (ch === "'") inSingleQuote = false;
        i += 1;
        continue;
      }
      if (inDoubleQuote) {
        if (ch === '\\') { i += 2; continue; }
        if (ch === '"') inDoubleQuote = false;
        i += 1;
        continue;
      }
      if (inTemplate) {
        if (ch === '\\') { i += 2; continue; }
        if (ch === '`') inTemplate = false;
        i += 1;
        continue;
      }

      if (ch === "'") { inSingleQuote = true; i += 1; continue; }
      if (ch === '"') { inDoubleQuote = true; i += 1; continue; }
      if (ch === '`') { inTemplate = true; i += 1; continue; }

      if (ch === '(' || ch === '[' || ch === '{') {
        stack.push({ ch, line: lineIndex, col: i });
      } else if (ch === ')' || ch === ']' || ch === '}') {
        const top = stack.pop();
        if (top === undefined || top.ch !== pairs[ch]) {
          diagnostics.push({
            ruleId,
            message: `unmatched closing bracket ${ch}`,
            severity: 'error',
            startLine: lineIndex,
            startCol: i,
            endLine: lineIndex,
            endCol: i + 1,
            version: 0,
          });
        }
      }
      i += 1;
    }
  }
  for (const entry of stack) {
    diagnostics.push({
      ruleId,
      message: `unclosed opening bracket ${entry.ch}`,
      severity: 'error',
      startLine: entry.line,
      startCol: entry.col,
      endLine: entry.line,
      endCol: entry.col + 1,
      version: 0,
    });
  }
  return diagnostics;
}

function validatePython(text: string): Diagnostic[] {
  return validateBraces(text, 'python.syntax');
}

function validateRuby(text: string): Diagnostic[] {
  const diagnostics = validateBraces(text, 'ruby.syntax');
  const lines = text.split(/\r?\n/);
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    // Ruby: check for unbalanced `end` is complex; keep to brace balance only.
    // Skip comment lines starting with #.
  }
  return diagnostics;
}

function validateLua(text: string): Diagnostic[] {
  return validateBraces(text, 'lua.syntax');
}

function validateShell(text: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const lines = text.split(/\r?\n/);
  const openIf = /^\s*if\b/;
  const openCase = /^\s*case\b/;
  const closeFi = /^\s*fi\b/;
  const closeEsac = /^\s*esac\b/;
  let ifCount = 0;
  let caseCount = 0;
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex]!;
    if (openIf.test(line)) ifCount += 1;
    if (closeFi.test(line)) {
      if (ifCount === 0) {
        diagnostics.push({
          ruleId: 'shell.syntax',
          message: 'fi without matching if',
          severity: 'error',
          startLine: lineIndex,
          startCol: 0,
          endLine: lineIndex,
          endCol: line.length,
          version: 0,
        });
      } else {
        ifCount -= 1;
      }
    }
    if (openCase.test(line)) caseCount += 1;
    if (closeEsac.test(line)) {
      if (caseCount === 0) {
        diagnostics.push({
          ruleId: 'shell.syntax',
          message: 'esac without matching case',
          severity: 'error',
          startLine: lineIndex,
          startCol: 0,
          endLine: lineIndex,
          endCol: line.length,
          version: 0,
        });
      } else {
        caseCount -= 1;
      }
    }
  }
  if (ifCount > 0) {
    diagnostics.push({
      ruleId: 'shell.syntax',
      message: 'unclosed if block',
      severity: 'error',
      startLine: lines.length - 1,
      startCol: 0,
      endLine: lines.length - 1,
      endCol: lines[lines.length - 1]!.length,
      version: 0,
    });
  }
  if (caseCount > 0) {
    diagnostics.push({
      ruleId: 'shell.syntax',
      message: 'unclosed case block',
      severity: 'error',
      startLine: lines.length - 1,
      startCol: 0,
      endLine: lines.length - 1,
      endCol: lines[lines.length - 1]!.length,
      version: 0,
    });
  }
  return diagnostics;
}

function validateGraphql(text: string): Diagnostic[] {
  return validateBraces(text, 'graphql.syntax');
}

function validateYaml(text: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const lines = text.split(/\r?\n/);
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex]!;
    // YAML forbids tab characters for indentation.
    if (/^\t/.test(line)) {
      diagnostics.push({
        ruleId: 'yaml.indent',
        message: 'YAML does not allow tab characters for indentation',
        severity: 'error',
        startLine: lineIndex,
        startCol: 0,
        endLine: lineIndex,
        endCol: 1,
        version: 0,
      });
    }
    // Detect unbalanced double or single quotes on the same line.
    const doubleQuotes = (line.match(/"/g) || []).length;
    const singleQuotes = (line.match(/'/g) || []).length;
    if (doubleQuotes % 2 !== 0 || singleQuotes % 2 !== 0) {
      diagnostics.push({
        ruleId: 'yaml.quote',
        message: 'unbalanced quotes',
        severity: 'error',
        startLine: lineIndex,
        startCol: 0,
        endLine: lineIndex,
        endCol: line.length,
        version: 0,
      });
    }
  }
  return diagnostics;
}

function validateToml(text: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const lines = text.split(/\r?\n/);
  const sectionRe = /^\[([^\]]+)\]$/;
  const kvRe = /^[A-Za-z0-9_-]+\s*=/;
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const trimmed = lines[lineIndex]!.trim();
    if (trimmed === '' || trimmed.startsWith('#')) {
      continue;
    }
    if (!sectionRe.test(trimmed) && !kvRe.test(trimmed)) {
      diagnostics.push({
        ruleId: 'toml.syntax',
        message: 'invalid TOML line',
        severity: 'error',
        startLine: lineIndex,
        startCol: 0,
        endLine: lineIndex,
        endCol: lines[lineIndex]!.length,
        version: 0,
      });
    }
  }
  return diagnostics;
}

function validateXml(text: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const lines = text.split(/\r?\n/);
  const stack: { tag: string; line: number }[] = [];
  const tagRe = /<(\/?)([A-Za-z][A-Za-z0-9-]*)([^>]*)?>/g;
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex]!;
    let match: RegExpExecArray | null;
    tagRe.lastIndex = 0;
    while ((match = tagRe.exec(line)) !== null) {
      const isClosing = match[1] === '/';
      const tag = match[2]!;
      const full = match[0]!;
      const selfClosing = full.trim().endsWith('/>');
      if (isClosing) {
        const top = stack.pop();
        if (top === undefined || top.tag !== tag) {
          diagnostics.push({
            ruleId: 'xml.tag',
            message: `unmatched closing tag </${tag}>`,
            severity: 'error',
            startLine: lineIndex,
            startCol: match.index,
            endLine: lineIndex,
            endCol: match.index + full.length,
            version: 0,
          });
        }
      } else if (!selfClosing) {
        stack.push({ tag, line: lineIndex });
      }
    }
  }
  for (const entry of stack) {
    diagnostics.push({
      ruleId: 'xml.tag',
      message: `unclosed tag <${entry.tag}>`,
      severity: 'error',
      startLine: entry.line,
      startCol: 0,
      endLine: entry.line,
      endCol: 0,
      version: 0,
    });
  }
  return diagnostics;
}

function validateDelimited(
  text: string,
  delimiter: string,
  ruleId: string
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const lines = text.split(/\r?\n/);
  let expected: number | null = null;
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex]!;
    if (line.trim() === '') {
      continue;
    }
    const columns = line.split(delimiter).length;
    if (expected === null) {
      expected = columns;
    } else if (columns !== expected) {
      diagnostics.push({
        ruleId,
        message: 'inconsistent column count',
        severity: 'error',
        startLine: lineIndex,
        startCol: 0,
        endLine: lineIndex,
        endCol: line.length,
        version: 0,
      });
    }
  }
  return diagnostics;
}

function validateEnv(text: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const lines = text.split(/\r?\n/);
  const kvRe = /^[A-Za-z_][A-Za-z0-9_]*=.*/;
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const trimmed = lines[lineIndex]!.trim();
    if (trimmed === '' || trimmed.startsWith('#') || trimmed.startsWith('//')) {
      continue;
    }
    if (!kvRe.test(trimmed)) {
      diagnostics.push({
        ruleId: 'env.syntax',
        message: 'invalid env line (expected KEY=VALUE)',
        severity: 'error',
        startLine: lineIndex,
        startCol: 0,
        endLine: lineIndex,
        endCol: lines[lineIndex]!.length,
        version: 0,
      });
    }
  }
  return diagnostics;
}

function validateIni(text: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const lines = text.split(/\r?\n/);
  const sectionRe = /^\[[^\]]*\]$/;
  const kvRe = /^[A-Za-z0-9_.-]+\s*[:=].*/;
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const trimmed = lines[lineIndex]!.trim();
    if (trimmed === '' || trimmed.startsWith('#') || trimmed.startsWith(';')) {
      continue;
    }
    if (!sectionRe.test(trimmed) && !kvRe.test(trimmed)) {
      diagnostics.push({
        ruleId: 'ini.syntax',
        message: 'invalid INI line (expected [section] or key=value)',
        severity: 'error',
        startLine: lineIndex,
        startCol: 0,
        endLine: lineIndex,
        endCol: lines[lineIndex]!.length,
        version: 0,
      });
    }
  }
  return diagnostics;
}

function validateSql(text: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const lines = text.split(/\r?\n/);
  let parenDepth = 0;
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex]!;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i]!;
      if (ch === '(') parenDepth += 1;
      else if (ch === ')') {
        parenDepth -= 1;
        if (parenDepth < 0) {
          diagnostics.push({
            ruleId: 'sql.syntax',
            message: 'unmatched closing parenthesis',
            severity: 'error',
            startLine: lineIndex,
            startCol: i,
            endLine: lineIndex,
            endCol: i + 1,
            version: 0,
          });
          parenDepth = 0;
        }
      }
    }
    if (parenDepth < 0) parenDepth = 0;
  }
  if (parenDepth > 0) {
    diagnostics.push({
      ruleId: 'sql.syntax',
      message: 'unclosed parenthesis',
      severity: 'error',
      startLine: lines.length - 1,
      startCol: lines[lines.length - 1]!.length,
      endLine: lines.length - 1,
      endCol: lines[lines.length - 1]!.length,
      version: 0,
    });
  }
  return diagnostics;
}

const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
  'meta', 'param', 'source', 'track', 'wbr',
]);

function validateHtml(text: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const lines = text.split(/\r?\n/);
  const stack: { tag: string; line: number }[] = [];
  const tagRe = /<(\/?)([A-Za-z][A-Za-z0-9-]*)([^>]*)?>/g;
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex]!;
    let match: RegExpExecArray | null;
    tagRe.lastIndex = 0;
    while ((match = tagRe.exec(line)) !== null) {
      const isClosing = match[1] === '/';
      const tag = match[2]!.toLowerCase();
      const full = match[0]!;
      const selfClosing = full.trim().endsWith('/>');
      if (VOID_ELEMENTS.has(tag)) continue;
      if (isClosing) {
        const top = stack.pop();
        if (top === undefined || top.tag !== tag) {
          diagnostics.push({
            ruleId: 'html.tag',
            message: `unmatched closing tag </${tag}>`,
            severity: 'error',
            startLine: lineIndex,
            startCol: match.index,
            endLine: lineIndex,
            endCol: match.index + full.length,
            version: 0,
          });
        }
      } else if (!selfClosing) {
        stack.push({ tag, line: lineIndex });
      }
    }
  }
  for (const entry of stack) {
    diagnostics.push({
      ruleId: 'html.tag',
      message: `unclosed tag <${entry.tag}>`,
      severity: 'error',
      startLine: entry.line,
      startCol: 0,
      endLine: entry.line,
      endCol: 0,
      version: 0,
    });
  }
  return diagnostics;
}

function validateCss(text: string): Diagnostic[] {
  return validateBraces(text, 'css.syntax');
}

function validateDiff(text: string): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const lines = text.split(/\r?\n/);
  const okRe =
    /^( |\+|-|\\|--- |\+\+\+ |@@ |diff |index |Binary |$)/;
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex]!;
    if (!okRe.test(line)) {
      diagnostics.push({
        ruleId: 'diff.syntax',
        message: 'invalid diff line',
        severity: 'warning',
        startLine: lineIndex,
        startCol: 0,
        endLine: lineIndex,
        endCol: line.length,
        version: 0,
      });
    }
  }
  return diagnostics;
}

function builtinValidator(formatId: string): (text: string) => Diagnostic[] {
  switch (formatId) {
    case 'json':
      return validateJsonStrict;
    case 'jsonc':
      return validateJsonc;
    case 'json5':
      return validateJson5;
    case 'jsonl':
      return validateJsonl;
    case 'yaml':
      return validateYaml;
    case 'toml':
      return validateToml;
    case 'xml':
    case 'svg':
      return validateXml;
    case 'csv':
      return validateCsv;
    case 'tsv':
      return validateTsv;
    case 'env':
      return validateEnv;
    case 'diff':
    case 'patch':
      return validateDiff;
    case 'javascript':
    case 'jsx':
    case 'mjs':
    case 'cjs':
    case 'typescript':
    case 'tsx':
      return (text: string) => validateBraces(text, 'typescript.syntax');
    case 'c':
    case 'cpp':
      return (text: string) => validateBraces(text, 'cpp.syntax');
    case 'java':
      return (text: string) => validateBraces(text, 'java.syntax');
    case 'csharp':
      return (text: string) => validateBraces(text, 'csharp.syntax');
    case 'go':
      return (text: string) => validateBraces(text, 'go.syntax');
    case 'rust':
      return (text: string) => validateBraces(text, 'rust.syntax');
    case 'php':
      return (text: string) => validateBraces(text, 'php.syntax');
    case 'dart':
      return (text: string) => validateBraces(text, 'dart.syntax');
    case 'swift':
      return (text: string) => validateBraces(text, 'swift.syntax');
    case 'kotlin':
      return (text: string) => validateBraces(text, 'kotlin.syntax');
    case 'scala':
      return (text: string) => validateBraces(text, 'scala.syntax');
    case 'python':
    case 'pyw':
      return validatePython;
    case 'ruby':
    case 'rb':
      return validateRuby;
    case 'lua':
      return validateLua;
    case 'sh':
    case 'bash':
    case 'zsh':
    case 'fish':
    case 'shell':
    case 'ps1':
    case 'psm1':
    case 'psd1':
    case 'bat':
    case 'cmd':
      return validateShell;
    case 'graphql':
    case 'gql':
      return validateGraphql;
    case 'ini':
    case 'properties':
      return validateIni;
    case 'sql':
      return validateSql;
    case 'html':
      return validateHtml;
    case 'css':
      return validateCss;
    case 'plain-text':
    case 'markdown':
    case 'r':
    case 'julia':
    case 'perl':
    case 'haskell':
    case 'zig':
    case 'asm':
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
