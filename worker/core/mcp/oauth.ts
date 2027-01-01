// worker/core/mcp/oauth.ts
//
// The OAuth 2.1 authorization server for MCP clients, backed by OAUTH_KV.
// It serves discovery (/.well-known/oauth-authorization-server), dynamic
// client registration (/oauth/register) and the token endpoint
// (/oauth/token). The interactive step, /authorize, is ours
// (worker/core/mcp/authorize.tsx): it signs the user in with two factors and asks
// for consent before calling completeAuthorization().

import { OAuthAuthorizationServer } from "@cloudflare/workers-oauth-provider";
import type { Bindings } from "@server/types";
import { SCOPES } from "./tools";

/** Paths the authorization server answers from its own `fetch()`. */
export const OAUTH_PATHS = [
  "/.well-known/oauth-authorization-server",
  "/oauth/token",
  "/oauth/register",
];

/**
 * Built per request: issuer and resource come from vars, and construction is
 * cheap (all state lives in OAUTH_KV).
 */
export const authorizationServer = (env: Bindings) =>
  new OAuthAuthorizationServer<Bindings>({
    issuer: env.ORIGIN,
    authorizeEndpoint: "/authorize",
    tokenEndpoint: "/oauth/token",
    clientRegistrationEndpoint: "/oauth/register",
    resources: [env.MCP_SERVER_URL],
    defaultResource: env.MCP_SERVER_URL,
    scopesSupported: SCOPES,
    // Clients may identify themselves by an HTTPS URL to their metadata
    // (needs the global_fetch_strictly_public compatibility flag).
    clientIdMetadataDocumentEnabled: true,
    // An hour; refresh tokens keep a connection alive without re-consent.
    accessTokenTTL: 3600,
  });

/** One connected app as the profile page shows it. */
export interface ConnectedApp {
  grantId: string;
  name: string;
  scopes: string[];
  createdAt: string;
}

/** Every MCP grant this user holds, named by the client that holds it. */
export async function listConnectedApps(env: Bindings, userId: string): Promise<ConnectedApp[]> {
  const oauth = authorizationServer(env).getOAuthApi(env);
  const apps: ConnectedApp[] = [];
  let cursor: string | undefined;
  do {
    const page = await oauth.listUserGrants(userId, { cursor });
    for (const grant of page.items) {
      // A client metadata document can fail to fetch; the grant still shows.
      const client = await oauth.lookupClient(grant.clientId).catch(() => null);
      apps.push({
        grantId: grant.id,
        name: client?.clientName || grant.clientId,
        scopes: grant.scope,
        createdAt: new Date(grant.createdAt * 1000).toISOString(),
      });
    }
    cursor = page.cursor;
  } while (cursor);
  return apps;
}

/**
 * Revoke every grant, which kills its access and refresh tokens. Called with
 * "sign out everywhere" and a password reset: both mean "whoever had my
 * account no longer does", and an MCP token is access too.
 */
export async function revokeAllGrants(env: Bindings, userId: string): Promise<number> {
  const apps = await listConnectedApps(env, userId);
  const oauth = authorizationServer(env).getOAuthApi(env);
  await Promise.all(apps.map((a) => oauth.revokeGrant(a.grantId, userId)));
  return apps.length;
}
