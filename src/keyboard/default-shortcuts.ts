/**
 * Default keyboard shortcuts for Typ3.
 *
 * Handlers are not wired here; they are assigned when the shortcuts are
 * registered in the app shell (see `registerDefaultShortcuts` in app.tsx),
 * which gives the handlers access to the app's document/model state.
 */

import type { ShortcutRegistration } from './manager';

export const DEFAULT_SHORTCUTS: ShortcutRegistration[] = [
  {
    id: 'file.open',
    name: 'Open file',
    key: 'o',
    modifiers: ['ctrlOrCmd'],
    scope: 'global',
    description: 'Open a file',
    handler: () => {},
  },
  {
    id: 'file.save',
    name: 'Save',
    key: 's',
    modifiers: ['ctrlOrCmd'],
    scope: 'global',
    description: 'Save the current file',
    handler: () => {},
  },
  {
    id: 'file.new',
    name: 'New file',
    key: 'n',
    modifiers: ['ctrlOrCmd'],
    scope: 'global',
    description: 'Create a new file',
    handler: () => {},
  },
  {
    id: 'find',
    name: 'Find',
    key: 'f',
    modifiers: ['ctrlOrCmd'],
    scope: 'editor',
    description: 'Find in the active document',
    handler: () => {},
  },
  {
    id: 'command.palette',
    name: 'Command palette',
    key: 'p',
    modifiers: ['ctrlOrCmd'],
    scope: 'global',
    description: 'Open the command palette',
    handler: () => {},
  },
  {
    id: 'undo',
    name: 'Undo',
    key: 'z',
    modifiers: ['ctrlOrCmd'],
    scope: 'editor',
    description: 'Undo the last change',
    handler: () => {},
  },
  {
    id: 'redo',
    name: 'Redo',
    key: 'y',
    modifiers: ['ctrlOrCmd'],
    scope: 'editor',
    description: 'Redo the last undone change',
    handler: () => {},
  },
  {
    id: 'redo.shift',
    name: 'Redo',
    key: 'z',
    modifiers: ['ctrlOrCmd', 'shift'],
    scope: 'editor',
    description: 'Redo the last undone change',
    handler: () => {},
  },
  {
    id: 'find.next',
    name: 'Find next',
    key: 'g',
    modifiers: ['ctrlOrCmd'],
    scope: 'editor',
    description: 'Go to next match',
    handler: () => {},
  },
  {
    id: 'select.all',
    name: 'Select all',
    key: 'a',
    modifiers: ['ctrlOrCmd'],
    scope: 'editor',
    description: 'Select all document content',
    handler: () => {},
  },
];
