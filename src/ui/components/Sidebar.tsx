/**
 * Sidebar: thin dark-grey navigation panel.
 *
 * Shows open documents, theme switcher, split controls, and shortcuts.
 */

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
  return (
    <aside className="typ3-sidebar typ3-sidebar-border">
      <div className="typ3-sidebar-header">Typ3</div>

      <nav style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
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
