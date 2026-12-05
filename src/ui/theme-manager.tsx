/**
 * Theme manager (Phase 4).
 *
 * Applies day / sunset / night themes via CSS custom properties on the host
 * element and exposes a React context so any component can read/switch theme.
 * Persists the chosen theme in localStorage.
 */

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ThemeName, ThemeTokens } from './theme';

const STORAGE_KEY = 'typ3-theme';
const DEFAULT_THEME: ThemeName = 'day';

/** Built-in theme token sets mirrored from theme.css. */
export const THEME_TOKENS: Record<ThemeName, ThemeTokens> = {
  day: {
    background: '#ffffff',
    surface: '#f5f5f5',
    sidebar: '#eaeaea',
    sidebarBorder: '#cccccc',
    text: '#111111',
    textMuted: '#666666',
    accent: '#2563eb',
    accentHover: '#1d4ed8',
    border: '#cccccc',
    cursor: '#111111',
    selection: '#b3d7ff',
    lineNumber: '#999999',
    activeLine: '#ffffe0',
    gutterBackground: '#f9f9f9',
    diagnosticError: '#ef4444',
    diagnosticWarning: '#f59e0b',
    diagnosticInfo: '#3b82f6',
  },
  sunset: {
    background: '#2d1b33',
    surface: '#3a2440',
    sidebar: '#241028',
    sidebarBorder: '#7a3e70',
    text: '#f8e7f0',
    textMuted: '#c3a0bf',
    accent: '#ff7eb3',
    accentHover: '#ff9cc9',
    border: '#7a3e70',
    cursor: '#ff7eb3',
    selection: '#5c3a64',
    lineNumber: '#9a6b94',
    activeLine: '#4a2c52',
    gutterBackground: '#2d1b33',
    diagnosticError: '#ff6b6b',
    diagnosticWarning: '#ffb86b',
    diagnosticInfo: '#a2d2ff',
  },
  night: {
    background: '#0f172a',
    surface: '#1e293b',
    sidebar: '#0b1120',
    sidebarBorder: '#334155',
    text: '#f1f5f9',
    textMuted: '#94a3b8',
    accent: '#38bdf8',
    accentHover: '#7dd3fc',
    border: '#334155',
    cursor: '#38bdf8',
    selection: '#1e40af',
    lineNumber: '#64748b',
    activeLine: '#1e3a5f',
    gutterBackground: '#0f172a',
    diagnosticError: '#f87171',
    diagnosticWarning: '#fbbf24',
    diagnosticInfo: '#38bdf8',
  },
};

interface ThemeManagerState {
  theme: ThemeName;
  setTheme: (next: ThemeName) => void;
}

const ThemeContext = createContext<ThemeManagerState | undefined>(undefined);

export function useTheme(): ThemeManagerState {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>(() => {
    if (typeof window === 'undefined') {
      return DEFAULT_THEME;
    }
    const stored = window.localStorage.getItem(STORAGE_KEY) as ThemeName | null;
    if (stored && stored in THEME_TOKENS) {
      return stored;
    }
    return DEFAULT_THEME;
  });

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, theme);
    document.documentElement.setAttribute('data-theme', theme);
    // Fallback: also apply token colors as inline styles for non-CSS environments.
    applyTokensTo(document.documentElement, THEME_TOKENS[theme]);
  }, [theme]);

  const setTheme = (next: ThemeName) => {
    setThemeState(next);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

function applyTokensTo(host: HTMLElement, tokens: ThemeTokens): void {
  const style = host.style;
  style.setProperty('--typ3-background', tokens.background);
  style.setProperty('--typ3-surface', tokens.surface);
  style.setProperty('--typ3-sidebar', tokens.sidebar);
  style.setProperty('--typ3-sidebar-border', tokens.sidebarBorder);
  style.setProperty('--typ3-text', tokens.text);
  style.setProperty('--typ3-text-muted', tokens.textMuted);
  style.setProperty('--typ3-accent', tokens.accent);
  style.setProperty('--typ3-accent-hover', tokens.accentHover);
  style.setProperty('--typ3-border', tokens.border);
  style.setProperty('--typ3-cursor', tokens.cursor);
  style.setProperty('--typ3-selection', tokens.selection);
  style.setProperty('--typ3-line-number', tokens.lineNumber);
  style.setProperty('--typ3-active-line', tokens.activeLine);
  style.setProperty('--typ3-gutter-background', tokens.gutterBackground);
  style.setProperty('--typ3-diagnostic-error', tokens.diagnosticError);
  style.setProperty('--typ3-diagnostic-warning', tokens.diagnosticWarning);
  style.setProperty('--typ3-diagnostic-info', tokens.diagnosticInfo);
}
