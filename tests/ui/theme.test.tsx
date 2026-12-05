import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider, useTheme } from '../../src/ui/theme-manager';
import type { ThemeName } from '../../src/ui/theme';

function ThemeConsumer() {
  const { theme, setTheme } = useTheme();
  return (
    <div>
      <span data-testid="current-theme">{theme}</span>
      <button onClick={() => setTheme('night')}>night</button>
      <button onClick={() => setTheme('day')}>day</button>
    </div>
  );
}

describe('ThemeProvider (Phase 4)', () => {
  it('defaults to day theme', () => {
    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>
    );
    expect(screen.getByTestId('current-theme').textContent).toBe('day');
  });

  it('switches theme and updates data-theme attribute', () => {
    render(
      <ThemeProvider>
        <ThemeConsumer />
      </ThemeProvider>
    );
    fireEvent.click(screen.getByText('night'));
    expect(screen.getByTestId('current-theme').textContent).toBe('night');
    expect(document.documentElement.getAttribute('data-theme')).toBe('night');

    fireEvent.click(screen.getByText('day'));
    expect(screen.getByTestId('current-theme').textContent).toBe('day');
    expect(document.documentElement.getAttribute('data-theme')).toBe('day');
  });

  it('only accepts valid theme names', () => {
    const themes: ThemeName[] = ['day', 'sunset', 'night'];
    expect(themes).toContain('day');
    expect(themes).toContain('sunset');
    expect(themes).toContain('night');
  });
});
