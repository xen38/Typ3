/**
 * CodeMirror 6 integration for Typ3.
 *
 * Bridges the core Document model (src/core/document) with a CM6 EditorView.
 * The view renders the document's text; updateEditor pushes document changes
 * into the view. User edits flow through the standard CM6 transaction API.
 *
 * Language support is intentionally minimal (plain text with default
 * highlighting) until a real language package is wired up.
 */

import type { Document } from '../core/document';
import { EditorState, type Extension } from '@codemirror/state';
import { EditorView, keymap, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history } from '@codemirror/commands';
import { syntaxHighlighting, defaultHighlightStyle } from '@codemirror/language';

/** Default editor dimensions in pixels. */
const DEFAULT_WIDTH = 800;
const DEFAULT_HEIGHT = 600;

/** Builds the CM6 state for a document: plain text, line numbers, keymap, history. */
function createEditorState(doc: Document, extra: Extension[] = []): EditorState {
  return EditorState.create({
    doc: doc.text,
    extensions: [
      lineNumbers(),
      keymap.of(defaultKeymap),
      history(),
      syntaxHighlighting(defaultHighlightStyle),
      ...extra,
    ],
  });
}

/**
 * Creates a CM6 EditorView in `container` showing `doc.text`.
 * Throws a descriptive error if container or document is missing.
 * `onUpdate`, when provided, fires whenever the editor content changes.
 */
export function createEditor(
  container: HTMLElement,
  doc: Document,
  onUpdate?: () => void,
): EditorView {
  if (!container) {
    throw new Error('createEditor: a container element is required');
  }
  if (!doc) {
    throw new Error('createEditor: a document is required');
  }

  const extra: Extension[] = [];
  if (onUpdate) {
    extra.push(EditorView.updateListener.of(() => onUpdate()));
  }

  const view = new EditorView({
    state: createEditorState(doc, extra),
    parent: container,
  });

  // Reasonable default dimensions; the host is free to resize the element.
  view.dom.style.width = `${DEFAULT_WIDTH}px`;
  view.dom.style.height = `${DEFAULT_HEIGHT}px`;

  return view;
}

/**
 * Synchronizes the view with `doc`: replaces the editor content when the
 * document text changed and moves the selection when it changed.
 * Does nothing when view or document is missing, or when nothing changed.
 */
export function updateEditor(view: EditorView, doc: Document): void {
  if (!view || !doc) {
    return;
  }

  const stateDoc = view.state.doc;
  const textChanged = stateDoc.toString() !== doc.text;

  const length = doc.text.length;
  const anchor = Math.min(Math.max(doc.selection.anchor, 0), length);
  const head = Math.min(Math.max(doc.selection.head, 0), length);
  const main = view.state.selection.main;
  const selectionChanged = main.anchor !== anchor || main.head !== head;

  if (!textChanged && !selectionChanged) {
    return;
  }

  if (textChanged && selectionChanged) {
    view.dispatch({
      changes: { from: 0, to: stateDoc.length, insert: doc.text },
      selection: { anchor, head },
    });
  } else if (textChanged) {
    view.dispatch({ changes: { from: 0, to: stateDoc.length, insert: doc.text } });
  } else {
    view.dispatch({ selection: { anchor, head } });
  }
}

/** Returns the current editor content, or an empty string if view is missing. */
export function getEditorText(view: EditorView): string {
  if (!view) {
    return '';
  }
  return view.state.doc.toString();
}

/** Destroys the view and removes its element from the document. No-op if view is missing. */
export function destroyEditor(view: EditorView): void {
  if (!view) {
    return;
  }
  view.destroy();
}
