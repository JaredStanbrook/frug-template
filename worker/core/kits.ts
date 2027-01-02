// Wires the installed starter kits (kits/index.ts) into the app.
//
// A Worker has no filesystem at runtime, so kits are not discovered here: the
// installer writes kits/index.ts with a static import per kit, and this module
// turns that list into what the rest of the app consumes. It runs once, when
// the worker module loads, and throws on a bad kit so a broken install stops
// `npm run dev`, the tests and the deploy instead of failing per request.

import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { getTableConfig, type SQLiteTable } from "drizzle-orm/sqlite-core";

import frugal from "../../frugal.json";
import { KITS } from "../../kits/index";
import { RESERVED_SEGMENTS, checkKitSet, type Kit, type KitNavItem } from "./lib/kits";
import type { AuthConfig } from "./config/auth.config";
import type { McpTool } from "./mcp/tools/define";
import type { AppEnv } from "./types";

/** What only the code can show: tools and tables the manifest does not declare. */
const codeErrors = (kit: Kit): string[] => {
  const { name, mcpTools = [], tables = [], permissions = [] } = kit.manifest;
  const errors: string[] = [];
  if (kit.accountRegistration !== undefined) {
    const registration = URL.parse(kit.accountRegistration, "https://kit.invalid");
    const prefix = kit.manifest.routePrefix;
    if (
      !kit.routes ||
      !kit.accountRegistration.startsWith(prefix) ||
      registration?.origin !== "https://kit.invalid" ||
      (registration.pathname !== prefix && !registration.pathname.startsWith(prefix + "/"))
    )
      errors.push(`${name}: accountRegistration must point to a route inside the kit.`);
  }
  for (const tool of kit.tools ?? []) {
    if (!mcpTools.includes(tool.name)) {
      errors.push(`${name}: MCP tool "${tool.name}" is not listed in kit.json "mcpTools".`);
    }
    if (tool.scope && !tool.scope.startsWith(`${name}:`)) {
      errors.push(
        `${name}: MCP tool "${tool.name}" scope "${tool.scope}" must start with "${name}:".`,
      );
    }
    if (tool.permission && !permissions.includes(tool.permission)) {
      errors.push(
        `${name}: MCP tool "${tool.name}" needs "${tool.permission}", which is not in kit.json "permissions".`,
      );
    }
  }
  for (const table of kit.tables ?? []) {
    const tableName = getTableConfig(table).name;
    if (!tables.includes(tableName)) {
      errors.push(`${name}: table "${tableName}" is not listed in kit.json "tables".`);
    }
  }
  return errors;
};

/** Warn once per isolate about required kit env vars that are not set. */
const envWarning = (kits: Kit[]) => {
  let checked = false;
  return createMiddleware<AppEnv>(async (c, next) => {
    if (!checked) {
      checked = true;
      const env = c.env as unknown as Record<string, unknown>;
      for (const kit of kits) {
        for (const v of kit.manifest.env ?? []) {
          if (v.required && !env[v.key]) {
            const where = v.secret ? "wrangler secret put" : "wrangler.jsonc vars";
            console.warn(
              `[kits] ${kit.manifest.name}: ${v.key} is not set (${v.description}). ` +
                `Add it to .dev.vars locally and to ${where} for production.`,
            );
          }
        }
      }
    }
    await next();
  });
};

