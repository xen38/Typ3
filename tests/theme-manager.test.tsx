import { describe, expect, it } from 'vitest';
import { render, act, screen } from '@testing-library/react';
import { ThemeProvider, useTheme, THEME_TOKENS } from '@/ui/theme-manager';
import type { ThemeName } from '@/ui/theme';

function readStoredTheme(): string | null {
  return window.localStorage.getItem('typ3-theme');
}

function Probe() {
  const { theme, setTheme } = useTheme();
  return (
    <div data-testid="theme-probe" data-theme={theme} onClick={() => setTheme('night')}>
      {theme}
    </div>
  );
}

function renderWithTheme(initial?: ThemeName) {
  if (initial !== undefined) {
    window.localStorage.setItem('typ3-theme', initial);
  }
  render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>
  );
  return screen.getByTestId('theme-probe');
}

describe('ThemeManager', () => {
  it('THEME_TOKENS covers all themes with every token', () => {
    const themes: ThemeName[] = ['day', 'sunset', 'night'];
    for (const name of themes) {
      const tokens = THEME_TOKENS[name];
      expect(tokens.background).toBeDefined();
      expect(tokens.surface).toBeDefined();
      expect(tokens.text).toBeDefined();
      expect(tokens.accent).toBeDefined();
      expect(tokens.border).toBeDefined();
      expect(tokens.diagnosticError).toBeDefined();
    }
  });

  it('defaults to day theme and persists selection to localStorage', () => {
    window.localStorage.removeItem('typ3-theme');
    const probe = renderWithTheme();
    expect(probe.dataset.theme).toBe('day');

    act(() => {
      probe.click();
    });
    expect(readStoredTheme()).toBe('night');
  });

  it('restores a stored theme on initialization', () => {
    const probe = renderWithTheme('sunset');
    expect(probe.dataset.theme).toBe('sunset');
  });

  it('ignores invalid stored themes', () => {
    const probe = renderWithTheme('not-a-theme' as ThemeName);
    expect(probe.dataset.theme).toBe('day');
  });
});
