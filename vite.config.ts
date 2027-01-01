import path from "path";
/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import devServer from "@hono/vite-dev-server";
import adapter from "@hono/vite-dev-server/cloudflare";
import build from "@hono/vite-build/node";

export default defineConfig(({ mode, command }) => {
  // 1. UPDATE ALIASES: Ensure Vite knows about @components
  const aliases: Record<string, string> = {
    "@server": path.resolve(import.meta.dirname, "./worker/core"),
    "@components": path.resolve(import.meta.dirname, "./worker/core/components"),
    "@views": path.resolve(import.meta.dirname, "./worker/core/views"),
  };
  // The dev server and Vitest run the worker in Node, where the runtime's
  // `cloudflare:workers` module does not exist; the OAuth library imports it.
  // Deploys are bundled by Wrangler, which provides the real one.
  if (command === "serve") {
    aliases["cloudflare:workers"] = path.resolve(
      import.meta.dirname,
      "./worker/core/mcp/cloudflare-workers.node.ts",
    );
  }

  // ------------------------------
  // CLIENT BUILD
  // ------------------------------
  if (mode === "client") {
    return {
      resolve: { alias: aliases },
      plugins: [tailwindcss()],
      oxc: {
        jsx: { runtime: "automatic", importSource: "hono/jsx/dom" },
      },
      build: {
        outDir: "dist/client",
        rolldownOptions: {
          // 2. CRITICAL FIX: Point to the new location of main.ts
          input: "./worker/core/components/main.ts",
          output: {
            entryFileNames: "static/client.js",
            // Lazily loaded components (see components/main.ts). Hashed, and
            // under /static so public/_headers can cache them for a year.
            chunkFileNames: "static/chunks/[name]-[hash].js",
            assetFileNames: "static/[name].[ext]",
          },
        },
      },
    };
  }

  // ------------------------------
  // SERVER BUILD
  // ------------------------------
  return {
    resolve: { alias: aliases },
    oxc: {
      jsx: { runtime: "automatic", importSource: "hono/jsx" },
    },
    build: {
      outDir: "dist/server",
      emptyOutDir: true,
      // Runtime modules the Workers runtime provides.
      rolldownOptions: { external: [/^cloudflare:/] },
    },
    // Bundled rather than left to Node, so the `cloudflare:workers` alias
    // above reaches its import: in the dev server (ssr) and in Vitest (test).
    ssr: { noExternal: ["@cloudflare/workers-oauth-provider"] },
    test: { server: { deps: { inline: ["@cloudflare/workers-oauth-provider"] } } },
    // :3000, which ORIGIN, RP_ID, .dev.vars.example and `npm run shots`
    // assume. Vite's own default (5173) left passkeys and emailed links
    // pointing at a port nothing served.
    server: { port: 3000, strictPort: true },
    plugins: [
      build({
        entry: "worker/index.ts",
      }),
      devServer({
        adapter,
        entry: "worker/index.ts",
        // 3. EXCLUDE: Ensure Hono ignores your client-side source files
        exclude: [
          /^\/@.+$/,
          // Stage 1 design sandbox (the `design` skill): Vite serves _sandbox/*.html
          // and its Tailwind CSS itself, at /_sandbox/, under `npm run dev`
          // only. Neither build has it as an input, so it never ships.
          /^\/_sandbox(\/.*)?$/,
          /^\/node_modules\/.*/,
          /^\/static\/.*/,
          /^\/favicon\.ico$/,
          /.*\.ts($|\?)/,
          /.*\.tsx($|\?)/,
          /.*\.css($|\?)/,
          /.*\.png($|\?)/,
          /.*\.jpg($|\?)/,
          /.*\.svg($|\?)/,
        ],
      }),
      tailwindcss(),
    ],
  };
});
