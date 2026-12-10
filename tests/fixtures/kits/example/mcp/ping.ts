import { z } from "zod";
import { defineTool } from "@server/mcp/tools/define";

export const pingTool = defineTool({
  name: "example_ping",
  title: "Ping the example kit",
  description: "Answers pong and the site's time zone. Proves kit tools reach /mcp.",
  scope: "example:read",
  permission: "example.read",
  inputSchema: z.object({}),
  outputSchema: z.object({ pong: z.literal(true), timezone: z.string() }),
  // ctx.app is the site's settings, as pages get them in c.var.app.
  run: async (_args, { app }) => ({ pong: true as const, timezone: app.timezone }),
});
