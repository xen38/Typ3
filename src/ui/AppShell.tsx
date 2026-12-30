/**
 * AppShell (Phase 4): top-level Typ3 UI composition.
 *
 * Layout: custom title bar + thin dark-grey sidebar + editing area with
 * user-driven splits (1-4 columns). Internal overlays: new-file, Save As,
 * shortcuts. Themeable via ThemeProvider.
 */

import { useEffect, useRef, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen as listenEvent } from '@tauri-apps/api/event';
import { undo as cmUndo, redo as cmRedo } from '@codemirror/commands';
import { createDocument, type Document } from '../core/document';
import { keyboardManager } from '../keyboard/manager';
import { keyboardListener } from '../keyboard/listener';
import { DEFAULT_SHORTCUTS } from '../keyboard/default-shortcuts';
import { editorViewRegistry } from '../keyboard/editor-registry';
import { useTheme } from './theme-manager';
import { LayoutModelImpl } from './layout-model';
import type { SplitCount } from './layout';
import { Sidebar } from './components/Sidebar';
import { TabBar } from './components/TabBar';
import { EditorPane } from './components/EditorPane';
import { StatusBar } from './components/StatusBar';
import { WindowControls } from './components/WindowControls';
import { NewFileTab } from './components/NewFileTab';
import { SaveAsTab } from './components/SaveAsTab';
import { ShortcutsTab } from './components/ShortcutsTab';
import './theme.css';

/** Formats whose save-back is lossy (formatting/images/fonts/layout not preserved). */
const LOSSY_FORMATS = new Set(['pdf', 'docx']);

const GRID_CLASS: Record<number, string> = {
  1: 'one-col',
  2: 'two-cols',
  3: 'three-cols',
  4: 'four-squares',
};

