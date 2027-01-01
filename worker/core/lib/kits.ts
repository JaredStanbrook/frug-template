// The kit contract: the `kit.json` manifest, its validator and the version
// check. Plain TypeScript with site prefixes and no Node APIs, because two very
// different callers share it: the worker, which refuses to start with a bad kit
// (worker/core/kits.ts), and `npm run kit`, which refuses to install one
// (scripts/kit.ts). See docs/kits.md.

import type { Hono } from "hono";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import { sitePrefixes } from "../../site/prefixes.ts";
import type { SafeUser } from "../schema/auth.schema";
import type { AppEnv } from "../types";
import type { McpTool } from "../mcp/tools/define";

export type KitEnvVar = {
  /** `<NAME>_*`, upper case, e.g. `CRM_WEBHOOK_SECRET`. */
  key: string;
  required: boolean;
  description: string;
  /** A secret goes in `wrangler secret put`, never a `wrangler.jsonc` var. */
  secret?: boolean;
};

export type KitNavItem = {
  label: string;
  /** Under the kit's routePrefix. */
  href: string;
  /** Roles that see it. Unset: every signed-in user. */
  roles?: string[];
  /** Show in the Administration group for site admins. */
  admin?: boolean;
};

export type KitManifest = {
  /** Lower-case letters and digits. Namespaces everything the kit owns. */
  name: string;
  version: string;
  /** Range of template versions (frugal.json) the kit works with. */
  frug: string;
  /** Always `/<name>`. */
  routePrefix: string;
  pages: { route: string; role: string; path?: string }[];
  nonPageGets?: string[];
  description?: string;
  /** npm packages the kit needs, merged into package.json on install. */
  dependencies?: Record<string, string>;
  env?: KitEnvVar[];
  nav?: KitNavItem[];
  /** `<name>.*` permissions, added to PERMISSIONS_AVAILABLE. */
  permissions?: string[];
  /** Kit permissions given to a role, as ROLES_INHERENT would. */
  grants?: Record<string, string[]>;
  /** Paths (and everything under them) the access gate leaves open. */
  public?: string[];
  /** `<name>_*` database tables, for collision checks before install. */
  tables?: string[];
  /** `<name>_*` MCP tool names, for collision checks before install. */
  mcpTools?: string[];
};

/**
 * First path segments the template itself serves. A kit prefix may not take
 * one: it would shadow a core page or be shadowed by it. tests/kits.test.ts
 * checks this list against the app's real routes.
 */
export const RESERVED_SEGMENTS = [
  "",
  "robots.txt",
  "sitemap.xml",
  "dev",
  "mcp",
  ".well-known",
  "oauth",
  "a",
  "m",
  "gone",
  "cookies",
  "admin",
  "authorize",
  "profile",
  "register",
  "login",
  "logout",
  "web",
  "forgot-password",
  "reset-password",
  "verify-email",
  ...sitePrefixes,
  "api",
  "static",
  "fonts",
  "kits",
];

const KEYS = new Set([
  "name",
  "version",
  "frug",
  "routePrefix",
  "pages",
  "nonPageGets",
  "description",
  "dependencies",
  "env",
  "nav",
  "permissions",
  "grants",
  "public",
  "tables",
  "mcpTools",
]);

// ---------------------------------------------------------------------------
// Versions. A small subset of npm's semver ranges, enough for kit manifests:
// `1.2.3`, `=`, `>`, `>=`, `<`, `<=`, `^`, `~`, `*`, space for AND, `||` for
// OR. Pre-release tags are not supported; the template does not use them.
// ---------------------------------------------------------------------------

const VERSION = /^\d+\.\d+\.\d+$/;
const COMPARATOR = /^(\^|~|>=|<=|>|<|=)?(\d+)\.(\d+)\.(\d+)$/;

export const isVersion = (v: string) => VERSION.test(v);

const parse = (v: string) => v.split(".").map(Number) as [number, number, number];

export const compareVersions = (a: string, b: string) => {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
};

/** The comparators of one comparator set, or null if it does not parse. */
const comparators = (set: string) => {
  const parts = set.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1 && parts[0] === "*") return [];
  const out: ((v: string) => boolean)[] = [];
  for (const part of parts) {
    const m = COMPARATOR.exec(part);
    if (!m) return null;
    const [, op = "=", ...nums] = m;
    const base = nums.join(".");
    const [major, minor] = nums.map(Number);
    const cmp = (v: string) => compareVersions(v, base);
    if (op === "=") out.push((v) => cmp(v) === 0);
    if (op === ">") out.push((v) => cmp(v) > 0);
    if (op === ">=") out.push((v) => cmp(v) >= 0);
    if (op === "<") out.push((v) => cmp(v) < 0);
    if (op === "<=") out.push((v) => cmp(v) <= 0);
    if (op === "~")
      out.push((v) => cmp(v) >= 0 && compareVersions(v, `${major}.${minor + 1}.0`) < 0);
    if (op === "^") {
      // ^1.2.3 := <2.0.0, ^0.2.3 := <0.3.0, as npm reads it.
      const upper = major > 0 ? `${major + 1}.0.0` : `0.${minor + 1}.0`;
      out.push((v) => cmp(v) >= 0 && compareVersions(v, upper) < 0);
    }
  }
  return out;
};

