import { describe, expect, it } from 'vitest';
import { LargeFileManager, LargeFileMode } from './large-file';

describe('LargeFileManager.classify', () => {
  const manager = new LargeFileManager();

  it('classifies small file as Normal', () => {
    expect(manager.classify(1000, 10)).toBe(LargeFileMode.Normal);
  });

  it('classifies large lines as Large', () => {
    expect(manager.classify(1000, 20_000)).toBe(LargeFileMode.Large);
  });

  it('classifies huge bytes as ExtremelyLarge', () => {
    expect(manager.classify(60_000_000, 100)).toBe(LargeFileMode.ExtremelyLarge);
  });

  it('classifies huge lines as ExtremelyLarge', () => {
    expect(manager.classify(1000, 200_000)).toBe(LargeFileMode.ExtremelyLarge);
  });
});

describe('LargeFileManager.isReadOnly', () => {
  const manager = new LargeFileManager();

  it('returns true for ExtremelyLarge (default readOnlyBeyond)', () => {
    expect(manager.isReadOnly(LargeFileMode.ExtremelyLarge)).toBe(true);
  });

  it('returns false for Normal', () => {
    expect(manager.isReadOnly(LargeFileMode.Normal)).toBe(false);
    expect(manager.isReadOnly(LargeFileMode.Large)).toBe(false);
  });
});

describe('LargeFileManager.getWindow', () => {
  const manager = new LargeFileManager();

  it('computes start/end around center line', () => {
    expect(manager.getWindow(1000, 500)).toEqual({ start: 450, end: 550 });
  });

  it('clamps start to 0 near top', () => {
    expect(manager.getWindow(1000, 10)).toEqual({ start: 0, end: 100 });
  });

  it('clamps end to lineCount near bottom', () => {
    expect(manager.getWindow(1000, 990)).toEqual({ start: 900, end: 1000 });
  });

  it('clamps both bounds for tiny files', () => {
    expect(manager.getWindow(10, 5)).toEqual({ start: 0, end: 10 });
  });
});

describe('LargeFileManager.readChunks', () => {
  const manager = new LargeFileManager();

  it('splits text into chunks of chunkSizeLines', () => {
    const text = 'line1\nline2\nline3\nline4\nline5\n';
    const chunks = manager.readChunks(text, 2);
    expect(chunks.length).toBe(3);
    expect(chunks[0]).toBe('line1\nline2\n');
    expect(chunks[1]).toBe('line3\nline4\n');
    expect(chunks[2]).toBe('line5\n');
  });

  it('uses default chunk size when not provided', () => {
    const text = 'x\n'.repeat(12_000);
    const chunks = manager.readChunks(text);
    expect(chunks.length).toBe(3); // 12000 / 5000 -> 3 chunks
  });
});

describe('LargeFileManager.validateInChunks', () => {
  const manager = new LargeFileManager();

  it('calls validateFn for each chunk with offset', () => {
    const text = 'a\nb\nc\nd\ne\n';
    const calls: { chunk: string; offset: number }[] = [];
    manager.validateInChunks(text, (chunk, offset) => {
      calls.push({ chunk, offset });
    });
    expect(calls.length).toBe(1);
    expect(calls[0]).toEqual({ chunk: text, offset: 0 });
  });
});

describe('LargeFileManager.shouldLazyValidate', () => {
  const manager = new LargeFileManager();

  it('returns true for Large and ExtremelyLarge', () => {
    expect(manager.shouldLazyValidate(LargeFileMode.Large)).toBe(true);
    expect(manager.shouldLazyValidate(LargeFileMode.ExtremelyLarge)).toBe(true);
  });

  it('returns false for Normal', () => {
    expect(manager.shouldLazyValidate(LargeFileMode.Normal)).toBe(false);
  });
});

describe('LargeFileManager.shouldVirtualize', () => {
  const manager = new LargeFileManager();

  it('returns true only for ExtremelyLarge', () => {
    expect(manager.shouldVirtualize(LargeFileMode.ExtremelyLarge)).toBe(true);
    expect(manager.shouldVirtualize(LargeFileMode.Normal)).toBe(false);
    expect(manager.shouldVirtualize(LargeFileMode.Large)).toBe(false);
  });
});
