import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { readFile } from '../../src/io/read';
import { atomicWrite } from '../../src/io/atomic-write';

describe('Performance - large file operations', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'typ3-perf-'));
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it('reads a large file (>5MB) within reasonable time', async () => {
    const filePath = path.join(testDir, 'large.txt');
    const lines: string[] = [];
    for (let i = 0; i < 100_000; i++) {
      lines.push(`line ${i}: this is some sample text for performance testing`);
    }
    const content = lines.join('\n') + '\n';
    await fs.writeFile(filePath, content, 'utf8');

    const start = process.hrtime.bigint();
    const result = await readFile(filePath);
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1_000_000;

    expect(result.text).toBe(content);
    expect(result.encoding.charset).toBe('UTF-8');
    expect(elapsedMs).toBeLessThan(5000);
  }, 10000);

  it('writes a large file (>5MB) atomically within reasonable time', async () => {
    const filePath = path.join(testDir, 'large-write.txt');
    const lines: string[] = [];
    for (let i = 0; i < 100_000; i++) {
      lines.push(`line ${i}: performance test content`);
    }
    const content = lines.join('\n') + '\n';

    const start = process.hrtime.bigint();
    await atomicWrite(filePath, content, { lineEndings: 'LF' });
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1_000_000;

    expect(elapsedMs).toBeLessThan(10000);

    const result = await readFile(filePath);
    expect(result.text).toBe(content);
  }, 15000);

  it('reads back a large file preserving all content', async () => {
    const filePath = path.join(testDir, 'large-roundtrip.txt');
    const lines: string[] = [];
    for (let i = 0; i < 50_000; i++) {
      lines.push(`line ${i}: content with some variety ${i % 100}`);
    }
    const content = lines.join('\n') + '\n';
    await atomicWrite(filePath, content, { lineEndings: 'LF' });

    const result = await readFile(filePath);
    expect(result.text).toBe(content);
    expect(result.size).toBe(Buffer.byteLength(content, 'utf8'));
  }, 15000);
});

describe('Performance - JSONL with many records', () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = await fs.mkdtemp(path.join(os.tmpdir(), 'typ3-jsonl-perf-'));
  });

  afterEach(async () => {
    await fs.rm(testDir, { recursive: true, force: true });
  });

  it('reads a JSONL file with 10,000 records', async () => {
    const filePath = path.join(testDir, 'many-records.jsonl');
    const records: string[] = [];
    for (let i = 0; i < 10_000; i++) {
      records.push(
        JSON.stringify({
          id: i,
          timestamp: `2026-12-05T${String(i % 24).padStart(2, '0')}:00:00Z`,
          role: i % 2 === 0 ? 'user' : 'assistant',
          content: `record number ${i} with some content`,
        })
      );
    }
    const content = records.join('\n') + '\n';
    await fs.writeFile(filePath, content, 'utf8');

    const start = process.hrtime.bigint();
    const result = await readFile(filePath);
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1_000_000;

    expect(result.text).toBe(content);
    const lineCount = result.text.split('\n').length - 1;
    expect(lineCount).toBe(10_000);
    expect(elapsedMs).toBeLessThan(5000);
  }, 10000);

  it('appends records to a JSONL file via read-modify-write', async () => {
    const filePath = path.join(testDir, 'append-jsonl.jsonl');
    const initial: string[] = [];
    for (let i = 0; i < 5_000; i++) {
      initial.push(JSON.stringify({ id: i, type: 'initial' }));
    }
    await atomicWrite(filePath, initial.join('\n') + '\n', { lineEndings: 'LF' });

    // Read existing, append new records, write back (simulates append semantics)
    const existing = await readFile(filePath);
    const appended: string[] = [];
    for (let i = 5_000; i < 10_000; i++) {
      appended.push(JSON.stringify({ id: i, type: 'appended' }));
    }
    const combined = existing.text + appended.join('\n') + '\n';
    await atomicWrite(filePath, combined, { lineEndings: 'LF' });

    const result = await readFile(filePath);
    const lines = result.text.split('\n').filter(Boolean);
    expect(lines.length).toBe(10_000);
    // Verify last record is appended
    const last = JSON.parse(lines[lines.length - 1]!);
    expect(last.type).toBe('appended');
    expect(last.id).toBe(9999);
  }, 10000);
});