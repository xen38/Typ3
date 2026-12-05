import { describe, it, expect } from 'vitest';
import { LayoutModelImpl } from '../../src/ui/layout-model';
import type { SplitCount } from '../../src/ui/layout';

describe('LayoutModelImpl (Phase 4)', () => {
  it('starts with a single empty column', () => {
    const model = new LayoutModelImpl();
    expect(model.splitCount).toBe(1);
    expect(model.columns).toHaveLength(1);
    expect(model.columns[0]!.tabs).toHaveLength(0);
    expect(model.activeTab).toBeNull();
  });

  it('opens and activates a tab in the active column', () => {
    const model = new LayoutModelImpl();
    model.openTab('/tmp/note.md');

    const column = model.columns[0]!;
    expect(column.tabs).toHaveLength(1);
    const tab = column.tabs[0]!;
    expect(tab.active).toBe(true);
    expect(column.activeTabId).toBe(tab.id);
    expect(model.activeTab?.id).toBe(tab.id);
  });

  it('splits into multiple columns and back', () => {
    const model = new LayoutModelImpl();
    model.openTab('/tmp/a.md');

    (model.split as (count: SplitCount) => void)(3);
    expect(model.splitCount).toBe(3);
    expect(model.columns).toHaveLength(3);

    model.unsplit();
    expect(model.splitCount).toBe(1);
    expect(model.columns).toHaveLength(1);
  });

  it('closes the active tab and activates a neighbor', () => {
    const model = new LayoutModelImpl();
    model.openTab('/tmp/a.md');
    model.openTab('/tmp/b.md');
    const firstId = model.columns[0]!.tabs[0]!.id;

    model.closeTab(firstId);
    expect(model.columns[0]!.tabs).toHaveLength(1);
    expect(model.columns[0]!.tabs[0]!.active).toBe(true);
  });

  it('notifies subscribers on change', () => {
    const model = new LayoutModelImpl();
    let calls = 0;
    const unsub = model.subscribe(() => {
      calls++;
    });
    model.openTab('/tmp/x.md');
    expect(calls).toBe(1);
    unsub();
    model.openTab('/tmp/y.md');
    expect(calls).toBe(1);
  });
});