export const isRange = (range: string) =>
  range.split("||").every((set) => comparators(set) !== null);

/** Whether `version` falls in `range`. A range that does not parse matches nothing. */
export const satisfies = (version: string, range: string) =>
  isVersion(version) &&
  range.split("||").some((set) => {
    const list = comparators(set);
    return list !== null && list.every((test) => test(version));
  });

// ---------------------------------------------------------------------------
// Manifest validation
// ---------------------------------------------------------------------------

const NAME = /^[a-z][a-z0-9]{1,30}$/;
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((s) => typeof s === "string");
const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/**
 * Every problem with a manifest, as sentences a student can act on. Empty
 * means valid. Checks only the manifest itself; clashes with other kits and
 * with the template version are `checkKitSet`'s job.
 */
export const manifestErrors = (raw: unknown): string[] => {
  if (!isObject(raw)) return ["kit.json must be a JSON object."];
  const errors: string[] = [];
  const err = (msg: string) => errors.push(msg);

  for (const key of Object.keys(raw)) {
    if (!KEYS.has(key)) err(`"${key}" is not a kit.json field. Check the spelling.`);
  }

  const name = raw.name;
  if (typeof name !== "string" || !NAME.test(name)) {
    err(
      `"name" must be 2–31 lower-case letters or digits, starting with a letter (got ${JSON.stringify(name)}).`,
    );
    return errors; // Every other rule is relative to the name.
  }
  const prefix = `/${name}`;
  const ns = `${name}_`;
  const ENV = name.toUpperCase() + "_";

  if (typeof raw.version !== "string" || !isVersion(raw.version)) {
    err(`"version" must look like 1.0.0 (got ${JSON.stringify(raw.version)}).`);
  }
  if (typeof raw.frug !== "string" || !isRange(raw.frug)) {
    err(
      `"frug" must be a version range such as ">=3.4.0 <4.0.0" (got ${JSON.stringify(raw.frug)}).`,
    );
  }
  if (raw.routePrefix !== prefix) {
    err(
      `"routePrefix" must be "${prefix}", the kit's name (got ${JSON.stringify(raw.routePrefix)}).`,
    );
  }
  if (RESERVED_SEGMENTS.includes(name)) {
    err(`The name "${name}" is taken by a page the template serves at /${name}. Pick another.`);
  }
  if (raw.description !== undefined && typeof raw.description !== "string") {
    err(`"description" must be text.`);
  }

  if (raw.dependencies !== undefined) {
    if (
      !isObject(raw.dependencies) ||
      !Object.values(raw.dependencies).every((v) => typeof v === "string")
    ) {
      err(`"dependencies" must map package names to version ranges, as in package.json.`);
    }
  }

  if (raw.env !== undefined) {
    if (!Array.isArray(raw.env)) err(`"env" must be a list.`);
    else
      raw.env.forEach((e, i) => {
        if (!isObject(e) || typeof e.key !== "string") return err(`env[${i}] needs a "key".`);
        if (!e.key.startsWith(ENV) || !/^[A-Z][A-Z0-9_]*$/.test(e.key)) {
          err(`env "${e.key}" must be upper case and start with ${ENV}.`);
        }
        if (typeof e.required !== "boolean") err(`env "${e.key}" needs "required": true or false.`);
        if (typeof e.description !== "string" || !e.description) {
          err(`env "${e.key}" needs a "description" saying what to put in it.`);
        }
        if (e.secret !== undefined && typeof e.secret !== "boolean") {
          err(`env "${e.key}": "secret" must be true or false.`);
        }
      });
  }

  if (raw.nav !== undefined) {
    if (!Array.isArray(raw.nav)) err(`"nav" must be a list.`);
    else
      raw.nav.forEach((n, i) => {
        if (!isObject(n) || typeof n.label !== "string" || typeof n.href !== "string") {
          return err(`nav[${i}] needs a "label" and an "href".`);
        }
        if (!under(n.href, prefix)) err(`nav "${n.label}" links to ${n.href}, outside ${prefix}.`);
        if (n.roles !== undefined && !isStringArray(n.roles))
          err(`nav "${n.label}": "roles" must be a list of role names.`);
        if (n.admin !== undefined && typeof n.admin !== "boolean")
          err(`nav "${n.label}": "admin" must be true or false.`);
      });
  }

  const permissions = raw.permissions;
  if (permissions !== undefined) {
    if (!isStringArray(permissions)) err(`"permissions" must be a list.`);
    else
      for (const p of permissions) {
        if (!p.startsWith(`${name}.`)) err(`permission "${p}" must start with "${name}.".`);
      }
  }

  if (raw.grants !== undefined) {
    if (!isObject(raw.grants)) err(`"grants" must map role names to lists of permissions.`);
    else
      for (const [role, perms] of Object.entries(raw.grants)) {
        if (!isStringArray(perms)) {
          err(`grants "${role}" must be a list of permissions.`);
          continue;
        }
        for (const p of perms) {
          if (!isStringArray(permissions) || !permissions.includes(p)) {
            err(`grants "${role}" gives "${p}", which is not in "permissions".`);
          }
        }
      }
  }

  const prefixed = (field: string, list: unknown, check: (s: string) => boolean, rule: string) => {
    if (list === undefined) return;
    if (!isStringArray(list)) return err(`"${field}" must be a list.`);
    for (const item of list) if (!check(item)) err(`${field}: "${item}" must ${rule}.`);
  };
  const local = (path: string) => {
    const url = URL.parse(path, "https://kit.invalid");
    return under(path, prefix) && url?.pathname === path && !path.includes("%");
  };
  if (!Array.isArray(raw.pages)) err('"pages" must list the kit pages (empty for no pages).');
  else
    for (const page of raw.pages) {
      if (
        !isObject(page) ||
        typeof page.route !== "string" ||
        !local(page.route) ||
        typeof page.role !== "string" ||
        !["visitor", "user", "admin"].includes(page.role)
      ) {
        err(`Each page needs a route under ${prefix} and a visitor, user or admin role.`);
        continue;
      }
      const path = page.path ?? page.route;
      if (typeof path !== "string" || !local(path) || /[:*]/.test(path)) {
        err(`Provide a concrete local screenshot path for ${page.route}.`);
      }
    }
  prefixed("nonPageGets", raw.nonPageGets, (p) => under(p, prefix), `be under ${prefix}`);
  prefixed("public", raw.public, (p) => under(p, prefix), `be ${prefix} or a path under it`);
  prefixed("tables", raw.tables, (t) => t.startsWith(ns), `start with "${ns}"`);
  prefixed("mcpTools", raw.mcpTools, (t) => t.startsWith(ns), `start with "${ns}"`);

  return errors;
};

