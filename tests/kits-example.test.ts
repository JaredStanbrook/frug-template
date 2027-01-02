import { describe, it, expect, vi } from "vitest";
import { Hono } from "hono";

// The app as a site would run it with the example kit installed: the registry
// installer-written kits/index.ts would hold, swapped in before anything loads.
vi.mock("../kits/index", async () => ({
  KITS: [
    {
      ...(await import("./fixtures/kits/example")).default,
      async navigation(_db: unknown, user: { id: string }) {
        return user.id === "u1"
          ? [
              { label: "Member tools", href: "/example/member" },
              { label: "Manage example", href: "/example/manage", admin: true },
              { label: "Outside the kit", href: "/example/../admin" },
            ]
          : [];
      },
    },
  ],
}));

import app from "../worker/core/app";
import { TOOLS } from "../worker/core/mcp/tools";
import type { AppEnv } from "../worker/core/types";
import { createFakeDb, createMockData } from "./utils/fakeDb";
import { createMemoryKv } from "./utils/memoryKv";

const member = {
  id: "u1",
  email: "member@example.test",
  roles: ["user"],
  permissions: ["example.read"],
};

const createTestApp = (user: typeof member | null) => {
  const wrapper = new Hono<AppEnv>();
  wrapper.use("*", async (c, next) => {
    c.set("db", createFakeDb(createMockData()) as any);
    c.set("app", {
      name: "Test App",
      tagline: "",
      locale: "en-AU",
      currency: "AUD",
      timezone: "UTC",
      origin: "http://localhost",
    } as any);
    c.set("authConfig", {
      methods: new Set(["password"]),
      roles: { inherent: {} },
      permissions: { available: [] },
    } as any);
    c.set("auth", {
      user,
      session: user ? { id: "s1" } : null,
      isRegistrationOpen: async () => true,
    } as any);
    c.set("isMethodEnabled", () => true);
    await next();
  });
  wrapper.route("/", app);
  return wrapper;
};

const env = (extra: Record<string, string> = {}) =>
  ({
    KV: {},
    OAUTH_KV: createMemoryKv(),
    DB: {},
    ASSETS: {},
    ORIGIN: "http://localhost",
    ...extra,
  }) as any;

