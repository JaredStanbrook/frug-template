import { expect, it } from "vitest";
import { createWorkerApp } from "./utils/workerApp";
import { report, userJourney } from "../worker/core/services/analytics.service";

it("does not list or revoke an invitation issued by a different owner", async () => {
  const { db, call, login, close } = await createWorkerApp();
  try {
    const headers = { cookie: await login() };
    const vars = { ACCESS_GATE: "session" };
    await db.exec(`INSERT INTO users(id,updated_at) VALUES ('other','now');
INSERT INTO access_link(token,label,duration_hours,created_by,updated_at) VALUES ('other-token','PrivateLabel',24,'other','now');`);
    const page = await call("/admin/access", { headers }, vars);
    expect(page.status).toBe(200);
    expect.soft(await page.text()).not.toContain("PrivateLabel");
    expect
      .soft((await call("/admin/access/1/revoke", { method: "POST", headers }, vars)).status)
      .toBe(404);
    expect(
      (await db.prepare("SELECT revoked_at FROM access_link WHERE token='other-token'").first())
        ?.revoked_at,
    ).toBeNull();
  } finally {
    await close();
  }
}, 20000);
it("requires an admin for direct traffic report and journey reads", async () => {
  const c = { var: { auth: { user: { id: "one", roles: ["user"] } } } } as never;
  await expect.soft(report(c, 30)).rejects.toMatchObject({ status: 403 });
  await expect.soft(userJourney(c, "other")).rejects.toMatchObject({ status: 403 });
});
