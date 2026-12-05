import React from 'react';

/**
 * Status bar: document name, format, encoding, validation indicators.
 */

export interface StatusBarProps {
  formatId: string;
  encoding: { charset: string; lineEnding: string; hasBOM: boolean };
  dirty: boolean;
  diagnostics: { errors: number; warnings: number };
}

export function StatusBar({
  formatId,
  encoding,
  dirty,
  diagnostics,
}: StatusBarProps) {
  const { errors, warnings } = diagnostics;
  const hasErrors = errors > 0;
  const hasWarnings = warnings > 0 && errors === 0;
  const errorsPlural = errors > 1;
  const warningsPlural = warnings > 1;

  return (
    <div className="typ3-statusbar">
      <span>{formatId}</span>
      <span style={{ margin: '0 8px', color: 'var(--typ3-text-muted)' }}>|</span>
      <span>{encoding.charset}{encoding.hasBOM ? ' (BOM)' : ''}</span>
      <span style={{ margin: '0 8px', color: 'var(--typ3-text-muted)' }}>|</span>
      <span>{encoding.lineEnding}</span>
      <span style={{ marginLeft: 'auto', fontSize: '11px', color: 'var(--typ3-text-muted)' }}>
        {dirty ? 'unsaved changes' : 'saved'}
      </span>
      {hasErrors && (
        <span
          style={{
            marginLeft: 12,
            color: 'var(--typ3-diagnostic-error)',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          {'\u26A0'} {errors} error{errorsPlural ? 's' : ''}
        </span>
      )}
      {hasWarnings && (
        <span
          style={{
            marginLeft: 12,
            color: 'var(--typ3-diagnostic-warning)',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          {'\u26A0'} {warnings} warning{warningsPlural ? 's' : ''}
        </span>
      )}
    </div>
  );
}
