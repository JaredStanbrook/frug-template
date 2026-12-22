// This registry is emptied when the first kit is installed.
import type { Hono } from "hono";
import type { AppEnv } from "./types";
import type { McpTool } from "./mcp/tools/define";
import { notesRoute } from "../examples/notes-demo/routes";
import { listNotesTool, createNoteTool } from "../examples/notes-demo/tools";

export const notesExample: {
  routes: Hono<AppEnv>;
  tools: McpTool<any, any>[];
  enabled: boolean;
} = { routes: notesRoute, tools: [listNotesTool, createNoteTool], enabled: true };
