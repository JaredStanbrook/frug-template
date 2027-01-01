import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types";
import { parseAppConfig } from "../config/app.config";
import { parseAuthConfig, type AuthMethod } from "../config/auth.config";
import { kits } from "../kits";

export const configMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const authConfig = kits.withKitAuth(parseAuthConfig(c.env));
  c.set("app", parseAppConfig(c.env));
  c.set("authConfig", authConfig);
  c.set("isMethodEnabled", (method: string) => authConfig.methods.has(method as AuthMethod));
  await next();
});
