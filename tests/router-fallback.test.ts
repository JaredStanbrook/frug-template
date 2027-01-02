import { expect, it, vi } from "vitest";
import { createWorkerApp } from "./utils/workerApp";

vi.mock("../worker/site/router", async () => {
  const { Hono } = await import("hono");
  return { routing: { fallbackRoutes: new Hono().get("/:slug", (c) => c.text("slug")) } };
});

it("resolves a slug only after the real Worker profile route", async () => {
  const { call, login, close } = await createWorkerApp();
  try {
    expect(await (await call("/house")).text()).toBe("slug");
    expect((await call("/profile")).headers.get("location")).toBe("/login");
    const profile = await call("/profile", { headers: { cookie: await login() } });
    expect(await profile.text()).toContain("Profile");
  } finally {
    await close();
  }
}, 20000);
