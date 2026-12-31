import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
vi.mock("../kits/index", () => ({ KITS: [] }));

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sites } from "../examples/sites";
import { createMockData } from "./utils/fakeDb";
import { createTestApp, get, env } from "./utils/uiApp";
import { TOOLS } from "../worker/mcp/tools";
import { createRealDb } from "./utils/realDb";
import { users } from "../worker/schema/auth.schema";
import { listNotesTool, createNoteTool } from "../examples/notes-demo/tools";
import { Hono } from "hono";
import { notesRoute } from "../examples/notes-demo/routes";
import { note } from "../worker/schema/note.schema";
import type { AppEnv } from "../worker/types";

it("registers tools that create and list an owned note", async () => {
  expect(TOOLS.map((t) => t.name)).toEqual(["whoami", "list_notes", "create_note"]);
  const { db } = createRealDb();
  const [user] = await db.insert(users).values({ email: "member@example.test" }).returning();
  const ctx = {
    db,
    props: { userId: user!.id, roles: ["user"], permissions: ["notes.read", "notes.create"] },
  } as any;
  const created = await createNoteTool.run(
    createNoteTool.inputSchema.parse({ title: "From MCP" }),
    ctx,
  );
  expect(created).toMatchObject({ title: "From MCP", userId: user!.id });
  expect((await listNotesTool.run({ q: "" }, ctx)).notes.map((n) => n.title)).toEqual(["From MCP"]);
});

it("protects notes and serves signed-in pages", async () => {
  const user = createMockData().users[0];
  expect((await get(createTestApp(null), "/notes")).headers.get("location")).toBe("/login");
  expect(
    (
      await get(createTestApp({ ...user, emailVerified: false }, undefined, true, true), "/notes")
    ).headers.get("location"),
  ).toBe("/verify-email");
  const signedIn = createTestApp(user);
  for (const path of ["/notes", "/notes/new", "/notes/1/edit"]) {
    const res = await get(signedIn, path);
    expect(res.status).toBe(200);
    expect(await res.text()).not.toContain("${");
  }
});
it("serves the example sites under the dev server, without the site chrome", async () => {
  const testApp = createTestApp(null);

  expect((await get(testApp, "/examples")).status).toBe(200);
  for (const site of sites) {
    const res = await get(testApp, `/examples/${site.slug}`);
    expect(res.status, site.slug).toBe(200);
    const body = await res.text();
    expect(body, site.slug).toContain(`data-example="${site.slug}"`);
    // Standalone: the template's own header and footer stay out.
    expect(body, site.slug).not.toContain("mobile-menu-toggle");
    expect(body, site.slug).not.toContain('id="mobile-menu"');
  }
  expect((await get(testApp, "/examples/nope")).status).toBe(404);
});

it("lists every example section component in examples/README.md", () => {
  const root = new URL("../examples/", import.meta.url).pathname;
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const dir = join(root, "components/sections");
  for (const tag of readdirSync(dir)) {
    for (const file of readdirSync(join(dir, tag))) {
      expect(readme, `${tag}/${file}`).toContain(`\`${file.replace(/\.tsx$/, "")}\``);
    }
  }
});

it("serves the notes list with search and filter params", async () => {
  const testApp = createTestApp(createMockData().users[0]);

  // A literal % must not be treated as a LIKE wildcard, and an unknown
  // accent must not break rendering — both are easy to regress.
  for (const path of [
    "/notes?q=first",
    "/notes?q=100%25",
    "/notes?pinned=1",
    "/notes?q=x&pinned=1",
  ]) {
    const res = await get(testApp, path);
    expect(res.status, `GET ${path}`).toBe(200);
  }
});

it("returns only the grid fragment when HTMX targets it", async () => {
  const testApp = createTestApp(createMockData().users[0]);

  const res = await testApp.fetch(
    new Request("http://localhost/notes?q=first", {
      headers: { "HX-Request": "true", "HX-Target": "div#note-grid" },
    }),
    env,
  );
  const html = await res.text();

  expect(res.status).toBe(200);
  expect(html).toContain('id="note-grid"');
  // A fragment, not a page — hx-boost navigations still get the full layout.
  expect(html).not.toContain("<!DOCTYPE html>");
  expect(html).not.toContain("<title>");
});