/**
 * Problems with a set of kits installed together, on template `frugVersion`:
 * bad manifests, version ranges the template is outside, and anything two
 * kits both claim. Used at worker start and by the installer, which passes the
 * installed kits plus the one being added.
 */
export const checkKitSet = (manifests: KitManifest[], frugVersion: string): string[] => {
  const errors: string[] = [];
  // Keyed by position, not name: two copies of one kit must clash too.
  const claimed = new Map<string, { index: number; label: string }>();
  const claim = (what: string, index: number, label: string) => {
    const prev = claimed.get(what);
    if (prev && prev.index !== index) {
      errors.push(`${what} is claimed by both "${prev.label}" and "${label}".`);
    } else claimed.set(what, { index, label });
  };

  manifests.forEach((m, index) => {
    const label = isObject(m) && typeof m.name === "string" ? m.name : "(unnamed kit)";
    const own = manifestErrors(m);
    if (own.length) {
      errors.push(...own.map((e) => `${label}: ${e}`));
      return;
    }
    if (!satisfies(frugVersion, m.frug)) {
      errors.push(
        `${label} ${m.version} needs template version ${m.frug}; this site is on ${frugVersion}.`,
      );
    }
    claim(`Kit name "${m.name}"`, index, label);
    claim(`Route prefix ${m.routePrefix}`, index, label);
    for (const t of m.tables ?? []) claim(`Table ${t}`, index, label);
    for (const t of m.mcpTools ?? []) claim(`MCP tool ${t}`, index, label);
    for (const e of m.env ?? []) claim(`Env var ${e.key}`, index, label);
  });
  return errors;
};

// ---------------------------------------------------------------------------
// The kit module: what `kits/<name>/index.ts` default-exports. Here rather than
// in worker/core/kits.ts because that file imports every kit: a kit importing back
// from it would be a cycle.
// ---------------------------------------------------------------------------

export type Kit = {
  manifest: KitManifest;
  /** Registration URL for a kit with its own public account flow. */
  accountRegistration?: string;
  /** Keep the template's sign-in and registration pages for this kit. */
  usesHostAuth?: boolean;
  /** Render account-specific fields on /profile. Return null when the kit does not apply. */
  profileSection?: (
    db: AppEnv["Variables"]["db"],
    user: SafeUser,
  ) => Promise<{ title: string; content: import("hono/jsx").Child } | null>;
  /** Additional menu links for the authenticated user, within the kit prefix. */
  navigation?: (db: AppEnv["Variables"]["db"], user: SafeUser) => Promise<KitNavItem[]>;
  /** Clean up kit data before the authenticated account is deleted. */
  beforeAccountDeletion?: (db: AppEnv["Variables"]["db"], userId: string) => Promise<string | void>;
  /** Runs on every Cron Trigger configured by the site. Await all work. */
  scheduled?: (
    event: Pick<ScheduledController, "cron" | "scheduledTime">,
    env: AppEnv["Bindings"],
  ) => Promise<void>;
  /** Mounted at manifest.routePrefix. */
  routes?: Hono<AppEnv>;
  /** Registered on /mcp alongside the template's own tools. */
  tools?: McpTool<any, any>[];
  /** Drizzle tables, listed in the /dev database inspector. */
  tables?: SQLiteTable[];
};

/** Identity, for the types: `export default defineKit({ manifest, routes, tools })`. */
export function defineKit(kit: Kit): Kit {
  return kit;
}
