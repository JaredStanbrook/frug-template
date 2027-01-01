import { LitElement, html, PropertyValues } from "lit";
import { customElement, state } from "lit/decorators.js";
import { createIcons, Sun, Moon, Laptop } from "lucide";
import { setTheme, THEMES as themes, THEME_STORAGE_KEY, type Theme } from "./ThemeProvider";

@customElement("theme-toggle")
export class ThemeToggle extends LitElement {
  @state() private theme: Theme = "system";

  createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener("theme-change", this.syncTheme);
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      // Storage blocked
    }
    const theme = (window.__theme ?? saved) as Theme;
    if (themes.includes(theme)) this.theme = theme;
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener("theme-change", this.syncTheme);
  }

  private syncTheme = (e: Event) => {
    this.theme = (e as CustomEvent<{ theme: Theme }>).detail.theme;
  };

  updated(changedProperties: PropertyValues) {
    super.updated(changedProperties);
    createIcons({
      root: this,
      icons: { Sun, Moon, Laptop },
      attrs: {
        class: "h-5 w-5",
      },
    });
  }

  toggle() {
    const currentIndex = themes.indexOf(this.theme);
    const nextIndex = (currentIndex + 1) % themes.length;
    const nextTheme = themes[nextIndex];
    this.theme = nextTheme;
    setTheme(nextTheme);
  }

  render() {
    const next = themes[(themes.indexOf(this.theme) + 1) % themes.length];
    const label = `Theme: ${this.theme}. Switch to ${next}`;

    return html`
      <button
        @click=${this.toggle}
        type="button"
        class="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-base-content/50 bg-base-200 shadow-sm hover:bg-base-300 hover:text-base-content transition-colors"
        aria-label=${label}
        title=${label}
      >
        <span class="${this.theme === "light" ? "block" : "hidden"}">
          <i data-lucide="sun"></i>
        </span>

        <span class="${this.theme === "dark" ? "block" : "hidden"}">
          <i data-lucide="moon"></i>
        </span>

        <span class="${this.theme === "system" ? "block" : "hidden"}">
          <i data-lucide="laptop"></i>
        </span>
      </button>
    `;
  }
}
