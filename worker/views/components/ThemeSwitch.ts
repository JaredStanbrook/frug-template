import { html } from "hono/html";

const CHOICES = [
  { theme: "light", icon: "sun", label: "Light" },
  { theme: "dark", icon: "moon", label: "Dark" },
  { theme: "system", icon: "laptop", label: "System" },
] as const;

/**
 * ThemeSwitch
 * Light, dark or system, one press each: a small segmented pill that lives in
 * the footer. The chosen one carries aria-pressed, which also styles it.
 * Each button is a full 44px target; only the chip inside it is drawn smaller.
 */
export const ThemeSwitch = () => html`
  <div
    role="group"
    aria-label="Appearance"
    class="inline-flex shrink-0 items-center rounded-full border border-border"
  >
    ${CHOICES.map(
      (choice) => html`
        <button
          type="button"
          data-theme-choice="${choice.theme}"
          aria-pressed="false"
          title="${choice.label}"
          class="group inline-flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground aria-pressed:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            class="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors group-aria-pressed:bg-accent"
          >
            <i data-lucide="${choice.icon}" class="h-4 w-4" aria-hidden="true"></i>
          </span>
          <span class="sr-only">${choice.label}</span>
        </button>
      `,
    )}
  </div>

  <script>
    (function () {
      // Rendered again by every boosted navigation; the listeners only once.
      if (window.__theme_switch_init) return;
      window.__theme_switch_init = true;

      const THEMES = ["light", "dark", "system"];
      const STORAGE_KEY = "vite-ui-theme";
      const root = document.documentElement;

      let currentTheme = localStorage.getItem(STORAGE_KEY) || "system";
      if (!THEMES.includes(currentTheme)) currentTheme = "system";

      function applyTheme(theme) {
        root.classList.remove(...THEMES);
        if (theme === "system") {
          const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
          root.classList.toggle("dark", prefersDark);
        } else {
          root.classList.add(theme);
        }
      }

      function markPressed(theme) {
        document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
          btn.setAttribute("aria-pressed", String(btn.dataset.themeChoice === theme));
        });
      }

      function setTheme(theme) {
        // A remembered theme is a functional cookie's job: kept only with consent.
        if (window.cookieConsent && window.cookieConsent.allows("functional")) {
          localStorage.setItem(STORAGE_KEY, theme);
        }
        currentTheme = theme;
        applyTheme(theme);
        markPressed(theme);
      }

      document.addEventListener("DOMContentLoaded", () => {
        setTheme(currentTheme);

        // Delegated, so a switch swapped in later works without rebinding.
        document.addEventListener("click", (e) => {
          const btn = e.target.closest("[data-theme-choice]");
          if (btn && THEMES.includes(btn.dataset.themeChoice)) setTheme(btn.dataset.themeChoice);
        });
      });

      // A boosted navigation swaps the body: the footer comes back unpressed,
      // and <theme-provider> reconnects and applies only the stored choice,
      // which is none without consent. Re-apply this page's choice over both.
      document.addEventListener("htmx:afterSettle", () => {
        applyTheme(currentTheme);
        markPressed(currentTheme);
      });

      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
        if (currentTheme === "system") applyTheme("system");
      });
    })();
  </script>
`;
