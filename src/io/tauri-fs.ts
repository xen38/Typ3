/**
 * Tauri invoke-based filesystem adapter implementing the FileIO contract.
 *
 * Wraps the Rust backend commands (read_file, write_file, stat_file,
 * watch_start, watch_stop) behind the FileIO interface. Works on both
 * Linux and Windows since the Rust commands use std::fs and std::path.
 *
 * Watch is implemented via Tauri's event system: the Rust backend polls
 * the file and emits "typ3-file-event" events which this adapter forwards
 * to the caller's onEvent callback.
 */

import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type {
  FileIO,
  ReadResult,
  WriteOptions,
  WriteResult,
  StatResult,
  WatchEvent,
} from './contracts';

const WATCH_EVENT = 'typ3-file-event';

/** Tauri implementation of FileIO. */
export class TauriFileIO implements FileIO {
  async read(path: string): Promise<ReadResult> {
    return invoke<ReadResult>('read_file', { path });
  }

  async readBuffer(path: string): Promise<Uint8Array> {
    return invoke<Uint8Array>('read_buffer', { path });
  }

  async write(opts: WriteOptions): Promise<WriteResult> {
    if (opts.bytes) {
      const b64 = typeof btoa !== 'undefined'
        ? btoa(opts.bytes.reduce((acc, b) => acc + String.fromCharCode(b), ''))
        : Buffer.from(opts.bytes).toString('base64');
      return invoke<WriteResult>('write_file', {
        ...opts,
        bytes: b64,
      } as unknown as Record<string, unknown>);
    }
    return invoke<WriteResult>('write_file', opts as unknown as Record<string, unknown>);
  }

  async stat(path: string): Promise<StatResult> {
    return invoke<StatResult>('stat_file', { path });
  }

  watch(path: string, onEvent: (ev: WatchEvent) => void): () => void {
    const unlistenPromise = listen<WatchEvent>(WATCH_EVENT, (event) => {
      if (event.payload.path === path) {
        onEvent(event.payload);
      }
    });

    let watchId = '';
    let watchStarted = false;
    void invoke<string>('watch_start', { path }).then((id) => {
      watchId = id;
      watchStarted = true;
    });

    return () => {
      void unlistenPromise.then((unlisten) => {
        unlisten();
        if (watchStarted) {
          void invoke('watch_stop', { watch_id: watchId });
        }
      });
    };
  }
}

/** Shared default FileIO instance (Tauri). */
export const defaultFileIO: FileIO = new TauriFileIO();
