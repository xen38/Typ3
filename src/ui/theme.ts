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
export class StubTheme implements ThemeContract {
  name: ThemeName = "day";
  tokens: ThemeTokens = {
    background: "#ffffff",
    surface: "#f5f5f5",
    sidebar: "#eaeaea",
    sidebarBorder: "#cccccc",
    text: "#111111",
    textMuted: "#666666",
    accent: "#2563eb",
    accentHover: "#1d4ed8",
    border: "#cccccc",
    cursor: "#111111",
    selection: "#b3d7ff",
    lineNumber: "#999999",
    activeLine: "#ffffe0",
    gutterBackground: "#f9f9f9",
    diagnosticError: "#ef4444",
    diagnosticWarning: "#f59e0b",
    diagnosticInfo: "#3b82f6",
  };

  apply(): void {
    throw new NotImplementedError("Theme.apply");
  }
}
