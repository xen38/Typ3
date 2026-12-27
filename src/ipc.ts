/**
 * Typ3 IPC layer (Phase 4).
 *
 * Thin wrapper over Tauri IPC (window management, file dialogs, etc.).
 * Window controls use the Tauri window API (minimize/maximize/close).
 * In Vite dev mode without Tauri these fall back to no-ops so the UI can
 * be developed and tested without Tauri.
 */

import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import type { WebviewWindow } from '@tauri-apps/api/webviewWindow';

export interface WindowControls {
  minimize: () => void;
  maximize: () => void;
  close: () => void;
}

function getWindow(): WebviewWindow | null {
  try {
    return getCurrentWebviewWindow();
  } catch {
    return null;
  }
}

/** Window controls wired to Tauri window API. Falls back to no-ops outside Tauri. */
export const windowControls: WindowControls = {
  minimize: () => getWindow()?.minimize().catch(() => {}),
  maximize: () => getWindow()?.maximize().catch(() => {}),
  close: () => getWindow()?.close().catch(() => {}),
};
