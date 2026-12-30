/**
 * Editor pane: single CodeMirror 6 editing area.
 *
 * Controlled by a core Document. External document changes are pushed into
 * CM6 via updateEditor; user edits are reported through onChange so the
 * parent can apply them with applyEdit and produce a new document.
 * Undo/redo are exposed imperatively for keyboard shortcuts.
 */

import { useEffect, useRef } from 'react';
import { undo as cmUndo, redo as cmRedo } from '@codemirror/commands';
import {
  createEditor,
  destroyEditor,
  getEditorText,
  updateEditor,
} from '../../editor/cm6';
import { applyEdit, type Document, type Edit } from '../../core/document';
import { editorViewRegistry } from '../../keyboard/editor-registry';

const LOSSY_FORMATS = new Set(['pdf', 'docx']);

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
        // Expose exact document text as a data attribute so E2E/agent tests can
        // read byte-identical content (CM6's .textContent() loses newlines between
        // line divs).
        container.setAttribute('data-typ3-text', text);
        const edit: Edit = { type: 'replaceRange', start: 0, end: doc.text.length, text };
        onChange(applyEdit(doc, edit));
      },
    );
    editorViewRegistry.register(doc.id, viewRef.current);
    return () => {
      editorViewRegistry.unregister(doc.id);
      if (viewRef.current) {
        destroyEditor(viewRef.current);
        viewRef.current = null;
      }
    };
  }, [doc.id]);

  // Push external document changes into the view.
  useEffect(() => {
    if (viewRef.current) {
      updateEditor(viewRef.current, doc);
    }
  }, [doc]);

  /** Imperative undo of the active editor view (wired to Ctrl/Cmd + Z). */
  const performUndo = () => {
    const view = editorViewRegistry.get(doc.id);
    if (view) {
      cmUndo({ state: view.state, dispatch: view.dispatch });
    }
  };

  /** Imperative redo of the active editor view (wired to Ctrl/Cmd + Y / Shift+Z). */
  const performRedo = () => {
    const view = editorViewRegistry.get(doc.id);
    if (view) {
      cmRedo({ state: view.state, dispatch: view.dispatch });
    }
  };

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
        {LOSSY_FORMATS.has(doc.formatId) && (
          <span
            title="Lossy format: save-back regenerates the file from plain text; formatting/images/fonts/layout are not preserved."
            style={{ color: '#f59e0b', fontWeight: 700, fontSize: 11, marginLeft: 8 }}
          >
            ⚠ lossy
          </span>
        )}
        <button
          onClick={performUndo}
          title="Undo"
          aria-label="Undo"
          style={{
            marginLeft: 12,
            background: 'none',
            border: 'none',
            color: 'inherit',
            cursor: 'pointer',
            fontSize: 14,
            padding: 2,
          }}
        >
          ↩
        </button>
        <button
          onClick={performRedo}
          title="Redo"
          aria-label="Redo"
          style={{
            marginLeft: 6,
            background: 'none',
            border: 'none',
            color: 'inherit',
            cursor: 'pointer',
            fontSize: 14,
            padding: 2,
          }}
        >
          ↪
        </button>
      </div>
      <div
        className="typ3-editor-body typ3-cm"
        ref={containerRef}
        data-typ3-text={doc.text}
      />
    </div>
  );
}
