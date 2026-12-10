import { defineKit } from "@server/lib/kits";
import manifest from "./kit.json";
import { exampleRoutes } from "./routes";
import { pingTool } from "./mcp/ping";
import { exampleItem } from "./schema/example.schema";

export default defineKit({
  manifest,
  routes: exampleRoutes,
  tools: [pingTool],
  tables: [exampleItem],
});
