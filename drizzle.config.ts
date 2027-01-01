import { defineConfig } from "drizzle-kit";

export default defineConfig({
  out: "./drizzle",
  // Installed starter kits ship their tables as Drizzle schema too, so
  // `npm run gen` writes this site's migration for them. A removed kit's
  // schema waits in kits/_retired/ so its tables (and data) are kept.
  // See docs/kits.md.
  schema: [
    "./worker/core/schema/*.ts",
    "./worker/site/schema.ts",
    "./kits/*/schema/*.ts",
    "./kits/_retired/*/schema/*.ts",
  ],
  dialect: "sqlite",
  verbose: true,
  strict: true,
});
