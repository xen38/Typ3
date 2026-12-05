import { describe, it, expect } from 'vitest';
import {
  LargeFileManager,
  LargeFileMode,
  type LargeFileConfig,
} from '../../src/editor/large-file';

describe('LargeFileManager.classify', () => {
  it('classifies a small file as normal', () => {
    const manager = new LargeFileManager();
    expect(manager.classify(1000, 10)).toBe(LargeFileMode.Normal);
    expect(manager.classify(4_999_999, 9_999)).toBe(LargeFileMode.Normal);
  });

  it('classifies a file beyond normal thresholds as large', () => {
    const manager = new LargeFileManager();
    expect(manager.classify(6_000_000, 100)).toBe(LargeFileMode.Large);
    expect(manager.classify(1000, 20_000)).toBe(LargeFileMode.Large);
  });

  it('classifies a file beyond large thresholds as extremely-large', () => {
    const manager = new LargeFileManager();
    expect(manager.classify(60_000_000, 100)).toBe(LargeFileMode.ExtremelyLarge);
    expect(manager.classify(1000, 200_000)).toBe(LargeFileMode.ExtremelyLarge);
  });
});

describe('LargeFileManager.isReadOnly', () => {
  it('returns false for normal/large and true for extremely-large by default', () => {
    const manager = new LargeFileManager();
    expect(manager.isReadOnly(LargeFileMode.Normal)).toBe(false);
    expect(manager.isReadOnly(LargeFileMode.Large)).toBe(false);
    expect(manager.isReadOnly(LargeFileMode.ExtremelyLarge)).toBe(true);
  });

  it('respects a custom readOnlyBeyond config', () => {
    const config: LargeFileConfig = {
      normalMaxLines: 10_000,
      largeMaxLines: 100_000,
      normalMaxBytes: 5_000_000,
      largeMaxBytes: 50_000_000,
      chunkSizeLines: 5_000,
      windowLines: 100,
      readOnlyBeyond: LargeFileMode.Large,
    };
    const manager = new LargeFileManager(config);
    expect(manager.isReadOnly(LargeFileMode.Normal)).toBe(false);
    expect(manager.isReadOnly(LargeFileMode.Large)).toBe(true);
    expect(manager.isReadOnly(LargeFileMode.ExtremelyLarge)).toBe(true);

    const readOnlyEverything = new LargeFileManager({
      readOnlyBeyond: LargeFileMode.Normal,
    });
    expect(readOnlyEverything.isReadOnly(LargeFileMode.Normal)).toBe(true);
  });
});

describe('LargeFileManager.getWindow', () => {
  it('returns a centered window clamped to the valid range', () => {
    const manager = new LargeFileManager();
    expect(manager.getWindow(1000, 100)).toEqual({ start: 50, end: 150 });
  });

  it('clamps the window start to 0 near the beginning', () => {
    const manager = new LargeFileManager();
    expect(manager.getWindow(1000, 10)).toEqual({ start: 0, end: 100 });
  });

  it('clamps the window end to lineCount near the end', () => {
    const manager = new LargeFileManager();
    expect(manager.getWindow(1000, 995)).toEqual({ start: 900, end: 1000 });
  });

  it('returns an empty window for an empty document', () => {
    const manager = new LargeFileManager();
    expect(manager.getWindow(0, 0)).toEqual({ start: 0, end: 0 });
  });

  it('clamps a center line outside the document range', () => {
    const manager = new LargeFileManager();
    expect(manager.getWindow(1000, 5000)).toEqual({ start: 900, end: 1000 });
    expect(manager.getWindow(1000, -100)).toEqual({ start: 0, end: 100 });
  });
});

describe('LargeFileManager.readChunks', () => {
  it('splits text into line-based chunks of the given size', () => {
    const manager = new LargeFileManager({ chunkSizeLines: 2 });
    const chunks = manager.readChunks('a\nb\nc\nd\ne\n');
    expect(chunks).toEqual(['a\nb\n', 'c\nd\n', 'e\n']);
  });

  it('preserves content when chunks are rejoined', () => {
    const manager = new LargeFileManager({ chunkSizeLines: 3 });
    const text = 'line one\r\nline two\nline three\nline four';
    expect(manager.readChunks(text).join('')).toBe(text);
  });

  it('returns an empty array for empty text', () => {
    const manager = new LargeFileManager();
    expect(manager.readChunks('')).toEqual([]);
  });
});

describe('LargeFileManager.validateInChunks', () => {
  it('calls validateFn for each chunk with the correct offset', () => {
    const manager = new LargeFileManager({ chunkSizeLines: 2 });
    const text = 'a\nb\nc\nd\ne\n';
    const calls: { chunk: string; offset: number }[] = [];
    manager.validateInChunks(text, (chunk, offset) => {
      calls.push({ chunk, offset });
    });
    expect(calls).toEqual([
      { chunk: 'a\nb\n', offset: 0 },
      { chunk: 'c\nd\n', offset: 4 },
      { chunk: 'e\n', offset: 8 },
    ]);
  });
});

describe('LargeFileManager.shouldLazyValidate / shouldVirtualize', () => {
  const manager = new LargeFileManager();

  it('lazy-validates large and extremely-large documents only', () => {
    expect(manager.shouldLazyValidate(LargeFileMode.Normal)).toBe(false);
    expect(manager.shouldLazyValidate(LargeFileMode.Large)).toBe(true);
    expect(manager.shouldLazyValidate(LargeFileMode.ExtremelyLarge)).toBe(true);
  });

  it('virtualizes only extremely-large documents', () => {
    expect(manager.shouldVirtualize(LargeFileMode.Normal)).toBe(false);
    expect(manager.shouldVirtualize(LargeFileMode.Large)).toBe(false);
    expect(manager.shouldVirtualize(LargeFileMode.ExtremelyLarge)).toBe(true);
  });
});
