import { describe, expect, it, beforeEach } from 'vitest';
import { KeyboardManager, keyboardManager } from '@/keyboard/manager';
import type { ShortcutRegistration } from '@/keyboard/manager';

function makeReg(overrides: Partial<ShortcutRegistration> = {}): ShortcutRegistration {
  return {
    id: 'test.shortcut',
    name: 'Test',
    key: 't',
    modifiers: [],
    scope: 'global',
    handler: () => {},
    ...overrides,
  };
}

function keyEvent(key: string, mods: { ctrl?: boolean; meta?: boolean; alt?: boolean; shift?: boolean } = {}): KeyboardEvent {
  return {
    key,
    ctrlKey: !!mods.ctrl,
    metaKey: !!mods.meta,
    altKey: !!mods.alt,
    shiftKey: !!mods.shift,
    repeat: false,
  } as unknown as KeyboardEvent;
}

describe('KeyboardManager', () => {
  let mgr: KeyboardManager;

  beforeEach(() => {
    mgr = new KeyboardManager();
  });

  it('registers and executes a shortcut by id', () => {
    let called = false;
    mgr.register(makeReg({ id: 'a', handler: () => { called = true; } }));
    expect(mgr.has('a')).toBe(true);
    expect(mgr.execute('a')).toBe(true);
    expect(called).toBe(true);
    expect(mgr.execute('missing')).toBe(false);
  });

  it('unregisters a shortcut', () => {
    mgr.register(makeReg({ id: 'a' }));
    expect(mgr.size()).toBe(1);
    expect(mgr.unregister('a')).toBe(true);
    expect(mgr.size()).toBe(0);
    expect(mgr.unregister('a')).toBe(false);
  });

  it('re-registering the same id replaces the shortcut', () => {
    let calls = 0;
    mgr.register(makeReg({ id: 'a', handler: () => { calls += 1; } }));
    mgr.register(makeReg({ id: 'a', key: 'x', handler: () => { calls += 10; } }));
    expect(mgr.size()).toBe(1);
    expect(mgr.execute('a')).toBe(true);
    expect(calls).toBe(10);
  });

  it('matches a keydown event for a registered combination', () => {
    let called = false;
    mgr.register(makeReg({ id: 'a', key: 'o', modifiers: ['ctrl'], handler: () => { called = true; } }));
    expect(mgr.handleKeydown(keyEvent('o', { ctrl: true }))).toBe(true);
    expect(called).toBe(true);
  });

  it('does not match when modifiers differ', () => {
    let called = false;
    mgr.register(makeReg({ id: 'a', key: 'o', modifiers: ['ctrl'], handler: () => { called = true; } }));
    mgr.handleKeydown(keyEvent('o', { ctrl: true, shift: true }));
    expect(called).toBe(false);
    called = false;
    mgr.handleKeydown(keyEvent('O', { ctrl: true }));
    expect(called).toBe(true); // case-insensitive key
  });

  it('ignores modifier-only keys', () => {
    let called = false;
    mgr.register(makeReg({ id: 'a', key: 'o' }));
    expect(mgr.handleKeydown(keyEvent('Control'))).toBe(false);
    expect(called).toBe(false);
  });

  it('respects the repeat flag', () => {
    const calls: number[] = [];
    mgr.register(makeReg({ id: 'a', key: 'o', repeat: false, handler: () => calls.push(1) }));
    mgr.register(makeReg({ id: 'b', key: 'p', repeat: true, handler: () => calls.push(2) }));

    const press = (key: string, repeat: boolean) =>
      mgr.handleKeydown({ key, repeat } as unknown as KeyboardEvent);

    press('o', false);
    expect(calls).toEqual([1]);
    press('o', true); // repeat event, shortcut.repeat === false → ignored
    expect(calls).toEqual([1]);
    press('p', true); // repeat event, shortcut.repeat === true → fires
    expect(calls).toEqual([1, 2]);
  });

  it('exposes all shortcuts for introspection', () => {
    mgr.register(makeReg({ id: 'a', name: 'One' }));
    mgr.register(makeReg({ id: 'b', name: 'Two', key: 'w' }));
    const list = mgr.getShortcuts();
    expect(list.map((s) => s.id).sort()).toEqual(['a', 'b']);
    expect(list.find((s) => s.id === 'a')?.key).toBe('t');
  });
});

describe('keyboardManager singleton', () => {
  it('is a KeyboardManager instance', () => {
    expect(keyboardManager).toBeInstanceOf(KeyboardManager);
  });
});
