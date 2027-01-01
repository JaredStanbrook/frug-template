import { Hono } from "hono";

import app from "../../worker/core/app";
import type { AppEnv } from "../../worker/core/types";
import { parseAuthConfig } from "../../worker/core/config/auth.config";
import { parseAppConfig } from "../../worker/core/config/app.config";
import { authMiddleware } from "../../worker/core/middleware/auth.middleware";
import { guestLink } from "../../worker/core/services/guest.service";
import { createMemoryKv } from "./memoryKv";

/**
 * The real app on a real database, with the real config and auth middleware,
 * plus one stand-in for a site's own guest form (POST /test/guest). The test
 * file must `vi.mock("../kits/index", () => ({ KITS: [] }))` first.
 */
export const createSiteApp = (opts: { db: () => any; env: () => Record<string, unknown> }) => {
  const origin = () => String(opts.env().ORIGIN);
  const env = () =>
    ({
      APP_NAME: "Test App",
      JWT_SECRET: "test-secret-not-a-real-one",
      KV: createMemoryKv(),
      OAUTH_KV: createMemoryKv(),
      MCP_SERVER_URL: "https://app.test/mcp",
      ASSETS: {},
      AUTH_METHODS: "password",
      ROLES_AVAILABLE: "user,admin",
      ROLES_DEFAULT: "user",
      ROLES_RESTRICTED: "admin",
      PASSWORD_HASH_ITERATIONS: "1000",
      ...opts.env(),
    }) as any;

  const site = () => {
    const wrapper = new Hono<AppEnv>();
    wrapper.use("*", async (c, next) => {
      const authConfig = parseAuthConfig(c.env);
      c.set("db", opts.db());
      c.set("app", parseAppConfig(c.env));
      c.set("authConfig", authConfig);
      c.set("isMethodEnabled", (m: string) => authConfig.methods.has(m as any));
      await next();
    });
    wrapper.use("*", authMiddleware);
    wrapper.post("/test/guest", async (c) => {
      const { name, phone } = await c.req.json<{ name: string; phone: string }>();
      try {
        const { user, signedIn } = await c.var.auth.createGuest({
          displayName: name,
          phoneNumber: phone,
        });
        return c.json({
          id: user.id,
          signedIn,
          link: await guestLink(opts.db(), origin(), user.id, "/"),
        });
      } catch (e) {
        return c.json({ error: (e as Error).message }, 400);
      }
    });
    wrapper.route("/", app);
    return wrapper;
  };

  const executionCtx = { waitUntil() {}, passThroughOnException() {}, props: {} } as any;
  const call = (path: string, init: RequestInit = {}) =>
    site().fetch(new Request(`${origin()}${path}`, init), env(), executionCtx);

  const cookieOf = (res: Response) => res.headers.get("set-cookie")?.match(/auth_token=[^;]+/)?.[0];

  const makeGuest = async (phone = "0412 345 678", name = "Pat") => {
    const res = await call("/test/guest", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, phone }),
    });
    return { res, body: (await res.json()) as any, cookie: cookieOf(res) };
  };

  /** A same-site form POST, as a browser on this site sends it. */
  const form = (data: Record<string, string>, headers: Record<string, string> = {}) => ({
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      "sec-fetch-site": "same-origin",
      ...headers,
    },
    body: new URLSearchParams(data).toString(),
  });

  /** A JSON POST from this site's own pages. */
  const json = (data: unknown, headers: Record<string, string> = {}) => ({
    method: "POST",
    headers: { "content-type": "application/json", origin: origin(), ...headers },
    body: JSON.stringify(data),
  });

  return { call, cookieOf, makeGuest, form, json };
};
