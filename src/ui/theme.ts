/**
 * Theme contract (Phase 2).
 *
 * One design language with three themes: day / sunset / night. Values are CSS
 * custom properties defined in src/ui/theme.css (implemented in Phase 4).
 * Vaporwave thin borders, custom window controls, thin dark-grey sidebar.
 */

export type ThemeName = "day" | "sunset" | "night";

export interface ThemeTokens {
  background: string;
  surface: string;
  sidebar: string;
  sidebarBorder: string; // vaporwave thin border
  text: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  border: string; // thin border
  cursor: string;
  selection: string;
  lineNumber: string;
  activeLine: string;
  gutterBackground: string;
  diagnosticError: string;
  diagnosticWarning: string;
  diagnosticInfo: string;
}

export interface ThemeContract {
  name: ThemeName;
  tokens: ThemeTokens;
  /** Apply theme by setting CSS custom properties on the host element. */
  apply(host: HTMLElement): void;
}

export class NotImplementedError extends Error {
  constructor(feature: string) {
    super(`Not implemented: ${feature}`);
    this.name = "NotImplementedError";
  }
}

/** Stub theme: day theme with placeholder tokens until CSS is implemented. */
import { THEME_TOKENS } from './theme-manager';

export class DayTheme implements ThemeContract {
  name: ThemeName = "day";
  tokens: ThemeTokens = THEME_TOKENS.day;

  apply(host: HTMLElement): void {
    applyTokens(host, this.tokens);
    host.setAttribute("data-theme", "day");
  }
}

export class SunsetTheme implements ThemeContract {
  name: ThemeName = "sunset";
  tokens: ThemeTokens = THEME_TOKENS.sunset;

  apply(host: HTMLElement): void {
    applyTokens(host, this.tokens);
    host.setAttribute("data-theme", "sunset");
  }
}

export class NightTheme implements ThemeContract {
  name: ThemeName = "night";
  tokens: ThemeTokens = THEME_TOKENS.night;

  apply(host: HTMLElement): void {
    applyTokens(host, this.tokens);
    host.setAttribute("data-theme", "night");
  }
}

function applyTokens(host: HTMLElement, tokens: ThemeTokens): void {
  const style = host.style;
  style.setProperty("--typ3-background", tokens.background);
  style.setProperty("--typ3-surface", tokens.surface);
  style.setProperty("--typ3-sidebar", tokens.sidebar);
  style.setProperty("--typ3-sidebar-border", tokens.sidebarBorder);
  style.setProperty("--typ3-text", tokens.text);
  style.setProperty("--typ3-text-muted", tokens.textMuted);
  style.setProperty("--typ3-accent", tokens.accent);
  style.setProperty("--typ3-accent-hover", tokens.accentHover);
  style.setProperty("--typ3-border", tokens.border);
  style.setProperty("--typ3-cursor", tokens.cursor);
  style.setProperty("--typ3-selection", tokens.selection);
  style.setProperty("--typ3-line-number", tokens.lineNumber);
  style.setProperty("--typ3-active-line", tokens.activeLine);
  style.setProperty("--typ3-gutter-background", tokens.gutterBackground);
  style.setProperty("--typ3-diagnostic-error", tokens.diagnosticError);
  style.setProperty("--typ3-diagnostic-warning", tokens.diagnosticWarning);
  style.setProperty("--typ3-diagnostic-info", tokens.diagnosticInfo);
}

export function themeFor(name: ThemeName): ThemeContract {
  switch (name) {
    case "day":
      return new DayTheme();
    case "sunset":
      return new SunsetTheme();
    case "night":
      return new NightTheme();
    default:
      return new DayTheme();
  }
}