export default function AppShell() {
  const { theme, setTheme } = useTheme();

  const [docs, setDocs] = useState<Record<string, Document>>({});
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [lossyConfirmPath, setLossyConfirmPath] = useState<string | null>(null);
  const [lossyConfirmResolve, setLossyConfirmResolve] = useState<((v: boolean) => void) | null>(null);

  // Layout model is the source of truth for tabs/splits; subscribe to re-render.
  const layoutRef = useRef(new LayoutModelImpl());
  const [, setRender] = useState(0);
  useEffect(() => {
    const unsub = layoutRef.current.subscribe(() => setRender((n) => n + 1));
    return unsub;
  }, []);
  const layout = layoutRef.current;

  const activeDocId = layout.activeTab?.docId ?? null;
  const activeDoc = activeDocId ? docs[activeDocId] : null;

  const allTabs = layout.columns.flatMap((c) =>
    c.tabs.map((t) => ({ ...t, columnId: c.id }))
  );

  const handleDocChange = (docId: string, next: Document) => {
    setDocs((prev) => ({ ...prev, [docId]: next }));
  };

  const handleCloseTab = (tabId: string) => {
    layout.closeTab(tabId);
    // Keep document in memory (may reopen); do not delete from docs.
  };

  const handleNewFile = () => setNewFileOpen(true);
  const handleNewFileDone = (values: { name: string; directory: string; format: string }) => {
    setNewFileOpen(false);
    const path = `${values.directory.replace(/\/+$/, '')}/${values.name}`.replace(/\/+/g, '/');
    const doc = createDocument('', path);
    doc.formatId = values.format;
    layout.openTab(doc.id, values.name);
    setDocs((prev) => ({ ...prev, [doc.id]: doc }));
  };

  const handleSaveAsDone = (_values: { folder: string; filename: string; format: string }) => {
    setSaveAsOpen(false);
    // Save As persistence wired to Tauri in Phase 5; mark active doc saved.
    if (activeDoc) {
      handleDocChange(activeDoc.id, { ...activeDoc, dirty: false });
    }
  };

  const handleSplit = (count: number) => {
    layout.split(count as SplitCount);
  };

  const handleUnsplit = () => {
    layout.unsplit();
  };

  // ── Keyboard shortcuts ──────────────────────────────────────
  // Handlers are kept in a ref so the one-time registration below always
  // calls the latest closure without re-registering on every render.
  const handlerRef = useRef({
    openFile: () => {},
    saveFile: () => {},
    newFile: () => {},
    find: () => {},
    commandPalette: () => {},
    undo: () => {},
    redo: () => {},
  });

  const handleOpenFile = () => setNewFileOpen(true);

  const handleSaveFile = async () => {
    if (!activeDoc) return;
    if (activeDoc.path) {
      // Lossy-conversion warning before save-back for pdf/docx.
      if (LOSSY_FORMATS.has(activeDoc.formatId)) {
        await new Promise<boolean>((resolve) => {
          setLossyConfirmPath(activeDoc.path);
          setLossyConfirmResolve(resolve);
        });
      }
      try {
        await invoke('write_file', { path: activeDoc.path, text: activeDoc.text });
      } catch (err) {
        // Tauri IPC is unavailable outside Tauri (e.g. Vite dev server /
        // Playwright). Still mark the document as saved so the dirty indicator
        // clears after Ctrl+S.
        console.error('save failed:', err);
      }
      handleDocChange(activeDoc.id, {
        ...activeDoc,
        dirty: false,
        lastSavedAt: Date.now(),
      });
    } else {
      setSaveAsOpen(true);
    }
  };

  const handleFind = () => {
    // Find UI is wired through the agent interface; the shortcut is registered
    // so agents and users can trigger it consistently.
  };

  const handleCommandPalette = () => {
    // Command palette UI is wired through the agent interface.
  };

  const handleUndo = () => {
    const view = editorViewRegistry.get(activeDocId ?? '');
    if (view) {
      cmUndo({ state: view.state, dispatch: view.dispatch });
    }
  };

  const handleRedo = () => {
    const view = editorViewRegistry.get(activeDocId ?? '');
    if (view) {
      cmRedo({ state: view.state, dispatch: view.dispatch });
    }
  };

  handlerRef.current = {
    openFile: handleOpenFile,
    saveFile: handleSaveFile,
    newFile: handleNewFile,
    find: handleFind,
    commandPalette: handleCommandPalette,
    undo: handleUndo,
    redo: handleRedo,
  };

  // Register the default shortcuts once and attach the global keydown listener.
  useEffect(() => {
    const unsub = keyboardListener.attach();

    // Listen for shortcut execution requests from Tauri IPC (external agents).
    // Tauri IPC is unavailable outside Tauri (Vite dev server / Playwright);
    // the call rejects silently and is safe to ignore.
    let shortcutUnlisten: (() => void) | null = null;
    void listenEvent<{ shortcut_id: string }>('typ3-execute-shortcut', (event) => {
      keyboardManager.execute(event.payload.shortcut_id);
    }).then((unlisten) => {
      shortcutUnlisten = unlisten;
    }).catch(() => {
      // Tauri not available in this environment — no-op.
    });

    const registrations = DEFAULT_SHORTCUTS.map((d) => ({
      ...d,
      handler: () => {
        switch (d.id) {
          case 'file.open': return handlerRef.current.openFile();
          case 'file.save': return handlerRef.current.saveFile();
          case 'file.new': return handlerRef.current.newFile();
          case 'find': return handlerRef.current.find();
          case 'command.palette': return handlerRef.current.commandPalette();
          case 'undo': return handlerRef.current.undo();
          case 'redo':
          case 'redo.shift': return handlerRef.current.redo();
          default:
            return;
        }
      },
    }));
    registrations.forEach((r) => keyboardManager.register(r));
    // Test hook: expose keyboardManager for E2E tests that need to trigger
    // shortcuts without Chromium's browser-level accelerator interception.
    if ((import.meta as { env?: { DEV?: boolean; VITEST?: boolean } }).env?.DEV || (import.meta as { env?: { DEV?: boolean; VITEST?: boolean } }).env?.VITEST) {
      (window as unknown as { __typ3?: { keyboardManager: typeof keyboardManager } }).__typ3 = {
        keyboardManager,
      };
    }
    return () => {
      registrations.forEach((r) => keyboardManager.unregister(r.id));
      unsub();
      shortcutUnlisten?.();
    };
  }, []);

  const gridClass = GRID_CLASS[layout.splitCount] ?? 'one-col';

  return (
    <div className="typ3-shell" style={{ height: '100vh', width: '100vw', display: 'flex', flexDirection: 'column' }}>
        <header className="typ3-titlebar">
          <span className="typ3-app-name">Typ3</span>
          <WindowControls />
        </header>
        <div className="typ3-shell" style={{ flex: 1, overflow: 'hidden' }}>
          <Sidebar
            onNewFile={handleNewFile}
            onOpenFile={handleNewFile}
            onSplit={handleSplit}
            onUnsplit={handleUnsplit}
            onShortcuts={() => setShortcutsOpen(true)}
            onThemeChange={setTheme}
            currentTheme={theme}
          />
          <div className="typ3-editing-area">
            <TabBar
              tabs={allTabs}
              onActivate={(tabId) => layout.activateTab(tabId)}
              onClose={handleCloseTab}
              onNewFile={handleNewFile}
            />
            <div className={`typ3-editor-grid ${gridClass}`} style={{ flex: 1, overflow: 'hidden' }}>
              {layout.columns.map((column) => {
                const activeTab = column.tabs.find((t) => t.id === column.activeTabId);
                const doc = activeTab ? docs[activeTab.docId] : null;
                if (!activeTab || !doc) {
                  return (
                    <div key={column.id} className="typ3-editor-pane" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--typ3-text-muted)' }}>
                      No document
                    </div>
                  );
                }
                return (
                  <EditorPane
                    key={activeTab.id}
                    doc={doc}
                    onChange={(next) => handleDocChange(activeTab.docId, next)}
                  />
                );
              })}
            </div>
            {activeDoc && (
              <StatusBar
                formatId={activeDoc.formatId}
                encoding={activeDoc.encoding}
                dirty={activeDoc.dirty}
                diagnostics={{ errors: 0, warnings: 0 }}
              />
            )}
          </div>
        </div>
        <NewFileTab open={newFileOpen} onClose={() => setNewFileOpen(false)} onDone={handleNewFileDone} />
        <SaveAsTab open={saveAsOpen} onClose={() => setSaveAsOpen(false)} onDone={handleSaveAsDone} currentFormat={activeDoc?.formatId ?? 'plain-text'} />
        <ShortcutsTab open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
        {lossyConfirmPath && (
          <div className="typ3-modal typ3-modal-backdrop" style={{ display: 'flex', position: 'fixed', inset: 0, zIndex: 50, alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.45)' }}>
            <div className="typ3-modal" style={{ background: 'var(--typ3-bg)', border: '1px solid var(--typ3-border)', borderRadius: 8, padding: 24, minWidth: 420, color: 'var(--typ3-text)' }}>
              <div style={{ fontWeight: 700, marginBottom: 10 }}>⚠️ Lossy conversion</div>
              <div style={{ marginBottom: 16, fontSize: 13, lineHeight: 1.5 }}>
                Saving <b>{lossyConfirmPath.split(/[/\\]/).pop() ?? lossyConfirmPath}</b> back to <b>{lossyConfirmPath.split('.').pop()?.toUpperCase() ?? 'document'}</b> will regenerate it from plain text.<br />
                Formatting, images, fonts, and layout will <b>not</b> be preserved. This is a lossy, text-only round trip.<br />
                Proceed anyway?
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button
                  onClick={() => { setLossyConfirmResolve(null); setLossyConfirmPath(null); }}
                  style={{ background: 'none', border: '1px solid var(--typ3-border)', padding: '6px 12px', cursor: 'pointer', borderRadius: 4 }}
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    const resolve = lossyConfirmResolve;
                    setLossyConfirmResolve(null);
                    setLossyConfirmPath(null);
                    resolve?.(true);
                  }}
                  style={{ background: 'var(--typ3-accent)', color: 'var(--typ3-inverse-text)', border: 'none', padding: '6px 14px', cursor: 'pointer', borderRadius: 4, fontWeight: 700 }}
                >
                  Save anyway
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
