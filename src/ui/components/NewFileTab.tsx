/**
 * New-file setup tab (internal overlay).
 *
 * Collects name, directory, format and validates before Done.
 */

export interface NewFileTabProps {
  open: boolean;
  onClose: () => void;
  onDone: (values: { name: string; directory: string; format: string }) => void;
}

import React from 'react';

const FORMATS = [
  { value: 'plain-text', label: 'Plain text' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'json', label: 'JSON' },
  { value: 'jsonl', label: 'JSONL' },
];

export function NewFileTab({ open, onClose, onDone }: NewFileTabProps) {
  if (!open) return null;

  const [name, setName] = React.useState('');
  const [directory, setDirectory] = React.useState('');
  const [format, setFormat] = React.useState('plain-text');
  const [error, setError] = React.useState('');

  const handleDone = () => {
    setError('');
    if (!name.trim()) {
      setError('File name is required.');
      return;
    }
    if (!directory.trim()) {
      setError('Directory is required.');
      return;
    }
    onDone({ name: name.trim(), directory: directory.trim(), format });
  };

  return (
    <div className="typ3-setup-tab" role="dialog" aria-modal="true" aria-label="New file">
      <div className="typ3-setup-header">New file</div>
      <div className="typ3-setup-body">
        <div className="typ3-field">
          <label htmlFor="new-file-name">Name</label>
          <input
            id="new-file-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. notes.md"
          />
        </div>
        <div className="typ3-field">
          <label htmlFor="new-file-directory">Directory</label>
          <input
            id="new-file-directory"
            value={directory}
            onChange={(e) => setDirectory(e.target.value)}
            placeholder="e.g. /home/user/projects"
          />
        </div>
        <div className="typ3-field">
          <label htmlFor="new-file-format">Format</label>
          <select id="new-file-format" value={format} onChange={(e) => setFormat(e.target.value)}>
            {FORMATS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        {error && <div className="typ3-field-error">{error}</div>}
      </div>
      <div className="typ3-setup-footer">
        <button className="typ3-button secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="typ3-button primary" onClick={handleDone}>
          Done
        </button>
      </div>
    </div>
  );
}
