// worker/core/mcp/tools/index.ts
//
// Every MCP tool, as data. `createServer()` (worker/core/mcp/server.ts) registers
// only the tools the signed-in user's live permissions allow, so an agent never
// sees a tool it cannot run. A tool with a `scope` also needs that OAuth scope
// on the token; without it the call is answered `403 insufficient_scope`,
// which asks the client to step up (a `:write` scope the user has not yet
// approved). The scope catalogue the OAuth server offers is derived from here.

import { HTTPException } from "hono/http-exception";
import { requireScopes } from "@modelcontextprotocol/server";
import type { CallToolResult, McpServer } from "@modelcontextprotocol/server";

import { authLogs } from "@server/schema/auth.schema";
import type { McpProps, McpTool, ToolContext } from "./define";
import { whoami } from "./whoami";
import { siteTools } from "../../../site/tools";
import { kits } from "../../kits";

export type { McpProps, McpTool, ToolContext } from "./define";

export const TOOLS: McpTool<any, any>[] = [
  whoami,
  ...siteTools,
  // Installed starter kits' tools, named and scoped `<kit>_` / `<kit>:`.
  ...kits.tools,
];

export const isWriteScope = (scope: string) => scope.endsWith(":write");

/** Every scope a tool asks for: the authorization server's catalogue. */
export const SCOPES = [...new Set(TOOLS.flatMap((t) => (t.scope ? [t.scope] : [])))];

/** Asked for first; write scopes are a step-up. */
export const READ_SCOPES = SCOPES.filter((s) => !isWriteScope(s));

/** Role gates match requireRole. Only the resource permission allows an admin bypass. */
export const canUse = (props: Pick<McpProps, "roles" | "permissions">, tool: McpTool<any, any>) => {
  if (tool.requiredRole !== undefined && !props.roles.includes(tool.requiredRole)) return false;
  return (
    !tool.permission ||
    props.roles.includes("admin") ||
    props.permissions.includes(tool.permission) ||
    props.permissions.includes(`${tool.permission}.any`)
  );
};

/** Register one tool, with its scope challenge, errors and audit log. */
export const registerTool = (server: McpServer, tool: McpTool<any, any>, ctx: ToolContext) => {
  server.registerTool(
    tool.name,
    {
      title: tool.title,
      description: tool.description,
      inputSchema: tool.inputSchema,
      outputSchema: tool.outputSchema,
      annotations: { readOnlyHint: !tool.scope || !isWriteScope(tool.scope) },
      ...(tool.scope && { scopeChallenge: requireScopes(tool.scope) }),
    },
    async (args: unknown): Promise<CallToolResult> => {
      try {
        const result = (await tool.run(args, ctx)) as Record<string, unknown>;
        if (tool.scope && isWriteScope(tool.scope)) {
          await ctx.db.insert(authLogs).values({
            userId: ctx.props.userId,
            event: "mcp_mutation",
            method: "mcp",
            // Which tool, for which client, on which row. Never the arguments:
            // they are user content.
            metadata: JSON.stringify({
              tool: tool.name,
              clientId: ctx.props.clientId,
              id: result.id ?? null,
            }),
          });
        }
        return {
          content: [{ type: "text", text: JSON.stringify(result) }],
          structuredContent: result,
        };
      } catch (error) {
        // AccessControl's refusals are safe to show; anything else is logged,
        // not echoed, so a database error never reaches the agent.
        const message =
          error instanceof HTTPException ? error.message : "The tool failed. Try again later.";
        if (!(error instanceof HTTPException)) console.error(`[mcp] ${tool.name}:`, error);
        return { content: [{ type: "text", text: message }], isError: true };
      }
    },
  );
};
