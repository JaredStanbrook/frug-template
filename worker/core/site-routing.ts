import type { Context, Hono } from "hono";
import type { AppEnv, Bindings } from "./types";

export type SiteRouting = {
  gateSettings?: (env: Bindings) => { ACCESS_GATE: string; OWNER_NAME?: string };
  strictBrowserWrites?: boolean;
  // When present, stock admin analytics moves to /admin/traffic.
  invitationAnalytics?: (c: Context<AppEnv>, ownerId: string) => Promise<Response>;
  fallbackRoutes?: Hono<AppEnv>;
};
