import { defineConfig } from "drizzle-kit";

export default defineConfig({
  out: "./drizzle",
  // Installed starter kits ship their tables as Drizzle schema too, so
  // `npm run gen` writes this site's migration for them. See docs/kits.md.
  schema: ["./worker/schema/*.ts", "./kits/*/schema/*.ts"],
  dialect: "sqlite",
  verbose: true,
  strict: true,
});
