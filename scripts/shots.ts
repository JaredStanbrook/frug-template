/**
 * Screenshot the running site: every page in light and dark, at desktop and
 * phone width, plus a contact sheet to look at them side by side.
 *
 * It is the "open it in a real browser" step from the frugal skill made into
 * one command, so the agent (and you) can look at a change rather than trust
 * that HTML came back. The same PNGs go in a pull request.
 *
 * Usage (start the site first with `npm run dev`):
 *   npm run shots                         # every page in STATIC_ROUTES
 *   npm run shots -- /notes /profile --auth
 *   npm run shots -- / --only dark --size phone
 *   npm run shots -- --url https://staging.example.com
 *   npm run shots -- /pricing --a11y      # also run axe-core's WCAG A/AA checks
 *   npm run shots -- /_sandbox/index.html --size wide,phone --out design/sandbox
 *
 * --auth signs in through /login with SHOTS_EMAIL and SHOTS_PASSWORD from
 * .dev.vars (make the account with `npm run create-admin:local`) for the
 * pages that need it: each page is shot signed out first, and again signed
 * in only if it sent the visitor to /login. So /login and /register still
 * show their forms in the same run. An account with a second factor cannot
 * sign in this way.
 *
 * --a11y runs axe-core (a dev dependency) on each page in each theme and size,
 * so contrast is checked in dark mode too. Each violation is reported like a
 * console error: on a `!` line and in the contact sheet.
 *
 * Writes <out>/<page>.<theme>.<size>.png and <out>/index.html; <out> is
 * design/shots unless --out names another folder. --size takes a
 * comma-separated list of desktop (1280), wide (1440) and phone (390).
 * design/shots/ is git-ignored. Playwright is not a dependency: see
 * scripts/lib/browser.ts.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { launchChromium, SIZES, skipConsentBanner, type SizeName } from "./lib/browser";
import { shotPages, type ShotRole } from "./lib/shot-pages";
import { installedKits } from "./lib/kit";
import { isGateEnabled } from "../worker/services/access-gate.service";
import { parseDevVars, slug, staticRoutes, wranglerVar } from "./lib/design";

const ROOT = new URL("..", import.meta.url).pathname;
const read = (file: string) => readFileSync(join(ROOT, file), "utf8");

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    url: { type: "string", default: "http://localhost:3000" },
    only: { type: "string" },
    size: { type: "string" },
    inventory: { type: "boolean" },
    auth: { type: "boolean", default: false },
    a11y: { type: "boolean", default: false },
    out: { type: "string", default: "design/shots" },
  },
});
const OUT = join(ROOT, values.out!);

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const THEMES = ["light", "dark"] as const;
type Theme = (typeof THEMES)[number];
const themes: Theme[] = values.only
  ? THEMES.includes(values.only as Theme)
    ? [values.only as Theme]
    : fail("--only takes light or dark")
  : [...THEMES];
const sizes = (values.size ?? (values.inventory ? "wide,phone" : "desktop,phone")).split(
  ",",
) as SizeName[];
for (const size of sizes) {
  if (!(size in SIZES)) fail(`--size takes ${Object.keys(SIZES).join(", ")}`);
}

const devVars = existsSync(join(ROOT, ".dev.vars")) ? parseDevVars(read(".dev.vars")) : {};
function setting(key: string) {
  return process.env[key] || devVars[key] || fail("Set " + key + " for local screenshots.");
}
if (
  values.inventory &&
  (positionals.length ||
    values.auth ||
    values.only ||
    values.size ||
    values.url !== "http://localhost:3000")
) {
  fail("--inventory uses local fixtures and defines its own paths, sessions, sizes and themes.");
}
const inventory = values.inventory
  ? shotPages(
      read("worker/notes-example.ts").includes("../examples/notes-demo/routes"),
      isGateEnabled({
        ACCESS_GATE: devVars.ACCESS_GATE ?? wranglerVar(read("wrangler.jsonc"), "ACCESS_GATE"),
      }),
      installedKits({ root: ROOT }),
    ).map((entry) => {
      const path =
        entry.path ??
        entry.route.replace(":id", () =>
          encodeURIComponent(
            setting(entry.route.startsWith("/notes/") ? "SHOTS_NOTE_ID" : "SHOTS_USER_ID"),
          ),
        );
      return { ...entry, path };
    })
  : undefined;
const paths =
  inventory?.map((entry) => entry.path) ??
  (positionals.length ? positionals : staticRoutes(read("worker/routes/seo.ts")));
if (paths.length === 0) fail("No pages: pass paths, or list some in STATIC_ROUTES.");

const base = new URL(values.url!);

interface Shot {
  path: string;
  theme: Theme;
  size: SizeName;
  file: string;
  role?: ShotRole;
  expected?: number;
  shell?: boolean;
  status: number;
  landedOn: string;
  errors: string[];
}

async function signIn(browser: any, role: ShotRole = "admin"): Promise<unknown> {
  const prefix = role === "user" ? "SHOTS_USER_" : "SHOTS_";
  const email = setting(prefix + "EMAIL");
  const password = setting(prefix + "PASSWORD");
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  await skipConsentBanner(context, base.origin);
  const page = await context.newPage();
  await page.goto(new URL("/login", base).href, { waitUntil: "networkidle" });
  await page.fill("#login-form [name=email]", email);
  await page.fill("#login-form [name=password]", password);
  await page.click("#login-form button");
  await page
    .waitForURL((url: URL) => !url.pathname.startsWith("/login"), { timeout: 15_000 })
    .catch(() => fail("Sign-in did not leave /login. Check SHOTS_EMAIL and SHOTS_PASSWORD."));
  const state = await context.storageState();
  await context.close();
  return state;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

function contactSheet(shots: Shot[]): string {
  const rows = [...new Set(shots.map((s) => s.path))].map((path) => {
    const cells = shots
      .filter((s) => s.path === path)
      .map(
        (s) => `<figure class="${s.size}">
          <a href="${s.file}"><img src="${s.file}" alt="${escapeHtml(`${path}, ${s.theme}, ${s.size}`)}" loading="lazy" /></a>
          <figcaption>${s.role ?? ""} ${s.status} · ${s.theme} · ${s.size}${s.shell ? " · navbar + footer" : ""}${s.landedOn !== path ? ` · landed on ${escapeHtml(s.landedOn)}` : ""}</figcaption>
          ${s.errors.length ? `<ul>${s.errors.map((e) => `<li>${escapeHtml(e)}</li>`).join("")}</ul>` : ""}
        </figure>`,
      )
      .join("");
    return `<section><h2>${escapeHtml(path)}</h2><div class="row">${cells}</div></section>`;
  });
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Shots</title>
<style>
  :root { color-scheme: light dark; font-family: ui-sans-serif, system-ui, sans-serif; }
  body { margin: 0; padding: 24px; background: Canvas; color: CanvasText; }
  h1 { font-size: 20px; margin: 0 0 4px; } p { margin: 0 0 24px; opacity: 0.7; }
  h2 { font-size: 15px; margin: 32px 0 12px; font-family: ui-monospace, monospace; }
  .row { display: flex; gap: 16px; align-items: flex-start; overflow-x: auto; }
  figure { margin: 0; flex: none; }
  figure.wide img, figure.desktop img { width: 480px; } figure.phone img { width: 180px; }
  img { display: block; border: 1px solid color-mix(in srgb, CanvasText 20%, transparent); }
  figcaption { font-size: 12px; margin-top: 6px; opacity: 0.7; }
  ul { color: #c0392b; font-size: 12px; max-width: 480px; padding-left: 16px; } /* error text on Canvas, either scheme */
