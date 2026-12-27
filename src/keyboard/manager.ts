/**
 * Global keyboard shortcut registry (Phase: agent interaction infrastructure).
 *
 * Registers key combinations (modifiers + a single key) mapped to handlers and
 * matches them against `keydown` events. Supports Ctrl, Cmd, Alt and Shift,
 * plus a cross-platform `ctrlOrCmd` modifier (Cmd on macOS, Ctrl elsewhere).
 * Matching shortcuts can be triggered programmatically via `execute(id)`, which
 * is how external agents invoke shortcuts through Tauri IPC / the agent interface.
 */

export type Modifier = 'ctrl' | 'cmd' | 'alt' | 'shift' | 'ctrlOrCmd';

export interface Shortcut {
  /** Stable shortcut identifier. */
  id: string;
  /** Human-readable name. */
  name: string;
  /** Optional description shown in shortcuts UI. */
  description?: string;
  /** Single key, lowercased (e.g. "o", "s", "f"). */
  key: string;
  /** Active modifiers (platform-normalised). */
  modifiers: Modifier[];
  /** Where the shortcut is active. */
  scope: 'global' | 'editor' | 'sidebar';
  /** Action to run when the combination is pressed. */
  handler: () => void;
  /** Whether the handler fires on key repeat. */
  repeat: boolean;
}

export interface ShortcutRegistration {
  id: string;
  name: string;
  description?: string;
  key: string;
  modifiers?: Modifier[];
  scope?: 'global' | 'editor' | 'sidebar';
  handler: () => void;
  repeat?: boolean;
}

/** Modifier order used when serialising a combination to a string. */
const MODIFIER_ORDER: Modifier[] = ['ctrl', 'cmd', 'alt', 'shift'];

/** Keys that are modifiers themselves and should never match a shortcut key. */
const MODIFIER_KEYS = new Set([
  'Control',
  'Meta',
  'Alt',
  'Shift',
  'CapsLock',
  'Tab',
  'Escape',
  'Enter',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

function isMac(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPod|iPhone|iPad/.test(navigator.platform);
}

const IS_MAC = isMac();

function normaliseModifiers(mods: Modifier[]): Modifier[] {
  const out: Modifier[] = [];
  for (const m of mods) {
    out.push(m === 'ctrlOrCmd' ? (IS_MAC ? 'cmd' : 'ctrl') : m);
  }
  return out;
}

function modifierString(mods: Modifier[]): string {
  return MODIFIER_ORDER.filter((m) => mods.includes(m)).join('+');
}

function eventModifiers(event: KeyboardEvent): Modifier[] {
  const mods: Modifier[] = [];
  if (event.ctrlKey) mods.push('ctrl');
  if (event.metaKey) mods.push('cmd');
  if (event.altKey) mods.push('alt');
  if (event.shiftKey) mods.push('shift');
  return mods;
}

function parseKeydown(event: KeyboardEvent): { key: string; modifiers: Modifier[] } | null {
  const key = event.key;
  if (!key || MODIFIER_KEYS.has(key)) return null;
  return { key: key.toLowerCase(), modifiers: eventModifiers(event) };
}

export class KeyboardManager {
  private shortcuts = new Map<string, Shortcut>();
  private bySignature = new Map<string, Shortcut[]>();

  /** Register a shortcut. Re-registering the same id replaces it. */
  register(reg: ShortcutRegistration): void {
    const shortcut: Shortcut = {
      id: reg.id,
      name: reg.name,
      description: reg.description,
      key: reg.key.toLowerCase(),
      modifiers: normaliseModifiers(reg.modifiers ?? []),
      scope: reg.scope ?? 'global',
      handler: reg.handler,
      repeat: reg.repeat ?? false,
    };
    this.shortcuts.set(reg.id, shortcut);
    const sig = `${modifierString(shortcut.modifiers)}+${shortcut.key}`;
    const list = this.bySignature.get(sig) ?? [];
    this.bySignature.set(sig, [...list.filter((x) => x.id !== reg.id), shortcut]);
  }

  /** Unregister a shortcut by id. Returns true if it existed. */
  unregister(id: string): boolean {
    const shortcut = this.shortcuts.get(id);
    if (!shortcut) return false;
    this.shortcuts.delete(id);
    const sig = `${modifierString(shortcut.modifiers)}+${shortcut.key}`;
    const list = this.bySignature.get(sig);
    if (list) {
      const next = list.filter((x) => x.id !== id);
      if (next.length === 0) {
        this.bySignature.delete(sig);
      } else {
        this.bySignature.set(sig, next);
      }
    }
    return true;
  }

  /**
   * Handle a `keydown` event. Runs every matching shortcut handler and returns
   * true when at least one shortcut matched (caller should preventDefault).
   */
  handleKeydown(event: KeyboardEvent): boolean {
    const parsed = parseKeydown(event);
    if (!parsed) return false;
    const sig = `${modifierString(parsed.modifiers)}+${parsed.key}`;
    const list = this.bySignature.get(sig);
    if (!list) return false;

    let handled = false;
    for (const shortcut of list) {
      if (!event.repeat || shortcut.repeat) {
        shortcut.handler();
        handled = true;
      }
    }
    return handled;
  }

  /** Trigger a registered shortcut programmatically. Returns true if found. */
  execute(id: string): boolean {
    const shortcut = this.shortcuts.get(id);
    if (!shortcut) return false;
    shortcut.handler();
    return true;
  }

  /** All registered shortcuts (for the shortcuts UI / agent introspection). */
  getShortcuts(): Shortcut[] {
    return Array.from(this.shortcuts.values());
  }

  has(id: string): boolean {
    return this.shortcuts.has(id);
  }

  size(): number {
    return this.shortcuts.size;
  }
}

export const keyboardManager = new KeyboardManager();
