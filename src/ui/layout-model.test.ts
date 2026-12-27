import { describe, expect, it } from 'vitest';
import { LayoutModelImpl } from './layout-model';
import type { SplitCount } from './layout';

describe('LayoutModelImpl', () => {
  it('starts with 1 column, splitCount=1', () => {
    const model = new LayoutModelImpl();
    expect(model.columns.length).toBe(1);
    expect(model.splitCount).toBe(1);
    expect(model.activeColumnId).toBe('col-1');
  });

  it('openTab creates tab in active column, activates it, deactivates others', () => {
    const model = new LayoutModelImpl();
    model.openTab('docs/a.md');
    model.openTab('docs/b.md');

    expect(model.columns[0]!.tabs.length).toBe(2);
    const active = model.columns[0]!.tabs.filter((t) => t.active);
    expect(active.length).toBe(1);
    expect(active[0]!.docId).toBe('docs/b.md');
    expect(model.columns[0]!.tabs[0]!.active).toBe(false);
    expect(model.activeTab!.docId).toBe('docs/b.md');
  });

  it('closeTab removes tab and activates neighbor if was active', () => {
    const model = new LayoutModelImpl();
    model.openTab('a.md');
    model.openTab('b.md');
    const firstId = model.columns[0]!.tabs[0]!.id;
    model.closeTab(model.activeTab!.id);
    expect(model.columns[0]!.tabs.length).toBe(1);
    expect(model.columns[0]!.tabs[0]!.id).toBe(firstId);
    expect(model.columns[0]!.tabs[0]!.active).toBe(true);
  });

  it('closeTab removes empty column unless last', () => {
    const model = new LayoutModelImpl();
    model.split(2 as SplitCount);
    model.openTab('col2-a.md');
    // switch to column 2 and open a tab there
    model.activeColumnId = model.columns[1]!.id;
    model.openTab('col2-b.md');
    const col2Tab = model.columns[1]!.tabs[0]!.id;
    model.closeTab(col2Tab);
    expect(model.columns.length).toBe(1);
  });

  it('closeTab does not remove the last column', () => {
    const model = new LayoutModelImpl();
    model.openTab('only.md');
    model.closeTab(model.activeTab!.id);
    expect(model.columns.length).toBe(1);
    expect(model.activeTab).toBeNull();
  });

  it('activateTab activates the given tab', () => {
    const model = new LayoutModelImpl();
    model.openTab('a.md');
    model.openTab('b.md');
    const firstId = model.columns[0]!.tabs[0]!.id;
    model.activateTab(firstId);
    expect(model.activeTab!.id).toBe(firstId);
    expect(model.columns[0]!.tabs.filter((t) => t.active).length).toBe(1);
  });

  it('split(2) creates second column, split(3) third, split(4) fourth', () => {
    const model = new LayoutModelImpl();
    model.split(2 as SplitCount);
    expect(model.columns.length).toBe(2);
    expect(model.splitCount).toBe(2);
    model.split(3 as SplitCount);
    expect(model.columns.length).toBe(3);
    expect(model.splitCount).toBe(3);
    model.split(4 as SplitCount);
    expect(model.columns.length).toBe(4);
    expect(model.splitCount).toBe(4);
  });

  it('split(1) / unsplit() merges to one column', () => {
    const model = new LayoutModelImpl();
    model.split(4 as SplitCount);
    model.unsplit();
    expect(model.columns.length).toBe(1);
    expect(model.splitCount).toBe(1);

    model.split(2 as SplitCount);
    model.split(1 as SplitCount);
    expect(model.columns.length).toBe(1);
    expect(model.splitCount).toBe(1);
  });

  it('moveTab moves tab between columns', () => {
    const model = new LayoutModelImpl();
    model.split(2 as SplitCount);
    model.openTab('col1-a.md');
    model.activeColumnId = model.columns[1]!.id;
    model.openTab('col2-a.md');

    const tabId = model.columns[0]!.tabs[0]!.id;
    model.moveTab(tabId, model.columns[1]!.id, 0);

    // Source column becomes empty and is removed (not the last), leaving one column.
    expect(model.columns.length).toBe(1);
    expect(model.columns[0]!.tabs.length).toBe(2);
    expect(model.columns[0]!.tabs[0]!.id).toBe(tabId);
    expect(model.columns[0]!.tabs[0]!.active).toBe(true);
    expect(model.activeTab!.id).toBe(tabId);
  });

  it('activeTab getter returns active tab or null', () => {
    const model = new LayoutModelImpl();
    expect(model.activeTab).toBeNull();
    model.openTab('a.md');
    expect(model.activeTab?.docId).toBe('a.md');
    expect(model.activeTab?.title).toBe('a.md');
  });

  it('tab title uses docId.split("/").pop()', () => {
    const model = new LayoutModelImpl();
    model.openTab('docs/subdir/file.md');
    expect(model.activeTab?.title).toBe('file.md');
    model.openTab('README.md');
    expect(model.activeTab?.title).toBe('README.md');
  });
});
