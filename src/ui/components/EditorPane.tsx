/**
 * Editor pane: single CodeMirror 6 editing area.
 *
 * Controlled by a core Document. External document changes are pushed into
 * CM6 via updateEditor; user edits are reported through onChange so the
 * parent can apply them with applyEdit and produce a new document.
 */

import { useEffect, useRef } from 'react';
import {
  createEditor,
  destroyEditor,
  getEditorText,
  updateEditor,
} from '../../editor/cm6';
import { applyEdit, type Document, type Edit } from '../../core/document';

export interface EditorPaneProps {
  doc: Document;
  onChange: (doc: Document) => void;
}

export function EditorPane({ doc, onChange }: EditorPaneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<ReturnType<typeof createEditor> | null>(null);

  // Create the editor on mount. Report user edits to the parent via onUpdate.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    viewRef.current = createEditor(
      container,
      doc,
      () => {
        const text = getEditorText(viewRef.current!);
        const edit: Edit = { type: 'replaceRange', start: 0, end: doc.text.length, text };
        onChange(applyEdit(doc, edit));
      },
    );
    return () => {
      if (viewRef.current) {
        destroyEditor(viewRef.current);
        viewRef.current = null;
      }
    };
  }, []);

  // Push external document changes into the view.
  useEffect(() => {
    if (viewRef.current) {
      updateEditor(viewRef.current, doc);
    }
  }, [doc]);

  return (
    <div className="typ3-editor-pane">
      <div className="typ3-editor-header">
        <span title={doc.path ?? 'scratch'}>
          {doc.path ? doc.path.split(/[/\\]/).pop() ?? doc.path : 'scratch'}
        </span>
        <span style={{ fontSize: '11px', color: 'var(--typ3-text-muted)', marginLeft: 8 }}>
          [{doc.formatId}]
        </span>
        {doc.dirty && (
          <span style={{ color: 'var(--typ3-accent)', fontWeight: 700, marginLeft: 8 }}>
            ● unsaved
          </span>
        )}
      </div>
      <div className="typ3-editor-body typ3-cm" ref={containerRef} />
    </div>
  );
}
