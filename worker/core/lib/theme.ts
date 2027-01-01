// worker/core/lib/theme.ts
//
// THEME_SCRIPT runs in every page's head, before the stylesheet, so the first
// paint already has the right `light`/`dark` class on <html>. Without it the
// class came from the client bundle or the footer script, both of which run
// after the page has painted, and a dark-mode visitor saw a light flash.
//
// It also leaves the visit's choice in `window.__theme`, which
// <theme-provider> (worker/core/components/ui/ThemeProvider.ts) and the footer
// switch (worker/core/views/components/ThemeSwitch.ts) read instead of re-reading
// storage. Without consent nothing is stored, so storage alone would forget a
// choice made on this visit and flip the theme back on a boosted navigation.

export const THEME_STORAGE_KEY = "vite-ui-theme";

export const THEME_SCRIPT = `(function () {
  var root = document.documentElement, t;
  try { t = localStorage.getItem("${THEME_STORAGE_KEY}"); } catch (e) {}
  if (t !== "light" && t !== "dark") t = "system";
  window.__theme = t;
  var dark = t === "dark" || (t === "system" && !!window.matchMedia &&
    matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.remove("light", "dark");
  root.classList.add(dark ? "dark" : "light");
})()`;
