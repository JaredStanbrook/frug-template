/**
 * Chromium for the design scripts. Playwright is deliberately not a
 * dependency (as with scripts/og-image.mjs): it is a large install that only
 * these local tools need. `createRequire` finds a project install
 * (`npm i -D playwright`) or a global one on NODE_PATH, which a plain ESM
 * import would not.
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export const SIZES = {
  desktop: { width: 1280, height: 800 },
  // Design Stage 1 judges the sandbox at this width.
  wide: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
} as const;
export type SizeName = keyof typeof SIZES;

export async function launchChromium(): Promise<any> {
  let chromium: any;
  try {
    ({ chromium } = require("playwright"));
  } catch {
    console.error(
      "Playwright is not installed. Run `npm i -D playwright && npx playwright install chromium`,\n" +
        "or point CHROMIUM_PATH at a Chromium already on disk.",
    );
    process.exit(1);
  }
  return chromium.launch(
    process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
  );
}

/**
 * Sets the consent cookie to "allow nothing optional" (format in
 * worker/core/lib/consent.ts), so the banner never covers a screenshot and no
 * analytics are recorded for a scripted visit.
 */
export async function skipConsentBanner(context: any, origin: string): Promise<void> {
  await context.addCookies([{ name: "cookie_consent", value: "1.000", url: origin }]);
}

/**
 * tsx compiles with esbuild's keepNames, which wraps each named function
 * inside a `page.evaluate` callback in a `__name()` call. That helper exists
 * in Node, not in the page, so the callback throws "__name is not defined".
 * A no-op stands in for it. Add it to every context whose pages evaluate code.
 */
export async function allowPageEvaluate(context: any): Promise<void> {
  await context.addInitScript("globalThis.__name = (fn) => fn;");
}
