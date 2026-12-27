/**
 * Tab / split layout model (Phase 2).
 *
 * Splits are user-initiated only, 1-4 columns (4 = 2x2 grid). No automatic
 * splitting. Interfaces + stubs only.
 */

export type SplitCount = 1 | 2 | 3 | 4;

export interface Tab {
  id: string;
  docId: string;
  title: string;
  dirty: boolean;
  active: boolean;
}

export interface SplitColumn {
  id: string;
  tabs: Tab[];
  activeTabId: string | null;
}

export interface LayoutModel {
  columns: SplitColumn[];
  splitCount: SplitCount;
  activeColumnId: string | null;
}

export interface LayoutActions {
  openTab(docId: string, title?: string): void;
  closeTab(tabId: string): void;
  activateTab(tabId: string): void;
  split(count: SplitCount): void; // user-initiated only
  unsplit(): void;
  moveTab(tabId: string, toColumnId: string, index: number): void;
}

export class NotImplementedError extends Error {
  constructor(feature: string) {
    super(`Not implemented: ${feature}`);
    this.name = "NotImplementedError";
  }
}

/** Stub: single column, no tabs until UI is implemented. */
export class StubLayoutModel implements LayoutModel, LayoutActions {
  columns: SplitColumn[] = [
    { id: "col-1", tabs: [], activeTabId: null },
  ];
  splitCount: SplitCount = 1;
  activeColumnId: string | null = "col-1";

  openTab(): void {
    throw new NotImplementedError("LayoutModel.openTab");
  }
  closeTab(): void {
    throw new NotImplementedError("LayoutModel.closeTab");
  }
  activateTab(): void {
    throw new NotImplementedError("LayoutModel.activateTab");
  }
  split(): void {
    throw new NotImplementedError("LayoutModel.split");
  }
  unsplit(): void {
    throw new NotImplementedError("LayoutModel.unsplit");
  }
  moveTab(): void {
    throw new NotImplementedError("LayoutModel.moveTab");
  }
}
