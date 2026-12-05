/**
 * Custom window chrome controls (Minimize / Maximize / Close).
 *
 * Wired to src/ipc windowControls (Tauri stubs until Phase 5).
 */

import { windowControls } from '../../ipc';

export function WindowControls() {
  return (
    <div className="typ3-window-controls">
      <button
        className="typ3-window-button"
        aria-label="Minimize"
        title="Minimize"
        onClick={windowControls.minimize}
      >
        −
      </button>
      <button
        className="typ3-window-button"
        aria-label="Maximize"
        title="Maximize"
        onClick={windowControls.maximize}
      >
        □
      </button>
      <button
        className="typ3-window-button typ3-window-button-close"
        aria-label="Close"
        title="Close"
        onClick={windowControls.close}
      >
        ×
      </button>
    </div>
  );
}
