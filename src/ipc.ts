/**
 * Typ3 IPC layer (Phase 4 stub).
 *
 * Thin wrapper over Tauri IPC (window management, file dialogs, etc.).
 * These are stubs until the Tauri command bindings are wired up; in Vite dev
 * mode they are no-ops so the UI can be developed and tested without Tauri.
 */

export interface WindowControls {
  minimize: () => void;
  maximize: () => void;
  close: () => void;
}

const noop = () => {
  // noop
};

/** Stub window controls. Replace with Tauri `invoke` calls in Phase 5+. */
export const windowControls: WindowControls = {
  minimize: noop,
  maximize: noop,
  close: noop,
};
