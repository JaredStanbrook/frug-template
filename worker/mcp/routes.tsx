// worker/mcp/routes.tsx
//
// Two routers, mounted apart in worker/app.tsx:
//
// - `mcpProtocolRoutes`: machine endpoints, before the renderer and the
//   access gate. /mcp and its RFC 9728 metadata go to the resource server;
//   discovery, registration and token go to the authorization server.
// - `authorizeRoutes`: the person-facing /authorize, after the renderer and
//   the gate. Two factors, then consent, then completeAuthorization().

import { Hono, type Context } from "hono";
import { eq } from "drizzle-orm";
import { AuthorizationError } from "@cloudflare/workers-oauth-provider";

import type { AppEnv } from "@server/types";
import type { SafeUser } from "@server/schema/auth.schema";
import { credentials, authLogs } from "@server/schema/auth.schema";
import { TWO_FACTOR_METHODS } from "@server/services/auth.service";
import { safeNextPath, withNext } from "@server/lib/next-path";
import { htmxToast } from "@server/lib/htmx-helpers";
import { requireUser } from "@server/middleware/guard.middleware";
import {
  AuthorizeErrorPage,
  ConsentPage,
  TwoFactorRequiredPage,
  type ScopeChoice,
} from "@views/pages/Consent";
import { OAUTH_PATHS, authorizationServer } from "./oauth";
import { createProtectedMcpHandler } from "./server";
import { READ_SCOPES, SCOPES, TOOLS, canUse, isWriteScope, type McpProps } from "./tools";

// ==========================================
// PROTOCOL ENDPOINTS
// ==========================================
export const mcpProtocolRoutes = new Hono<AppEnv>();

// Hono types its execution context separately from the Workers runtime's.
const ctx = (c: Context<AppEnv>) => c.executionCtx as unknown as ExecutionContext;

const mcp = (c: Context<AppEnv>) => createProtectedMcpHandler(c.var.db)(c.req.raw, c.env, ctx(c));

mcpProtocolRoutes.all("/mcp", mcp);
mcpProtocolRoutes.get("/.well-known/oauth-protected-resource", mcp);
mcpProtocolRoutes.get("/.well-known/oauth-protected-resource/*", mcp);
for (const path of OAUTH_PATHS) {
  mcpProtocolRoutes.all(path, (c) => authorizationServer(c.env).fetch(c.req.raw, c.env, ctx(c)));
}

// ==========================================
// /authorize
// ==========================================
export const authorizeRoutes = new Hono<AppEnv>();

// The consent page must never be framed (clickjacking an "Allow").
authorizeRoutes.use("/authorize", async (c, next) => {
  await next();
  c.header("X-Frame-Options", "DENY");
  c.header("Content-Security-Policy", "frame-ancestors 'none'");
  c.header("Cache-Control", "no-store");
});

const signedInWithTwoFactors = (c: Context<AppEnv>) =>
  TWO_FACTOR_METHODS.has(c.var.auth.session?.authMethod ?? "");

/** The scopes this user could use, from the requested ones: no tool, no scope. */
const scopesFor = (user: SafeUser, requested: string[]) =>
  requested.filter(
    (scope) => SCOPES.includes(scope) && TOOLS.some((t) => t.scope === scope && canUse(user, t)),
  );

const label = (scope: string): ScopeChoice => ({
  scope,
  write: isWriteScope(scope),
  label: TOOLS.filter((t) => t.scope === scope)
    .map((t) => t.title)
    .join(", "),
});

const refuse = (c: Context<AppEnv>, message: string) => {
  c.status(400);
  return c.render(<AuthorizeErrorPage message={message} />, {
    title: "Connection request",
    noindex: true,
  });
};

