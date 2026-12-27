/**
 * Layout model implementation (Phase 4).
 *
 * Manages split columns and tabs. Splits are user-initiated only (1-4
 * columns; 4 = 2x2 grid). Implements LayoutModel + LayoutActions from
 * src/ui/layout.ts. Notifies subscribers on every change so React can
 * re-render.
 */

import type {
  LayoutActions,
  LayoutModel,
  SplitColumn,
  SplitCount,
  Tab,
} from './layout';

type Listener = () => void;

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function newColumn(id: string): SplitColumn {
  return { id, tabs: [], activeTabId: null };
}

export class LayoutModelImpl implements LayoutModel, LayoutActions {
  columns: SplitColumn[] = [newColumn('col-1')];
  splitCount: SplitCount = 1;
  activeColumnId: string | null = 'col-1';

  private listeners: Listener[] = [];

  subscribe(listener: Listener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private columnById(id: string): SplitColumn | undefined {
    return this.columns.find((c) => c.id === id);
  }

  private findTab(tabId: string):
    | { column: SplitColumn; index: number }
    | undefined {
    for (const column of this.columns) {
      const index = column.tabs.findIndex((t) => t.id === tabId);
      if (index !== -1) {
        return { column, index };
      }
    }
    return undefined;
  }

  private ensureActiveColumn(): void {
    if (!this.activeColumnId || !this.columnById(this.activeColumnId)) {
      this.activeColumnId = this.columns[0]?.id ?? null;
    }
  }

  openTab(docId: string, title?: string): void {
    const resolvedTitle = title ?? docId.split(/[/\\]/).pop() ?? docId;
    const tab: Tab = {
      id: `tab-${generateId()}`,
      docId,
      title: resolvedTitle,
      dirty: false,
      active: false,
    };

    const column = this.columnById(this.activeColumnId ?? this.columns[0]?.id ?? '');
    if (!column) {
      return;
    }

    // Deactivate all tabs, then activate the new one.
    for (const c of this.columns) {
      for (const t of c.tabs) {
        t.active = false;
      }
    }
    tab.active = true;
    column.tabs.push(tab);
    column.activeTabId = tab.id;
    this.activeColumnId = column.id;
    this.notify();
  }

  closeTab(tabId: string): void {
    const found = this.findTab(tabId);
    if (!found) {
      return;
    }
    const { column, index } = found;
    const wasActive = column.activeTabId === tabId;

    column.tabs.splice(index, 1);

    if (column.tabs.length === 0) {
      column.activeTabId = null;
      // Remove empty column unless it is the last one.
      if (this.columns.length > 1) {
        this.columns = this.columns.filter((c) => c.id !== column.id);
        if (this.activeColumnId === column.id) {
          this.activeColumnId = this.columns[0]?.id ?? null;
        }
      }
    } else if (wasActive) {
      // Activate the neighboring tab (prefer previous, fall back to next).
      const nextIndex = Math.min(index, column.tabs.length - 1);
      const nextTab = column.tabs[nextIndex]!;
      nextTab.active = true;
      column.activeTabId = nextTab.id;
    }

    this.ensureActiveColumn();
    this.notify();
  }

  activateTab(tabId: string): void {
    const found = this.findTab(tabId);
    if (!found) {
      return;
    }
    const { column } = found;

    for (const c of this.columns) {
      for (const t of c.tabs) {
        t.active = false;
      }
    }
    const tab = column.tabs.find((t) => t.id === tabId);
    if (tab) {
      tab.active = true;
      column.activeTabId = tab.id;
      this.activeColumnId = column.id;
    }
    this.notify();
  }

  split(count: SplitCount): void {
    if (count === this.splitCount) {
      return;
    }

    const existing = this.columns.length;

    if (count > existing) {
      // Add new empty columns.
      for (let i = existing; i < count; i++) {
        this.columns.push(newColumn(`col-${i + 1}`));
      }
    } else {
      // Remove excess columns, redistributing their tabs into remaining columns.
      const removed = this.columns.slice(count);
      const targets = this.columns.slice(0, count);
      for (const column of removed) {
        for (const tab of column.tabs) {
          // Move tab to first target column that isn't overfull; append.
          const target = targets[targets.length - 1]!;
          target.tabs.push(tab);
          if (column.activeTabId === tab.id && target.tabs.length === 1) {
            tab.active = true;
            target.activeTabId = tab.id;
          }
        }
      }
      this.columns = targets;
    }

    this.splitCount = count;
    this.ensureActiveColumn();
    this.notify();
  }

  unsplit(): void {
    this.split(1 as SplitCount);
  }

  moveTab(tabId: string, toColumnId: string, index: number): void {
    const source = this.findTab(tabId);
    const target = this.columnById(toColumnId);
    if (!source || !target) {
      return;
    }
    if (source.column.id === target.id) {
      return;
    }

    const tab = source.column.tabs.splice(source.index, 1)[0]!;
    const clampedIndex = Math.min(Math.max(index, 0), target.tabs.length);
    target.tabs.splice(clampedIndex, 0, tab);

    // If source column became empty and isn't the last, remove it.
    if (source.column.tabs.length === 0 && this.columns.length > 1) {
      source.column.activeTabId = null;
      this.columns = this.columns.filter((c) => c.id !== source.column.id);
      if (this.activeColumnId === source.column.id) {
        this.activeColumnId = target.id;
      }
    }

    // Activate the moved tab.
    for (const c of this.columns) {
      for (const t of c.tabs) {
        t.active = false;
      }
    }
    tab.active = true;
    target.activeTabId = tab.id;
    this.activeColumnId = target.id;

    this.ensureActiveColumn();
    this.notify();
  }

  /** Active tab across all columns (for convenience). */
  get activeTab(): Tab | null {
    const column = this.columnById(this.activeColumnId ?? '');
    if (!column || !column.activeTabId) {
      return null;
    }
    return column.tabs.find((t) => t.id === column.activeTabId) ?? null;
  }
}

export const defaultLayoutModel = new LayoutModelImpl();
