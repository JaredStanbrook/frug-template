// worker/mcp/oauth.ts
//
// The OAuth 2.1 authorization server for MCP clients, backed by OAUTH_KV.
// It serves discovery (/.well-known/oauth-authorization-server), dynamic
// client registration (/oauth/register) and the token endpoint
// (/oauth/token). The interactive step, /authorize, is ours
// (worker/mcp/authorize.tsx): it signs the user in with two factors and asks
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
