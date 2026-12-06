import { html } from "hono/html";

const CHOICES = [
  { theme: "light", icon: "sun", label: "Light" },
  { theme: "dark", icon: "moon", label: "Dark" },
  { theme: "system", icon: "laptop", label: "System" },
] as const;

/**
 * ThemeSwitch
 * Light, dark or system, one press each: three bare icons in the footer, no
 * box around them. The chosen one carries aria-pressed, which also styles it:
 * full colour and a dot beneath, so the state is not told by colour alone.
 * Each button is still a full 44px target; only the icon is drawn.
 */
export const ThemeSwitch = () => html`
  <div role="group" aria-label="Appearance" class="inline-flex shrink-0 items-center">
    ${CHOICES.map(
      (choice) => html`
        <button
          type="button"
          data-theme-choice="${choice.theme}"
          aria-pressed="false"
          title="${choice.label}"
          class="group inline-flex h-11 w-11 flex-col items-center justify-center gap-1 rounded-full text-base-content/70 transition-colors hover:text-base-content aria-pressed:text-base-content focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <i data-lucide="${choice.icon}" class="h-4 w-4" aria-hidden="true"></i>
          <span
            class="h-1 w-1 rounded-full bg-transparent transition-colors group-aria-pressed:bg-base-content"
            aria-hidden="true"
          ></span>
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
