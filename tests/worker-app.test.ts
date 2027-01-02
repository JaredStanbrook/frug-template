import { expect, it } from "vitest";
import { createWorkerApp } from "./utils/workerApp";

it("checks inspector policy and revoked admin access through the Worker", async () => {
  const { call, login, close } = await createWorkerApp();
  try {
    const cookie = await login();
    const local = { ENVIRONMENT: "development", DEV_INSPECTOR: "true" };
    const headers = { cookie };
    for (const path of ["/dev", "/dev/json"]) {
      expect((await call(path, { headers }, { ENVIRONMENT: "development" })).status).toBe(404);
      expect((await call(path, { headers }, { ...local, ENVIRONMENT: "production" })).status).toBe(
        404,
      );
      const res = await call(path, { headers }, local);
      expect(res.status).toBe(200);
      const body = await res.text();
      expect(body).toContain(path === "/dev" ? "&lt;b&gt;Pat&lt;/b&gt;" : "<b>Pat</b>");
      expect(body).toContain("••••••••");
    }
    expect((await call("/api/auth/logout", { method: "POST", headers })).status).toBe(200);
    expect((await call("/dev/json", { headers }, local)).status).not.toBe(200);
  } finally {
    await close();
  }
}, 20000);

it("rolls back a D1 batch when a later statement fails", async () => {
  const { db, close } = await createWorkerApp();
  try {
    await db.prepare("CREATE TABLE probe (id INTEGER PRIMARY KEY)").run();
    await db
      .prepare(
        "CREATE TRIGGER fail BEFORE INSERT ON probe WHEN NEW.id=2 BEGIN SELECT RAISE(ABORT,'forced'); END",
      )
      .run();
    await expect(
      db.batch([1, 2].map((id) => db.prepare("INSERT INTO probe VALUES (?)").bind(id))),
    ).rejects.toThrow(/forced/);
    expect(await db.prepare("SELECT count(*) AS n FROM probe").first("n")).toBe(0);
  } finally {
    await close();
  }
}, 20000);
