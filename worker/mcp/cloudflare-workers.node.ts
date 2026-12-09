/**
 * `cloudflare:workers` for Node: the dev server and Vitest only (aliased in
 * vite.config.ts). @cloudflare/workers-oauth-provider imports
 * `WorkerEntrypoint` from it to recognise class-based handlers; ours are plain
 * objects, so an empty class is all it needs. Wrangler bundles the real module
 * for deploys.
 */
export class WorkerEntrypoint<Env = unknown> {
  constructor(
    protected ctx: ExecutionContext,
    protected env: Env,
  ) {}
}
