import { it, expect, vi } from "vitest";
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