authorizeRoutes.get("/authorize", async (c) => {
  const oauth = authorizationServer(c.env).getOAuthApi(c.env);
  let authRequest;
  try {
    authRequest = await oauth.parseAuthRequest(c.req.raw);
  } catch (error) {
    console.warn("[oauth] bad authorization request:", error);
    return refuse(c, "It is incomplete, or the app is not registered here.");
  }

  const here = safeNextPath(c.req.url.slice(new URL(c.req.url).origin.length));
  const user = c.var.auth.user;
  if (!user) return c.redirect(withNext("/login", here));

  if (!signedInWithTwoFactors(c)) {
    const [passkey] = await c.var.db
      .select({ id: credentials.id })
      .from(credentials)
      .where(eq(credentials.userId, user.id))
      .limit(1);
    return c.render(
      <TwoFactorRequiredPage next={here} canStepUp={Boolean(user.totpEnabled || passkey)} />,
      { title: "Sign in with two factors", noindex: true },
    );
  }

  const consent = await oauth.describeConsent(authRequest);
  const requested = authRequest.scope.length ? authRequest.scope : READ_SCOPES;
  const transaction = await oauth.beginConsent(authRequest);
  transaction.headers.forEach((value, key) => c.header(key, value, { append: true }));

  return c.render(
    <ConsentPage
      consent={consent}
      scopes={scopesFor(user, requested).map(label)}
      handle={transaction.handle}
      resourceHost={new URL(c.env.MCP_SERVER_URL).host}
      email={user.email ?? null}
    />,
    { title: "Connect an app", noindex: true },
  );
});

authorizeRoutes.post("/authorize", async (c) => {
  const user = c.var.auth.user;
  if (!user || !signedInWithTwoFactors(c)) {
    return refuse(c, "Sign in with a passkey, or a password and code, then try again.");
  }

  const form = await c.req.parseBody({ all: true });
  const handle = typeof form.handle === "string" ? form.handle : "";
  const oauth = authorizationServer(c.env).getOAuthApi(c.env);

  try {
    if (form.decision !== "approve") {
      const denied = await oauth.denyConsent(c.req.raw, handle);
      return new Response(null, { status: 302, headers: denied.headers });
    }

    // Only scopes this user can use, whatever the form claims.
    const ticked = [form.scope ?? []].flat().filter((s): s is string => typeof s === "string");
    const scope = scopesFor(user, ticked);

    const approved = await oauth.approveConsent(c.req.raw, handle, { scope });
    const props: Omit<McpProps, "clientId" | "scopes"> = {
      userId: user.id,
      email: user.email ?? null,
      roles: user.roles,
      permissions: user.permissions,
      authMethod: c.var.auth.session!.authMethod!,
    };
    const { redirectTo } = await oauth.completeAuthorization({
      request: approved.request,
      userId: user.id,
      metadata: { approvedAt: new Date().toISOString() },
      scope,
      props,
    });

    await c.var.db.insert(authLogs).values({
      userId: user.id,
      event: "mcp_authorize",
      method: props.authMethod,
      metadata: JSON.stringify({ clientId: approved.request.clientId, scope }),
    });

    approved.headers.set("Location", redirectTo);
    return new Response(null, { status: 302, headers: approved.headers });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return refuse(
        c,
        "This request was already answered or has expired. Start again from the app.",
      );
    }
    throw error;
  }
});

// Not signed in with two factors: end this session and sign in again,
// coming back to the same authorization request.
authorizeRoutes.post("/authorize/reauth", async (c) => {
  const form = await c.req.parseBody();
  await c.var.auth.destroySession();
  return c.redirect(withNext("/login", safeNextPath(String(form.next ?? ""))));
});

// ==========================================
// Connected apps (profile page)
// ==========================================
/**
 * Disconnect one MCP client. Answers HTMX with an empty body, so the row
 * swaps away, and a toast. The grant id is looked up under this user only:
 * revokeGrant() is keyed by user, so another user's id matches nothing.
 */
authorizeRoutes.post("/profile/apps/:grantId/revoke", requireUser, async (c) => {
  const user = c.var.auth.user!;
  await authorizationServer(c.env).getOAuthApi(c.env).revokeGrant(c.req.param("grantId"), user.id);
  await c.var.db.insert(authLogs).values({
    userId: user.id,
    event: "mcp_revoke",
    metadata: { grantId: c.req.param("grantId") },
  });
  htmxToast(c, "App disconnected");
  return c.body(null);
});
