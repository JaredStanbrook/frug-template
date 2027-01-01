import { expect, it, vi } from "vitest";
import { createTestApp, env } from "./utils/uiApp";
import { createRealDb } from "./utils/realDb";
import { users } from "../worker/core/schema/auth.schema";

vi.mock("../kits/index", () => ({ KITS: [] }));
vi.mock("drizzle-orm/d1", () => ({ drizzle: (db: unknown) => db }));

const local = { ENVIRONMENT: "development", DEV_INSPECTOR: "true" };
const admin = { id: "1", roles: ["admin"], permissions: [] };
for (const path of ["/dev", "/dev/json"]) {
  const request = (settings: object, user = admin) =>
    createTestApp(user).fetch(new Request("http://localhost" + path), { ...env, ...settings });

  it(path + " requires explicit local opt-in and admin", async () => {
    for (const settings of [
      {},
      { ENVIRONMENT: "development" },
      { ...local, ENVIRONMENT: "production" },
    ]) {
      expect((await request(settings)).status).toBe(404);
    }
    expect((await request(local, { ...admin, roles: ["user"] })).status).not.toBe(200);
  });

  it(path + " protects stored values", async () => {
    const { db, close } = createRealDb();
    await db
      .insert(users)
      .values({
        id: "1",
        displayName: "<b>Pat</b>",
        passwordHash: "private-hash",
        totpSecret: "private-key",
        updatedAt: new Date().toISOString(),
      });
    const response = await request({ ...local, DB: db });
    const body = await response.text();
    close();
    expect(response.status).toBe(200);
    expect(body).toContain(path === "/dev" ? "&lt;b&gt;Pat&lt;/b&gt;" : "<b>Pat</b>");
    expect(body).not.toMatch(/private-hash|private-key/);
  });
}
