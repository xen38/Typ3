/**
 * Save As internal tab (internal overlay).
 *
 * Destination folder, filename, output format, compatibility info.
 */

import React from 'react';

export interface SaveAsTabProps {
  open: boolean;
  onClose: () => void;
  onDone: (values: { folder: string; filename: string; format: string }) => void;
  currentFormat: string;
}

const OUTPUT_FORMATS = [
  { value: 'plain-text', label: 'Plain text', compatible: 'Universal' },
  { value: 'markdown', label: 'Markdown', compatible: 'Universal' },
  { value: 'json', label: 'JSON', compatible: 'Valid JSON required' },
  { value: 'jsonl', label: 'JSONL', compatible: 'One JSON object per line' },
];

export function SaveAsTab({ open, onClose, onDone, currentFormat }: SaveAsTabProps) {
  if (!open) return null;

  const [folder, setFolder] = React.useState('');
  const [filename, setFilename] = React.useState('');
  const [format, setFormat] = React.useState(currentFormat);
  const [error, setError] = React.useState('');

  const handleDone = () => {
    setError('');
    if (!folder.trim()) {
      setError('Destination folder is required.');
      return;
    }
    if (!filename.trim()) {
      setError('Filename is required.');
      return;
    }
    onDone({ folder: folder.trim(), filename: filename.trim(), format });
  };

  const selected = OUTPUT_FORMATS.find((f) => f.value === format);

  return (
    <div className="typ3-setup-tab" role="dialog" aria-modal="true" aria-label="Save As">
      <div className="typ3-setup-header">Save As</div>
      <div className="typ3-setup-body">
        <div className="typ3-field">
          <label htmlFor="save-as-folder">Destination folder</label>
          <input
            id="save-as-folder"
            autoFocus
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            placeholder="e.g. /home/user/projects"
          />
        </div>
        <div className="typ3-field">
          <label htmlFor="save-as-filename">Filename</label>
          <input
            id="save-as-filename"
            value={filename}
            onChange={(e) => setFilename(e.target.value)}
            placeholder="e.g. notes.md"
          />
        </div>
        <div className="typ3-field">
          <label htmlFor="save-as-format">Output format</label>
          <select id="save-as-format" value={format} onChange={(e) => setFormat(e.target.value)}>
            {OUTPUT_FORMATS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        {selected && (
          <div className="typ3-field-hint">
            Compatibility: {selected.compatible}
          </div>
        )}
        {error && <div className="typ3-field-error">{error}</div>}
      </div>
      <div className="typ3-setup-footer">
        <button className="typ3-button secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="typ3-button primary" onClick={handleDone}>
          Save
        </button>
      </div>
    </div>
  );
}
