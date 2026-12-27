/**
 * Sidebar: thin dark-grey navigation panel.
 *
 * Shows open documents, theme switcher, split controls, and shortcuts.
 */

import { useCallback, useRef } from 'react';
import type { ThemeName } from '../theme';

export interface SidebarProps {
  onNewFile: () => void;
  onOpenFile: () => void;
  onSplit: (count: number) => void;
  onUnsplit: () => void;
  onShortcuts: () => void;
  onThemeChange: (theme: ThemeName) => void;
  currentTheme: ThemeName;
}

export function Sidebar({
  onNewFile,
  onOpenFile,
  onSplit,
  onUnsplit,
  onShortcuts,
  onThemeChange,
  currentTheme,
}: SidebarProps) {
  const navRef = useRef<HTMLDivElement>(null);

  const handleNavKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      const buttons = navRef.current?.querySelectorAll<HTMLButtonElement>('button');
      if (!buttons || buttons.length === 0) return;
      const active = buttons[document.activeElement === navRef.current ? -1 : 0] ?? buttons[0];
      const index = Array.from(buttons).indexOf(document.activeElement as HTMLButtonElement);

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        const next = buttons[Math.min(index + 1, buttons.length - 1)];
        next?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        const prev = buttons[Math.max(index - 1, 0)];
        prev?.focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        buttons[0]?.focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        buttons[buttons.length - 1]?.focus();
      }
    },
    []
  );

  return (
    <aside className="typ3-sidebar typ3-sidebar-border">
      <div className="typ3-sidebar-header">Typ3</div>

      <nav
        ref={navRef}
        tabIndex={-1}
        aria-label="Navigation"
        onKeyDown={handleNavKeyDown}
        style={{
          padding: '12px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          flex: 1,
          outline: 'none',
        }}
      >
        <button
          className="typ3-button primary"
          onClick={onNewFile}
          style={{ width: '100%', textAlign: 'left' }}
        >
          + New file
        </button>
        <button
          className="typ3-button secondary"
          onClick={onOpenFile}
          style={{ width: '100%', textAlign: 'left' }}
        >
          Open file…
        </button>
      </nav>

      <div style={{ padding: '12px 16px', borderTop: '1px solid var(--typ3-sidebar-border)' }}>
        <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--typ3-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
          View
        </div>
        <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
          <button className="typ3-icon-button" aria-label="Single column" title="1 column" onClick={() => onSplit(1)}>
            1
          </button>
          <button className="typ3-icon-button" aria-label="Two columns" title="2 columns" onClick={() => onSplit(2)}>
            2
          </button>
          <button className="typ3-icon-button" aria-label="Three columns" title="3 columns" onClick={() => onSplit(3)}>
            3
          </button>
          <button className="typ3-icon-button" aria-label="Four squares" title="2x2 grid" onClick={() => onSplit(4)}>
            4
          </button>
          <button className="typ3-icon-button" aria-label="Unsplit" title="Unsplit" onClick={onUnsplit}>
            ⟳
          </button>
        </div>

        <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--typ3-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
          Theme
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['day', 'sunset', 'night'] as const).map((theme: ThemeName) => (
            <button
              key={theme}
              className="typ3-icon-button"
              aria-label={`Theme: ${theme}`}
              title={theme}
              style={{
                background: currentTheme === theme ? 'var(--typ3-accent)' : 'var(--typ3-surface)',
                color: currentTheme === theme ? '#fff' : 'var(--typ3-text-muted)',
                borderColor: currentTheme === theme ? 'var(--typ3-accent)' : 'var(--typ3-border)',
                fontSize: 10,
                padding: 4,
                width: 26,
                height: 26,
              }}
              onClick={() => onThemeChange(theme)}
            >
              {theme.charAt(0).toUpperCase() + theme.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: '12px 16px', borderTop: '1px solid var(--typ3-sidebar-border)', marginTop: 'auto' }}>
        <button
          className="typ3-button secondary"
          onClick={onShortcuts}
          style={{ width: '100%', textAlign: 'left' }}
        >
          ⌨ Shortcuts
        </button>
      </div>
    </aside>
  );
}