describe("Notes write security", () => {
  const fixtureUser = createMockData().users[0];
  const owner = {
    ...fixtureUser,
    id: "note-owner",
    roles: ["user"],
    permissions: ["notes.create", "notes.update", "notes.delete"],
  };
  const other = { ...fixtureUser, id: "other-user" };
  let database: ReturnType<typeof createRealDb>;
  let noteId: number;

  beforeEach(async () => {
    database = createRealDb();
    await database.db.insert(users).values({ id: owner.id, email: "owner@example.test" });
    const [row] = await database.db
      .insert(note)
      .values({ userId: owner.id, title: "Original title", updatedAt: new Date().toISOString() })
      .returning();
    noteId = row.id;
  });

  afterEach(() => database.close());

  const appFor = (user: typeof owner) => {
    const app = new Hono<AppEnv>();
    app.use("*", async (c, next) => {
      c.set("db", database.db);
      c.set("auth", { user } as AppEnv["Variables"]["auth"]);
      await next();
    });
    return app.route("/notes", notesRoute);
  };

  const form = (origin: string, title = "Changed title") => ({
    method: "POST",
    headers: { Origin: origin },
    body: new URLSearchParams({ title }),
  });

  it.each([["user"], ["admin"]])(
    "hides and protects a private note from another %s",
    async (role) => {
      const app = appFor({ ...owner, ...other, roles: [role], permissions: owner.permissions });
      const path = `http://localhost/notes/${noteId}`;
      const edit = await app.request(`${path}/edit`);
      const update = await app.request(path, form("http://localhost"));
      const remove = await app.request(path, {
        method: "DELETE",
        headers: { Origin: "http://localhost" },
      });
      expect([edit.status, update.status, remove.status]).toEqual([404, 404, 404]);
      expect(await database.db.select().from(note)).toMatchObject([
        { title: "Original title", deletedAt: null },
      ]);
    },
  );

  it("rejects foreign-origin Notes writes even with an authenticated session", async () => {
    const app = appFor(owner);
    const path = `http://localhost/notes/${noteId}`;
    const origin = "https://other.example.test";
    const create = await app.request("http://localhost/notes", form(origin));
    const update = await app.request(path, form(origin));
    const remove = await app.request(path, {
      method: "DELETE",
      headers: { Origin: origin, "HX-Request": "true" },
    });
    expect([create.status, update.status, remove.status]).toEqual([403, 403, 403]);
    expect(await database.db.select().from(note)).toMatchObject([
      { title: "Original title", deletedAt: null },
    ]);
  });

  it("returns a JSON 400 for an invalid htmx Notes form without changing the row", async () => {
    const response = await appFor(owner).request(`http://localhost/notes/${noteId}`, {
      ...form("http://localhost", ""),
      headers: { Origin: "http://localhost", "HX-Request": "true" },
    });
    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toContain("application/json");
    expect(await response.json()).toEqual({ error: "Title is required" });
    expect(await database.db.select().from(note)).toMatchObject([{ title: "Original title" }]);
  });

  it("allows same-origin updates and rejects writes to a soft-deleted note", async () => {
    const app = appFor(owner);
    const path = `http://localhost/notes/${noteId}`;
    expect((await app.request(path, form("http://localhost"))).status).toBe(302);
    expect(await database.db.select().from(note)).toMatchObject([{ title: "Changed title" }]);
    expect(
      (await app.request(path, { method: "DELETE", headers: { "Sec-Fetch-Site": "same-origin" } }))
        .status,
    ).toBe(200);
    expect((await app.request(path, form("http://localhost", "Late write"))).status).toBe(404);
    expect(await database.db.select().from(note)).toMatchObject([{ title: "Changed title" }]);
  });
});
