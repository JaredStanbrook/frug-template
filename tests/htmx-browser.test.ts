import { resolve } from "node:path";
import { expect, it, vi } from "vitest";
import { launchChromium } from "../scripts/lib/browser";
import { createTestApp, get } from "./utils/uiApp";

vi.mock("../kits/index", () => ({ KITS: [] }));

// Build first, then run with FRUG_BROWSER_TEST=1 and the screenshot runner's
// Playwright setup. Route fulfillment keeps the test off the network.
it.runIf(process.env.FRUG_BROWSER_TEST === "1")(
  "renders icons and reveals on load and swap, scrolls on boost, and handles HTTP errors",
  async () => {
    const shell = await (await get(createTestApp(null), "/login")).text();
    const browser = await launchChromium();
    try {
      const page = await browser.newPage({ reducedMotion: "no-preference" });
      const errors: string[] = [];
      page.on("pageerror", (error: Error) => errors.push(error.message));

      const initial = `
        <div id="initial" data-reveal><i data-lucide="search"></i></div>
        <div id="result">Original content</div>
        <button hx-get="/fragment" hx-target="#result">Load fragment</button>
        <button hx-get="/status/409" hx-target="#result" hx-status:409="swap:innerHTML">Show conflict</button>
        <button hx-get="/status/422" hx-target="#result" hx-status:422="swap:innerHTML push:false">Show validation</button>
        ${[204, 400, 403, 409, 422, 429, 500]
          .map(
            (status) =>
              `<button hx-get="/status/${status}" hx-target="#result">Get ${status}</button>`,
          )
          .join("")}
        <div style="height: 200vh"></div>
        <a href="/next">Open next page</a>
      `;
      const destination = `
        <div id="next" data-reveal><i data-lucide="search"></i></div>
        <div style="height: 200vh"></div>
      `;

      await page.route("http://localhost:3000/**", async (route: any) => {
        const { pathname } = new URL(route.request().url());
        if (pathname.startsWith("/static/")) {
          return route.fulfill({ path: resolve("dist/client", pathname.slice(1)) });
        }

        if (pathname.startsWith("/status/")) {
          const status = Number(pathname.split("/").at(-1));
          return route.fulfill({
            status,
            contentType: "text/html",
            headers:
              status === 429
                ? {
                    "HX-Trigger": JSON.stringify({
                      toast: { target: "body", message: "Try again later" },
                    }),
                  }
                : undefined,
            body: status === 204 ? undefined : `<p id="status-body">Details for ${status}</p>`,
          });
        }
        if (pathname === "/fragment") {
          return route.fulfill({
            contentType: "text/html",
            body: '<div id="fragment" data-reveal><i data-lucide="search"></i></div>',
          });
        }
        const body = shell
          .replaceAll("/worker/core/components/main.ts", "/static/client.js")
          .replaceAll("/worker/index.css", "/static/main.css")
          .replace(
            /(<main\b[^>]*>)[\s\S]*?<\/main>/,
            `$1${pathname === "/next" ? destination : initial}</main>`,
          );
        return route.fulfill({ contentType: "text/html", body });
      });

      await page.goto("http://localhost:3000/");
      await page.locator("#initial[data-revealed] svg").waitFor();

      await page.evaluate(() => {
        document.body.dataset.errorToasts = "0";
        window.addEventListener("toast", () => {
          document.body.dataset.errorToasts = String(Number(document.body.dataset.errorToasts) + 1);
        });
      });
      for (const [name, status] of [
        ["Show conflict", 409],
        ["Show validation", 422],
      ] as const) {
        await page.getByRole("button", { name }).click();
        await page.getByText(`Details for ${status}`, { exact: true }).waitFor();
        expect(await page.locator("body").getAttribute("data-error-toasts")).toBe("0");
      }

      await page.getByRole("button", { name: "Load fragment" }).click();
      await page.locator("#fragment[data-revealed] svg").waitFor();
      let expectedToasts = 0;
      for (const status of [204, 400, 403, 409, 422, 429, 500]) {
        const response = page.waitForResponse(`**/status/${status}`);
        const button = page.getByRole("button", { name: `Get ${status}`, exact: true });
        await button.click();
        expect((await response).status()).toBe(status);
        await page.locator("button.htmx-request").waitFor({ state: "hidden" });
        if (status !== 204) expectedToasts++;
        expect(await page.locator("body").getAttribute("data-error-toasts")).toBe(
          String(expectedToasts),
        );
        expect(await page.locator("#result #fragment").count()).toBe(1);
        if (status === 429) await page.getByText("Try again later", { exact: true }).waitFor();
      }

      const next = page.getByRole("link", { name: "Open next page" });
      await next.scrollIntoViewIfNeeded();
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
      await page.evaluate(() => {
        document.addEventListener("htmx:before:viewTransition", () => {
          document.documentElement.dataset.viewTransitionRan = "true";
        });
      });
      const navigation = page.waitForRequest("**/next");
      await next.click();
      expect((await navigation).headers()["hx-boosted"]).toBe("true");
      await page.locator("#next[data-revealed] svg").waitFor();
      await page.waitForFunction(() => window.scrollY === 0);
      expect(await page.locator("html").getAttribute("data-view-transition-ran")).toBe("true");
      expect(errors).toEqual([]);
    } finally {
      await browser.close();
    }
  },
  30_000,
);
