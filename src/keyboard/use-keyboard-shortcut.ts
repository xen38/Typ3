/**
 * React hook for registering a keyboard shortcut for the lifetime of a
 * component. The handler is captured via a ref so the registration stays
 * stable even when the handler closure changes between renders.
 */

import { useEffect, useRef } from 'react';
import { keyboardManager } from './manager';
import type { ShortcutRegistration } from './manager';

export function useKeyboardShortcut(reg: ShortcutRegistration): void {
  const handlerRef = useRef(reg.handler);
  handlerRef.current = reg.handler;

  useEffect(() => {
    const registration: ShortcutRegistration = {
      ...reg,
      handler: () => {
        handlerRef.current();
      },
    };
    keyboardManager.register(registration);
    return () => {
      keyboardManager.unregister(reg.id);
    };
  }, [
    reg.id,
    reg.key,
    JSON.stringify(reg.modifiers),
    reg.scope,
    reg.repeat,
    reg.name,
    reg.description,
  ]);
}
