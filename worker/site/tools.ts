import type { McpTool } from "@server/mcp/tools/define";
// frugal:example:start
import { createNoteTool, listNotesTool } from "../features/notes/tools";
// frugal:example:end

export const siteTools: McpTool<any, any>[] = [
  // frugal:example:start
  listNotesTool,
  createNoteTool,
  // frugal:example:end
  // Tool names and OAuth scopes are shared across the server.
];
