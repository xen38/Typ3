/**
 * DOM keyboard event listener.
 *
 * Attaches a single `keydown` listener to a target (window by default) and
 * forwards events to the global `KeyboardManager`. Only one listener is kept
 * alive at a time; attaching again is a no-op until detached.
 */

import { keyboardManager } from './manager';

export class KeyboardListener {
  private attached = false;
  private handler: ((event: KeyboardEvent) => void) | null = null;
  private target: EventTarget | null = null;

  attach(target: EventTarget = window): () => void {
    if (this.attached) {
      return () => this.detach();
    }
    this.handler = (event: KeyboardEvent) => {
      const handled = keyboardManager.handleKeydown(event);
      if (handled) {
        event.preventDefault();
      }
    };
    target.addEventListener('keydown', this.handler as EventListener);
    this.target = target;
    this.attached = true;
    return () => this.detach();
  }

  detach(): void {
    if (this.handler && this.target && this.attached) {
      this.target.removeEventListener('keydown', this.handler as EventListener);
    }
    this.attached = false;
    this.handler = null;
    this.target = null;
  }

  isAttached(): boolean {
    return this.attached;
  }
}

export const keyboardListener = new KeyboardListener();
