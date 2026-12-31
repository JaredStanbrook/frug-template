import { expect, it, vi } from "vitest";
import { createMockData } from "./utils/fakeDb";
import { createTestApp, env } from "./utils/uiApp";

vi.mock("../kits/index", () => ({ KITS: [] }));

const visitor = createTestApp(createMockData().users[0]);
const config = { ...env, ACCESS_GATE: "link" };

it.each([
  ["POST", "/web/auth/logout"],
  ["POST", "/forgot-password"],
  ["POST", "/reset-password/code"],
  ["POST", "/reset-password"],
  ["POST", "/verify-email"],
  ["POST", "/verify-email/resend"],
  ["POST", "/authorize"],
  ["POST", "/authorize/reauth"],
  ["POST", "/profile/apps/other/revoke"],
  ["POST", "/admin/access"],
  ["POST", "/admin/access/1/revoke"],
  ["PATCH", "/api/auth/me"],
  ["DELETE", "/api/auth/sessions/other"],
  ["POST", "/api/analytics"],
  ["POST", "/cookies"],
  ["POST", "/a/example"],
  ["POST", "/m/account"],
  ["POST", "/m/example"],
  ["POST", "/m/example/code"],
])("rejects a foreign-origin %s to %s before running the handler", async (method, path) => {
  const res = await visitor.request(
    `http://localhost${path}`,
    {
      method,
      headers: { origin: "https://other.example.test", "content-type": "application/json" },
    },
    config,
  );
  expect(res.status).toBe(403);
  expect(await res.text()).toBe("Forbidden");
});

it.each([
  [{ "Sec-Fetch-Site": "same-site" }, 403],
  [{ origin: "null" }, 403],
  [{}, 403],
  [{ origin: "null", "Sec-Fetch-Site": "same-origin" }, 303],
  [{ origin: "http://localhost" }, 303],
] as const)(
  "checks Origin and Fetch Metadata on native form submissions (%j)",
  async (headers, status) => {
    const res = await visitor.request(
      "http://localhost/login",
      { method: "POST", headers: new Headers(headers), body: new URLSearchParams() },
      env,
    );
    expect(res.status).toBe(status);
  },
);
