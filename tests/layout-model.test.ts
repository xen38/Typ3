import { describe, expect, it } from 'vitest';
import { LayoutModelImpl } from '@/ui/layout-model';
import type { SplitCount } from '@/ui/layout';

describe('LayoutModelImpl', () => {
  function fresh(): LayoutModelImpl {
    return new LayoutModelImpl();
  }

  function open(m: LayoutModelImpl, docId: string, title?: string): string {
    m.openTab(docId, title);
    return m.activeTab!.id;
  }

  it('starts with one empty column', () => {
    const m = fresh();
    expect(m.columns.length).toBe(1);
    expect(m.splitCount).toBe(1);
    expect(m.activeTab).toBeNull();
  });

  it('openTab creates and activates a tab', () => {
    const m = fresh();
    const id = open(m, 'doc-1', 'Notes');
    const tab = m.activeTab;
    expect(tab!.id).toBe(id);
    expect(tab!.docId).toBe('doc-1');
    expect(tab!.title).toBe('Notes');
    expect(tab!.active).toBe(true);
    expect(m.columns[0]!.tabs.length).toBe(1);
  });

  it('openTab deactivates previously active tab', () => {
    const m = fresh();
    open(m, 'doc-1', 'One');
    open(m, 'doc-2', 'Two');
    expect(m.columns[0]!.tabs.every((t) => !t.active || t.docId === 'doc-2')).toBe(true);
    expect(m.activeTab!.docId).toBe('doc-2');
  });

  it('closeTab removes the tab and activates a neighbor', () => {
    const m = fresh();
    open(m, 'doc-1', 'One');
    open(m, 'doc-2', 'Two');
    const id2 = m.columns[0]!.tabs[1]!.id;
    m.closeTab(id2);
    expect(m.columns[0]!.tabs.length).toBe(1);
    expect(m.activeTab!.docId).toBe('doc-1');
  });

  it('closeTab on the only tab leaves the column with no active tab', () => {
    const m = fresh();
    open(m, 'doc-1', 'One');
    m.closeTab(m.activeTab!.id);
    expect(m.columns[0]!.tabs.length).toBe(0);
    expect(m.activeTab).toBeNull();
  });

  it('split adds columns up to 4', () => {
    const m = fresh();
    m.split(2 as SplitCount);
    expect(m.columns.length).toBe(2);
    expect(m.splitCount).toBe(2);
    m.split(4 as SplitCount);
    expect(m.columns.length).toBe(4);
    expect(m.splitCount).toBe(4);
  });

  it('unsplit returns to a single column', () => {
    const m = fresh();
    m.split(3 as SplitCount);
    m.unsplit();
    expect(m.columns.length).toBe(1);
    expect(m.splitCount).toBe(1);
  });

  it('split keeps existing tabs in remaining columns', () => {
    const m = fresh();
    open(m, 'doc-1', 'One');
    open(m, 'doc-2', 'Two');
    const id2 = m.columns[0]!.tabs[1]!.id;
    m.split(2 as SplitCount);
    expect(m.columns.length).toBe(2);
    const ids = m.columns.flatMap((c) => c.tabs.map((t) => t.id));
    expect(ids).toContain(m.activeTab!.id);
    expect(ids).toContain(id2);
  });

  it('moveTab moves a tab between columns and activates it', () => {
    const m = fresh();
    open(m, 'doc-1', 'One');
    m.split(2 as SplitCount);
    open(m, 'doc-2', 'Two');
    const id1 = m.columns[0]!.tabs[0]!!.id;
    m.moveTab(id1, m.columns[1]!.id, 0);
    expect(m.columns[0]!.tabs.length).toBe(1);
    expect(m.columns[1]!.tabs.length).toBe(1);
    expect(m.activeTab!.id).toBe(id1);
    expect(m.columns[1]!.activeTabId).toBe(id1);
  });

  it('activateTab switches the active tab', () => {
    const m = fresh();
    open(m, 'doc-1', 'One');
    open(m, 'doc-2', 'Two');
    const id2 = m.columns[0]!.tabs[1]!.id;
    m.activateTab(m.columns[0]!.tabs[0]!!.id);
    expect(m.activeTab!.docId).toBe('doc-1');
    m.activateTab(id2);
    expect(m.activeTab!.docId).toBe('doc-2');
  });
});