</style></head>
<body><h1>Shots</h1><p>${escapeHtml(base.origin)} · ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC</p>
${rows.join("\n")}
</body></html>`;
}

mkdirSync(OUT, { recursive: true });
const browser = await launchChromium();
const storageState = values.auth ? await signIn(browser) : undefined;
const shots: Shot[] = [];
const sessions = new Map<ShotRole, unknown>();
if (storageState) sessions.set("admin", storageState);
if (inventory) {
  for (const role of new Set(inventory.map((entry) => entry.role))) {
    if (role !== "visitor") sessions.set(role, await signIn(browser, role));
  }
}

let errors: string[] = [];

/** A page in one theme and size, signed in when `state` is given. */
async function openPage(theme: Theme, size: SizeName, state?: unknown, expectedErrorUrl?: string) {
  const context = await browser.newContext({
    viewport: SIZES[size],
    colorScheme: theme,
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
    ignoreHTTPSErrors: true,
    storageState: state,
  });
  await skipConsentBanner(context, base.origin);
  const page = await context.newPage();
  page.on("pageerror", (e: Error) => errors.push(e.message));
  page.on("console", (m: any) => {
    if (m.type() !== "error") return;
    if (
      expectedErrorUrl &&
      m.location().url === expectedErrorUrl &&
      m.text().startsWith("Failed to load resource:")
    )
      return;
    errors.push(m.text());
  });
  return page;
}

const axeSource: string | undefined = values.a11y
  ? createRequire(import.meta.url)("axe-core").source
  : undefined;

/** axe-core's WCAG 2.1 A and AA violations on the loaded page, one line each. */
async function a11yViolations(page: any): Promise<string[]> {
  await page.addScriptTag({ content: axeSource });
  // A string, not a function: tsx would wrap a function in helpers the page lacks.
  const violations: any[] = await page.evaluate(`
    axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }).then((r) =>
      r.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        count: v.nodes.length,
        target: v.nodes[0]?.target.join(" "),
      })),
    )
  `);
  return violations.map(
    (v) => `a11y ${v.id} (${v.impact}, ${v.count}×): ${v.help}. First at ${v.target}`,
  );
}

/** Load a path; the status it answered with, and where it ended up. */
async function visit(page: any, path: string) {
  errors = [];
  const response = await page
    .goto(new URL(path, base).href, { waitUntil: "networkidle" })
    .catch((e: Error) => {
      errors.push(e.message.split("\n")[0]);
      return null;
    });
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  const landed = new URL(page.url());
  return { status: response?.status() ?? 0, landedOn: landed.pathname + landed.search };
}

for (const theme of themes) {
  for (const size of sizes) {
    const pages = new Map<ShotRole, any>();
    const missing = new Set<ShotRole>(["visitor", "user", "admin"]);
    async function capture(path: string, role: ShotRole, expected?: number) {
      const expectedError = expected && expected >= 400;
      async function getPage(role: ShotRole) {
        if (expectedError)
          return openPage(theme, size, sessions.get(role), new URL(path, base).href);
        if (!pages.has(role)) pages.set(role, await openPage(theme, size, sessions.get(role)));
        return pages.get(role);
      }
      let page = await getPage(role);
      let result = await visit(page, path);
      if (storageState && result.landedOn.startsWith("/login") && !path.startsWith("/login")) {
        page = await getPage("admin");
        result = await visit(page, path);
      }
      if (axeSource && result.status) errors.push(...(await a11yViolations(page)));
      let shell = false;
      if (inventory && result.status === 200 && result.landedOn === path) {
        shell = await page.evaluate((role: string) => {
          const header = document.querySelector("body > header");
          const footer = document.querySelector("body > footer");
          if (
            !header?.checkVisibility() ||
            !header.querySelector("nav") ||
            !footer?.checkVisibility()
          )
            return false;
          const signedIn = !!footer.querySelector('a[href="/profile"]');
          const admin = !!footer.querySelector('a[href="/admin/logs"]');
          return role === "visitor" ? !signedIn : signedIn && admin === (role === "admin");
        }, role);
        if (shell) missing.delete(role);
        if (
          (await page.evaluate(() => document.documentElement.classList.contains("dark"))) !==
          (theme === "dark")
        )
          errors.push("Unexpected theme");
      }
      const file = `${slug(path)}.${theme}.${size}.png`;
      await page.screenshot({ path: join(OUT, file), fullPage: true });
      shots.push({
        path,
        role: inventory ? role : undefined,
        expected,
        shell,
        theme,
        size,
        file,
        ...result,
        errors,
      });
      if (expectedError) await page.context().close();
    }
    if (inventory) {
      const selected = inventory.filter(
        (entry) => !!entry.dark === (theme === "dark") && !!entry.phone === (size === "phone"),
      );
      for (const entry of selected) await capture(entry.path, entry.role, entry.status ?? 200);
      const fallback = { visitor: "/", user: "/profile", admin: "/admin/analytics" };
      for (const role of missing) {
        const path = fallback[role];
        if (!selected.some((entry) => entry.path === path)) await capture(path, role, 200);
        if (missing.has(role)) {
          console.error(`! Missing navbar and footer for ${role} [${theme}, ${size}]`);
          process.exitCode = 1;
        }
      }
    } else {
      for (const path of paths) await capture(path, "visitor");
    }
    for (const page of pages.values()) await page.context().close();
  }
}
await browser.close();

writeFileSync(join(OUT, "index.html"), contactSheet(shots));

const badStatus = (s: Shot) =>
  s.expected ? s.status !== s.expected : s.status >= 400 || s.status === 0;
const problems = shots.filter((s) => s.errors.length || badStatus(s) || s.landedOn !== s.path);
for (const s of problems) {
  const notes = [
    badStatus(s) ? `HTTP ${s.status}` : "",
    s.landedOn !== s.path
      ? `landed on ${s.landedOn}${s.landedOn.startsWith("/login") ? " (pass --auth)" : ""}`
      : "",
    ...s.errors,
  ].filter(Boolean);
  console.log(`! ${s.path} [${s.theme}, ${s.size}] ${notes.join("; ")}`);
}
console.log(
  `Wrote ${shots.length} screenshots and ${values.out}/index.html` +
    (problems.length ? ` (${problems.length} with problems, listed above).` : "."),
);

if (inventory && (problems.length || shots.length < inventory.length)) process.exitCode = 1;