/** Everything the app takes from a list of kits. Exported for tests. */
export const loadKits = (kits: Kit[], frugVersion: string) => {
  const errors = [
    ...checkKitSet(
      kits.map((k) => k.manifest),
      frugVersion,
    ),
    ...kits.flatMap(codeErrors),
  ];
  if (errors.length) {
    throw new Error(
      `A starter kit cannot load:\n  - ${errors.join("\n  - ")}\nRun \`npm run kit doctor\`.`,
    );
  }

  // Mounted in app.tsx after the renderer and the access gate. Each kit's
  // pages are tagged with its name, which Layout puts on <main data-kit> so
  // worker/index.css can style the kit's bare HTML.
  const router = new Hono<AppEnv>();
  if (kits.some((k) => k.manifest.env?.some((v) => v.required))) router.use("*", envWarning(kits));
  for (const kit of kits) {
    if (!kit.routes) continue;
    const { name, routePrefix } = kit.manifest;
    const tag = createMiddleware<AppEnv>(async (c, next) => {
      c.set("kit", name);
      await next();
    });
    router.use(routePrefix, tag).use(`${routePrefix}/*`, tag).route(routePrefix, kit.routes);
  }

  const nav: KitNavItem[] = kits.flatMap((k) => k.manifest.nav ?? []);
  const navigationFor = async (
    db: AppEnv["Variables"]["db"],
    user: NonNullable<AppEnv["Variables"]["auth"]["user"]>,
  ): Promise<KitNavItem[]> => {
    const groups = await Promise.all(
      kits.map(async (kit) => {
        if (!kit.navigation) return [];
        try {
          const prefix = kit.manifest.routePrefix;
          const origin = "https://kit.invalid";
          return (await kit.navigation(db, user)).filter(({ href }) => {
            const url = URL.parse(href, origin);
            return (
              href.startsWith(prefix) &&
              url?.origin === origin &&
              (url.pathname === prefix || url.pathname.startsWith(prefix + "/"))
            );
          });
        } catch {
          console.warn(`[kits] Could not load navigation for ${kit.manifest.name}.`);
          return [];
        }
      }),
    );
    return groups.flat();
  };
  const tools: McpTool<any, any>[] = kits.flatMap((k) => k.tools ?? []);
  const publicPaths = kits.flatMap((k) => k.manifest.public ?? []);
  const tables = kits.flatMap((k) =>
    (k.tables ?? []).map((t: SQLiteTable) => ({ name: getTableConfig(t).name, table: t })),
  );
  const permissions = kits.flatMap((k) => k.manifest.permissions ?? []);
  const grants = kits.flatMap((k) => Object.entries(k.manifest.grants ?? {}));

  /**
   * The auth config with kit permissions available and kit grants applied, as
   * if they were in PERMISSIONS_AVAILABLE and ROLES_INHERENT. A role granted
   * "*" (admin) therefore gets every kit permission too.
   */
  const withKitAuth = (config: AuthConfig): AuthConfig => {
    if (!permissions.length) return config;
    const inherent = { ...config.roles.inherent };
    for (const [role, perms] of grants) inherent[role] = [...(inherent[role] ?? []), ...perms];
    return {
      ...config,
      roles: { ...config.roles, inherent },
      permissions: {
        ...config.permissions,
        available: [...new Set([...config.permissions.available, ...permissions])],
      },
    };
  };

  const scheduled: NonNullable<Kit["scheduled"]> = async (event, env) => {
    const results = await Promise.allSettled(kits.map(async (kit) => kit.scheduled?.(event, env)));
    const failures = results.flatMap((result, i) =>
      result.status === "rejected" ? [kits[i].manifest.name] : [],
    );
    if (failures.length) {
      throw new AggregateError(
        results.flatMap((result) => (result.status === "rejected" ? [result.reason] : [])),
        `Scheduled kits failed: ${failures.join(", ")}`,
      );
    }
  };

  const accountKits = kits.filter((kit) => kit.accountRegistration !== undefined);
  const primaryAccountKit = kits.length === 1 ? accountKits[0] : undefined;
  return {
    kits,
    scheduled,
    router,
    nav,
    navigationFor,
    tools,
    publicPaths,
    tables,
    withKitAuth,
    accountKits,
    primaryAccountKit,
  };
};

export const kits = loadKits(KITS, frugal.version);

export function reservedSegment(segment: string) {
  return (
    RESERVED_SEGMENTS.includes(segment) ||
    kits.kits.some((kit) => kit.manifest.routePrefix === "/" + segment)
  );
}
