import { describe, expect, it } from 'vitest';
import { detectFormat } from '@/registry/detection';
import { ValidationEngineImpl } from '@/validation/engine';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const FIXTURES_DIR = join(__dirname, 'fixtures');

const FIXTURES: Array<{ file: string; formatId: string }> = [
  { file: 'sample.json', formatId: 'json' },
  { file: 'sample.jsonl', formatId: 'jsonl' },
  { file: 'sample.yaml', formatId: 'yaml' },
  { file: 'sample.toml', formatId: 'toml' },
  { file: 'sample.xml', formatId: 'xml' },
  { file: 'sample.csv', formatId: 'csv' },
  { file: 'sample.tsv', formatId: 'tsv' },
  { file: 'sample.env', formatId: 'env' },
  { file: 'sample.diff', formatId: 'diff' },
  { file: 'sample.md', formatId: 'markdown' },
  { file: 'sample.txt', formatId: 'plain-text' },
];

const engine = new ValidationEngineImpl();

describe('format fixtures', () => {
  for (const { file, formatId } of FIXTURES) {
    describe(file, () => {
      let text: string;

      it('is readable text (not binary/gibberish)', () => {
        text = readFileSync(join(FIXTURES_DIR, file), 'utf8');
        expect(text.length).toBeGreaterThan(0);
        // Readable text should contain a high proportion of printable ASCII
        // characters and no NUL bytes.
        expect(text).not.toContain('\0');
        const printable = [...text].filter(
          (ch) => ch === '\n' || ch === '\r' || ch === '\t' || ch.charCodeAt(0) >= 32
        ).length;
        expect(printable / text.length).toBeGreaterThan(0.95);
      });

      it('is detected by the format registry', () => {
        text = readFileSync(join(FIXTURES_DIR, file), 'utf8');
        const detected = detectFormat(join(FIXTURES_DIR, file));
        expect(detected).toBe(formatId);
      });

      it('passes validation with no errors', () => {
        text = readFileSync(join(FIXTURES_DIR, file), 'utf8');
        const diagnostics = engine.validate(file, text, formatId, 0);
        expect(diagnostics).toEqual([]);
      });
    });
  }
});
