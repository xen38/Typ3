/**
 * Shortcuts tab (centered overlay).
 *
 * Keyboard-first operation reference.
 */

import React from 'react';

export interface ShortcutsTabProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { group: 'File', items: [['Ctrl/Cmd + N', 'New file'], ['Ctrl/Cmd + O', 'Open file'], ['Ctrl/Cmd + S', 'Save'], ['Ctrl/Cmd + Shift + S', 'Save As']] },
  { group: 'Editor', items: [['Ctrl/Cmd + Z', 'Undo'], ['Ctrl/Cmd + Y', 'Redo'], ['Ctrl/Cmd + D', 'Duplicate line'], ['Ctrl/Cmd + /', 'Toggle comment']] },
  { group: 'View', items: [['Ctrl/Cmd + 1..4', 'Split layout'], ['Ctrl/Cmd + T', 'Theme switcher'], ['Ctrl/Cmd + K', 'Shortcuts']] },
];

export function ShortcutsTab({ open, onClose }: ShortcutsTabProps) {
  if (!open) return null;

  return (
    <div className="typ3-shortcuts" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts">
      <div className="typ3-shortcuts-header">
        <span>Keyboard shortcuts</span>
        <button className="typ3-icon-button" aria-label="Close shortcuts dialog" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="typ3-shortcuts-body">
        {SHORTCUTS.map((group) => (
          <div key={group.group} className="typ3-shortcuts-group">
            <h4>{group.group}</h4>
            {group.items.map(([key, desc]) => (
              <div key={desc} className="typ3-shortcut">
                <span>{desc}</span>
                <span className="typ3-kbd">{key}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
