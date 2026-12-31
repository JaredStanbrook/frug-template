import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../types";

/** Cookie-authenticated browser writes must originate on this exact origin. */
export const requireSameOriginWrite: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(c.req.method)) return next();

  const site = c.req.header("Sec-Fetch-Site");
  const origin = c.req.header("Origin");
  // A no-referrer form can send Origin: null; Fetch Metadata still identifies it.
  const sameOrigin = origin === new URL(c.req.url).origin;
  const sameOriginMetadata = site === "same-origin" && (!origin || origin === "null");
  if ((!site || site === "same-origin") && (sameOrigin || sameOriginMetadata)) return next();
  return c.text("Forbidden", 403);
};
