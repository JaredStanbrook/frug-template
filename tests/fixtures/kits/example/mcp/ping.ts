import { z } from "zod";
import { defineTool } from "@server/mcp/tools/define";

export const pingTool = defineTool({
  name: "example_ping",
  title: "Ping the example kit",
  description: "Answers pong. Proves kit tools reach /mcp.",
  scope: "example:read",
  permission: "example.read",
  inputSchema: z.object({}),
  outputSchema: z.object({ pong: z.literal(true) }),
  run: async () => ({ pong: true as const }),
});
