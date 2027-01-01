import { LitElement, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";

export const THEMES = ["light", "dark", "system"] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_STORAGE_KEY = "vite-ui-theme";

const isTheme = (value: unknown): value is Theme => THEMES.includes(value as Theme);
const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");

@customElement("theme-provider")
export class ThemeProvider extends LitElement {
  @property({ type: String }) storageKey = THEME_STORAGE_KEY;
  @property({ type: String }) defaultTheme: Theme = "system";

  @state() private theme: Theme = "system";
  /** Kept so the listener is removed from the same object it was added to. */
  private media = darkQuery();

  createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    // The head script (worker/core/lib/theme.ts) already chose and applied this
    // visit's theme; reading storage here instead would undo a choice made
    // without consent (nothing stored) each time a boosted navigation
    // reconnects this element.
    this.theme = window.__theme ?? this.readStoredTheme() ?? this.defaultTheme;
    this.applyThemeToDocument(this.theme);

    window.addEventListener("theme-change", this.handleThemeEvent as EventListener);
    this.media.addEventListener("change", this.handleSystemChange);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("theme-change", this.handleThemeEvent as EventListener);
    this.media.removeEventListener("change", this.handleSystemChange);
  }

  private handleThemeEvent = (e: CustomEvent<{ theme: Theme }>) => {
    this.setTheme(e.detail.theme);
  };

  private handleSystemChange = () => {
    // The footer switch sets window.__theme without telling this element.
    if ((window.__theme ?? this.theme) === "system") {
      this.applyThemeToDocument("system");
    }
  };

  public setTheme(theme: Theme) {
    if (!isTheme(theme)) return;
    this.theme = theme;
    window.__theme = theme;
    this.applyThemeToDocument(theme);
    // Remembering it is functional storage: only with the visitor's consent.
    if (window.cookieConsent?.allows("functional")) {
      try {
        localStorage.setItem(this.storageKey, theme);
      } catch {
        // Storage blocked or full: the choice lasts for this visit.
      }
    }
  }

  /** The remembered theme, if storage can be read and holds a real one. */
  private readStoredTheme(): Theme | null {
    try {
      const stored = localStorage.getItem(this.storageKey);
      return isTheme(stored) ? stored : null;
    } catch {
      return null;
    }
  }

  private applyThemeToDocument(theme: Theme) {
    const resolved = theme === "system" ? (this.media.matches ? "dark" : "light") : theme;
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(resolved);
  }

  render() {
    return html`<div style="display: none;" aria-hidden="true"></div>`;
  }
}
declare global {
  interface Window {
    /** This visit's theme choice, set first by the head script (worker/core/lib/theme.ts). */
    __theme?: Theme;
  }
}

// Helper to trigger theme changes from other components
export function setTheme(theme: Theme) {
  window.dispatchEvent(
    new CustomEvent("theme-change", {
      detail: { theme },
    }),
  );
}
