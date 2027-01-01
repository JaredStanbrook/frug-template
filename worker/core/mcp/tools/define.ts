// worker/core/mcp/tools/define.ts — the shape of an MCP tool. Its own module so
// tool files and the registry (index.ts) can both import it without a cycle.
import type { StandardSchemaWithJSON } from "@modelcontextprotocol/server";
import type { Variables } from "@server/types";
import type { AppConfig } from "@server/config/app.config";

/** What every MCP request knows about its caller, re-read from D1 per request. */
export type McpProps = {
  userId: string;
  email: string | null;
  roles: string[];
  permissions: string[];
  /** How the approving session signed in (always two-factor). */
  authMethod: string;
  /** The OAuth client the token was issued to. */
  clientId: string;
  /** Scopes the token carries. */
  scopes: string[];
};

export type ToolContext = {
  db: Variables["db"];
  props: McpProps;
  /** The site's settings (time zone, locale, currency, origin), as pages get them in `c.var.app`. */
  app: AppConfig;
};

type Infer<S> = S extends StandardSchemaWithJSON ? StandardSchemaWithJSON.InferOutput<S> : never;

export type McpTool<
  I extends StandardSchemaWithJSON = StandardSchemaWithJSON,
  O extends StandardSchemaWithJSON = StandardSchemaWithJSON,
> = {
  name: string;
  title: string;
  description: string;
  /** OAuth scope the token must carry. A `:write` scope marks a mutation. */
  scope?: string;
  /** RBAC permission, e.g. "notes.read". Admin bypasses; `<perm>.any` also counts. Unset: anyone. */
  permission?: string;
  /** Exact role required in addition to permission, even for admins. */
  requiredRole?: string;
  inputSchema: I;
  outputSchema: O;
  run: (args: Infer<I>, ctx: ToolContext) => Promise<Infer<O>>;
};

/** Keeps a tool's argument and result types tied to its schemas. */
export const defineTool = <I extends StandardSchemaWithJSON, O extends StandardSchemaWithJSON>(
  tool: McpTool<I, O>,
) => tool;