describe("template with the example kit installed", () => {
  // First: the check runs once per isolate, on the first request.
  it("warns once when a required kit env var is missing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const testApp = createTestApp(member);
    await testApp.fetch(new Request("http://localhost/example"), env());
    await testApp.fetch(new Request("http://localhost/example"), env());
    const kitWarnings = warn.mock.calls.filter(([m]) => String(m).includes("EXAMPLE_TOKEN"));
    expect(kitWarnings).toHaveLength(1);
    warn.mockRestore();
  });

  it("serves the kit's page in the site layout, tagged for the bare-UI styles", async () => {
    const res = await createTestApp(member).fetch(new Request("http://localhost/example"), env());
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('data-kit="example"');
    expect(html).toContain("<h1>Example kit</h1>");
    expect(html).toContain('href="/example"'); // its nav item
  });

  it("merges safe per-user kit links into the standard header and footer", async () => {
    const rendered = await createTestApp(member).fetch(
      new Request("http://localhost/example"),
      env(),
    );
    const html = await rendered.text();
    expect(html.match(/href="\/example\/member"/g)?.length).toBeGreaterThanOrEqual(2);
    expect(html).not.toContain("Outside the kit");
    const other = await createTestApp({ ...member, id: "u2" }).fetch(
      new Request("http://localhost/example"),
      env(),
    );
    expect(await other.text()).not.toContain("Member tools");
  });

  it("puts site and kit admin links in an Administration group", async () => {
    const admin = { ...member, roles: ["admin"] };
    const page = await createTestApp(admin).fetch(new Request("http://localhost/example"), env());
    const html = await page.text();
    expect(html.match(/>Administration<\/h2>/g)).toHaveLength(2);
    expect(html).toContain('href="/admin/logs"');
    expect(html).toContain('href="/example/manage"');
    const regular = await createTestApp(member).fetch(
      new Request("http://localhost/example"),
      env(),
    );
    const regularHtml = await regular.text();
    expect(regularHtml).not.toContain('href="/example/manage"');
    expect(regularHtml).not.toContain(">Administration</h2>");
  });

  it("returns only the fragment to an HTMX request", async () => {
    const res = await createTestApp(member).fetch(
      new Request("http://localhost/example", {
        headers: { "HX-Request": "true", "HX-Request-Type": "partial" },
      }),
      env(),
    );
    const html = await res.text();
    expect(html).toContain('<section id="example-page">');
    expect(html).not.toContain("<html");
  });

  it.each(["HX-Boosted", "HX-History-Restore-Request"])(
    "returns the full layout for an HTMX navigation with %s",
    async (header) => {
      const res = await createTestApp(member).fetch(
        new Request("http://localhost/example", {
          headers: { "HX-Request": "true", "HX-Request-Type": "full", [header]: "true" },
        }),
        env(),
      );
      expect(await res.text()).toContain("<main");
      expect(res.headers.get("Vary")).toContain("HX-Request-Type");
    },
  );

  it("keeps the kit's guard: signed out is sent to sign in", async () => {
    const res = await createTestApp(null).fetch(new Request("http://localhost/example"), env());
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toMatch(/^\/login/);
  });

  it("hides the kit's nav item from signed-out visitors", async () => {
    const res = await createTestApp(null).fetch(new Request("http://localhost/login"), env());
    expect(await res.text()).not.toContain('href="/example"');
  });

  it("keeps kit pages behind the access gate, except its public paths", async () => {
    const gated = env({ ACCESS_GATE: "session" });
    const page = await createTestApp(member).fetch(new Request("http://localhost/example"), gated);
    expect(page.status).toBe(302);
    const hook = await createTestApp(null).fetch(
      new Request("http://localhost/example/hook", { method: "POST" }),
      gated,
    );
    expect(hook.status).toBe(200);
    expect(await hook.json()).toEqual({ ok: true });
    for (const headers of [
      { origin: "https://other.example" },
      { cookie: "session=x" },
      { "sec-fetch-site": "cross-site" },
    ] as HeadersInit[]) {
      const blocked = await createTestApp(null).fetch(
        new Request("http://localhost/example/hook", { method: "POST", headers }),
        gated,
      );
      expect(blocked.status).toBe(403);
    }
  });

  it("registers the kit's MCP tool", () => {
    expect(TOOLS.map((t) => t.name)).toContain("example_ping");
  });

  it("hands kit tools the site's settings", async () => {
    const ping = TOOLS.find((t) => t.name === "example_ping")!;
    const result = await ping.run(
      {},
      {
        db: {} as any,
        props: {} as any,
        app: { timezone: "Australia/Perth" } as any,
      },
    );
    expect(result).toEqual({ pong: true, timezone: "Australia/Perth" });
  });

  it("leaves the template's own pages working", async () => {
    const res = await createTestApp(member).fetch(new Request("http://localhost/"), env());
    expect(res.status).toBe(200);
  });
});

it("limits strict mode exceptions to exact, public, machine-only POST hooks", async () => {
  const { routing } = await import("../worker/site/router");
  const original = { ...routing };
  const path = "/example/hook";
  const post = (url = path, headers: Record<string, string> = {}, method = "POST") =>
    createTestApp(null).fetch(new Request("http://localhost" + url, { method, headers }), env());
  try {
    routing.strictBrowserWrites = true;
    routing.machinePostPaths = [];
    expect((await post()).status).toBe(403);
    routing.machinePostPaths = [path, "/profile"];
    expect((await post()).status).toBe(200);
    for (const url of [path + "/extra", "/profile"]) expect((await post(url)).status).toBe(403);
    expect((await post(path, {}, "PUT")).status).toBe(403);
    for (const name of ["origin", "cookie", "sec-fetch-site", "sec-fetch-mode", "referer"]) {
      expect((await post(path, { [name]: "external" })).status).toBe(403);
    }
  } finally {
    delete routing.strictBrowserWrites;
    delete routing.machinePostPaths;
    Object.assign(routing, original);
  }
});
