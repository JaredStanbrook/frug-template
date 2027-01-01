// worker/core/mcp/server.ts
//
// The MCP endpoint: a stateless MCP server (one McpServer per request, no
// Durable Object, no SSE session) behind an OAuth resource server.
//
//   request → OAuthResourceServer   401 + RFC 9728 metadata without a token;
//                                   validates the token in-process against
//                                   our authorization server (no network hop)
//           → liveProps()            re-reads the user, roles and permissions
//                                   from D1, so a revocation applies at once
//           → createMcpHandler       agents/mcp/server, stateless
//           → createServer()         registers only the tools the user may use

import { eq } from "drizzle-orm";
import { OAuthResourceServer } from "@cloudflare/workers-oauth-provider";
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler, getMcpAuthContext } from "agents/mcp/server";

import { users } from "@server/schema/auth.schema";
import { parseAppConfig, type AppConfig } from "@server/config/app.config";
import { parseAuthConfig } from "@server/config/auth.config";
import { RoleService } from "@server/services/roles.service";
import type { Bindings, Variables } from "@server/types";
import { authorizationServer } from "./oauth";
import { kits } from "../kits";
import { READ_SCOPES, TOOLS, canUse, registerTool, type McpProps } from "./tools";

type Db = Variables["db"];

/** One server per request, holding only the tools this caller may use. */
export const createServer = (db: Db, app: AppConfig) => {
  const server = new McpServer({ name: "frug", version: "1.0.0" });
  const props = getMcpAuthContext()?.props as McpProps | undefined;
  // Unreachable behind the resource server; an empty server, not an error.
  if (!props) return server;
  for (const tool of TOOLS) if (canUse(props, tool)) registerTool(server, tool, { db, props, app });
  return server;
};

/**
 * The caller as D1 has them now. The token carries a snapshot from consent;
 * roles and permissions are re-read here, as they are for every page, and a
 * deactivated or deleted account loses access at once.
 */
const liveProps = async (
  db: Db,
  env: Bindings,
  granted: { userId: string; clientId: string; scope: string[]; props: McpProps },
): Promise<McpProps | null> => {
  const [user] = await db
    .select({ id: users.id, email: users.email, isActive: users.isActive })
    .from(users)
    .where(eq(users.id, granted.userId))
    .limit(1);
  if (!user?.isActive) return null;
  const { roles, permissions } = await new RoleService(
    db,
    kits.withKitAuth(parseAuthConfig(env)),
  ).getRolesAndPermissions(user.id);
  return {
    userId: user.id,
    email: user.email,
    roles,
    permissions: [...permissions],
    authMethod: granted.props.authMethod,
    clientId: granted.clientId,
    scopes: granted.scope,
  };
};

/**
 * The protected MCP handler, also serving the protected resource metadata
 * (/.well-known/oauth-protected-resource/mcp). Built per request because the
 * resource URL is a var and the tools need this request's database.
 */
export const createProtectedMcpHandler =
  (db: Db) => (request: Request, env: Bindings, ctx: ExecutionContext) =>
    new OAuthResourceServer<Bindings, McpProps>({
      resourceMetadata: {
        resource: env.MCP_SERVER_URL,
        authorization_servers: [env.ORIGIN],
        bearer_methods_supported: ["header"],
        resource_name: env.APP_NAME,
      },
      requiredScopes: READ_SCOPES,
      validateToken: (env) => async (resource, token) => {
        const valid = await authorizationServer(env).validateToken<McpProps>(resource, token, env);
        const props = valid && (await liveProps(db, env, valid));
        return valid && props ? { ...valid, props } : null;
      },
      handler: {
        fetch: (req, env, ctx) =>
          createMcpHandler(() => createServer(db, parseAppConfig(env)), {
            route: new URL(env.MCP_SERVER_URL).pathname,
            // Auth is the bearer token alone, never a cookie, so a browser
            // client on another origin gains nothing it could not already do.
            allowedOriginHostnames: "*",
          })(req, env, ctx),
      },
    }).fetch(request, env, ctx);
