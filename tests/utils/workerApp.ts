import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getPlatformProxy } from "wrangler";
import { drizzle } from "drizzle-orm/d1";
import worker from "../../worker/index";
import type { Bindings } from "../../worker/core/types";
import { users } from "../../worker/core/schema/auth.schema";
import { userRoles } from "../../worker/core/schema/roles.schema";
import { hashPassword } from "../../worker/core/lib/crypto";
import { createMemoryKv } from "./memoryKv";

// Use a private config so no site bindings or credentials enter the test.
export async function createWorkerApp() {
  const dir = mkdtempSync(join(tmpdir(), "frugal-worker-"));
  const configPath = join(dir, "wrangler.json");
  let dispose: (() => Promise<void>) | undefined;
  const close = async () => {
    try {
      await dispose?.();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  try {
    writeFileSync(
      configPath,
      JSON.stringify({
        name: "worker-test",
        compatibility_date: "2026-01-01",
        d1_databases: [{ binding: "DB", database_name: "test", database_id: "local" }],
      }),
    );
    const proxy = await getPlatformProxy<{ DB: D1Database }>({ configPath, persist: false });
    dispose = () => proxy.dispose();
    const db = proxy.env.DB;
    const migrations = join(import.meta.dirname, "../../drizzle");
    for (const file of readdirSync(migrations)
      .filter((f) => f.endsWith(".sql"))
      .sort()) {
      for (const statement of readFileSync(join(migrations, file), "utf8").split(
        "--> statement-breakpoint",
      )) {
        if (statement.trim()) await db.prepare(statement).run();
      }
    }
    const origin = "https://app.test";
    const env = {
      DB: db,
      JWT_SECRET: crypto.randomUUID(),
      ORIGIN: origin,
      APP_NAME: "Test",
      MCP_SERVER_URL: origin + "/mcp",
      AUTH_METHODS: "password",
      PASSWORD_HASH_ITERATIONS: "1000",
      ROLES_AVAILABLE: "user,admin",
      ROLES_DEFAULT: "user",
      ROLES_RESTRICTED: "admin",
      KV: createMemoryKv(),
      OAUTH_KV: createMemoryKv(),
      ASSETS: { fetch: async () => new Response("missing", { status: 404 }) },
    } as unknown as Bindings;
    const call = (path: string, init: RequestInit = {}, vars: Partial<Bindings> = {}) => {
      const headers = new Headers(init.headers);
      headers.set("origin", origin);
      return worker.fetch(
        new Request(origin + path, { ...init, headers }),
        { ...env, ...vars },
        proxy.ctx as ExecutionContext,
      );
    };
    const login = async () => {
      const email = "admin@example.test";
      const password = crypto.randomUUID();
      const client = drizzle(db);
      await client.insert(users).values({
        id: "admin",
        email,
        passwordHash: await hashPassword(password, 1000),
        displayName: "<b>Pat</b>",
        isActive: true,
        updatedAt: new Date().toISOString(),
      });
      await client.insert(userRoles).values({ userId: "admin", role: "admin" });
      const response = await call("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const cookie = response.headers.get("set-cookie")?.match(/auth_token=[^;]+/)?.[0];
      if (!response.ok || !cookie) throw new Error(`Test admin login failed (${response.status})`);
      return cookie;
    };
    return { db, call, login, close };
  } catch (error) {
    await close();
    throw error;
  }
}
