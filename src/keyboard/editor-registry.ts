/**
 * Registry mapping document ids to their active CodeMirror 6 EditorView.
 *
 * Used by keyboard shortcuts (undo/redo, find, select all) that need to act on
 * the active editor view. EditorPane registers on mount and unregisters on
 * unmount so stale views are never kept.
 */

import type { EditorView } from '@codemirror/view';

const views = new Map<string, EditorView>();

export const editorViewRegistry = {
  register(docId: string, view: EditorView): void {
    views.set(docId, view);
  },
  unregister(docId: string): void {
    views.delete(docId);
  },
  get(docId: string): EditorView | undefined {
    return views.get(docId);
  },
  has(docId: string): boolean {
    return views.has(docId);
  },
};
