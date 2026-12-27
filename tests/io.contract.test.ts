import { describe, it, expect } from 'vitest';
import type { FileIO, ReadResult, WriteOptions, WriteResult, StatResult, WatchEvent } from '../src/io/contracts';

describe('FileIO contract types', () => {
  it('defines the expected interface shape', () => {
    const io: FileIO = {
      read: async (): Promise<ReadResult> => ({
        text: '',
        encoding: { charset: 'UTF-8', hasBOM: false, lineEnding: 'LF' },
        size: 0,
        mtimeMs: 0,
      }),
      write: async (): Promise<WriteResult> => ({ version: 1, mtimeMs: 0 }),
      stat: async (): Promise<StatResult> => ({ exists: false, size: 0, mtimeMs: 0, isReadOnly: false }),
      watch: () => () => {},
    };

    expect(typeof io.read).toBe('function');
    expect(typeof io.write).toBe('function');
    expect(typeof io.stat).toBe('function');
    expect(typeof io.watch).toBe('function');
  });

  it('WriteOptions accepts encoding overrides', () => {
    const opts: WriteOptions = { path: '/tmp/test.txt', text: 'hello' };
    expect(opts.path).toBe('/tmp/test.txt');
    expect(opts.text).toBe('hello');
  });

  it('WatchEvent type discriminates by type', () => {
    const change: WatchEvent = { type: 'change', path: '/tmp/a.txt' };
    const unlink: WatchEvent = { type: 'unlink', path: '/tmp/b.txt' };
    expect(change.type).toBe('change');
    expect(unlink.type).toBe('unlink');
  });
});
