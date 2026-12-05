import { describe, it, expect, afterEach, vi } from 'vitest';
import type { Document } from '../../src/core/document';
import { createDocument } from '../../src/core/document';
import type { EditorView } from '@codemirror/view';
import {
  createEditor,
  destroyEditor,
  getEditorText,
  updateEditor,
} from '../../src/editor/cm6';

// jsdom does not implement requestAnimationFrame/cancelAnimationFrame, which
// CodeMirror 6 uses to schedule display measurements. Polyfill both so the
// editor can be created and measured inside tests.
if (typeof window.requestAnimationFrame !== 'function') {
  window.requestAnimationFrame = (callback: FrameRequestCallback): number =>
    setTimeout(callback, 0) as unknown as number;
}
if (typeof window.cancelAnimationFrame !== 'function') {
  window.cancelAnimationFrame = (handle: number): void => {
    clearTimeout(handle as unknown as ReturnType<typeof setTimeout>);
  };
}

function createContainer(): HTMLElement {
  const container = document.createElement('div');
  document.body.appendChild(container);
  return container;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('createEditor', () => {
  it('renders document text into the editor', () => {
    const container = createContainer();
    const doc = createDocument('line one\nline two', null);
    const view = createEditor(container, doc);

    expect(container.contains(view.dom)).toBe(true);
    expect(getEditorText(view)).toBe(doc.text);
    expect(view.dom.style.width).toBe('800px');
    expect(view.dom.style.height).toBe('600px');

    destroyEditor(view);
  });

  it('works with an empty document', () => {
    const container = createContainer();
    const doc = createDocument('', null);
    const view = createEditor(container, doc);

    expect(container.contains(view.dom)).toBe(true);
    expect(getEditorText(view)).toBe('');

    destroyEditor(view);
  });
});

describe('updateEditor', () => {
  it('syncs document text changes to the editor', () => {
    const container = createContainer();
    const doc = createDocument('initial text', null);
    const view = createEditor(container, doc);

    const updated: Document = {
      ...doc,
      text: 'updated content',
      selection: { anchor: 4, head: 8 },
      version: doc.version + 1,
      dirty: true,
    };
    updateEditor(view, updated);

    expect(getEditorText(view)).toBe('updated content');
    expect(view.state.selection.main.anchor).toBe(4);
    expect(view.state.selection.main.head).toBe(8);

    destroyEditor(view);
  });

  it('does not dispatch when nothing changed', () => {
    const container = createContainer();
    const doc = createDocument('stable', null);
    const view = createEditor(container, doc);
    const dispatch = vi.spyOn(view, 'dispatch');

    updateEditor(view, doc);

    expect(dispatch).not.toHaveBeenCalled();

    destroyEditor(view);
  });

  it('clamps selection to document bounds', () => {
    const container = createContainer();
    const doc = createDocument('hi', null);
    doc.selection = { anchor: 100, head: 100 };
    const view = createEditor(container, doc);

    const updated: Document = { ...doc, text: 'hi' };
    updateEditor(view, updated);

    expect(view.state.selection.main.anchor).toBe(2);
    expect(view.state.selection.main.head).toBe(2);

    destroyEditor(view);
  });

  it('handles null view and document gracefully', () => {
    expect(() =>
      updateEditor(null as unknown as EditorView, null as unknown as Document),
    ).not.toThrow();
  });
});

describe('getEditorText', () => {
  it('returns current editor content after user-like edits', () => {
    const container = createContainer();
    const doc = createDocument('hello world', null);
    const view = createEditor(container, doc);

    view.dispatch({ changes: { from: 6, to: 11, insert: 'CodeMirror' } });

    expect(getEditorText(view)).toBe('hello CodeMirror');

    destroyEditor(view);
  });

  it('returns an empty string for a missing view', () => {
    expect(getEditorText(null as unknown as EditorView)).toBe('');
    expect(getEditorText(undefined as unknown as EditorView)).toBe('');
  });
});

describe('destroyEditor', () => {
  it('removes the editor from the container', () => {
    const container = createContainer();
    const doc = createDocument('temporary', null);
    const view = createEditor(container, doc);

    expect(container.contains(view.dom)).toBe(true);
    expect(container.children.length).toBe(1);

    destroyEditor(view);

    expect(container.contains(view.dom)).toBe(false);
    expect(container.children.length).toBe(0);
  });

  it('handles a null view gracefully', () => {
    expect(() => destroyEditor(null as unknown as EditorView)).not.toThrow();
    expect(() => destroyEditor(undefined as unknown as EditorView)).not.toThrow();
  });
});
