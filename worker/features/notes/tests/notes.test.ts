import { join } from "node:path";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
vi.mock("../../../../kits/index", () => ({ KITS: [] }));

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";

import { createMockData } from "../../../../tests/utils/fakeDb";
import { createTestApp, get, env } from "../../../../tests/utils/uiApp";
import { TOOLS } from "@server/mcp/tools";
import { createRealDb } from "../../../../tests/utils/realDb";
import { users } from "@server/schema/auth.schema";
import { listNotesTool, createNoteTool } from "../tools";
import { Hono } from "hono";
import {
  createNote,
  listNotes,
  hasNotes,
  getNoteForEdit,
  updateNote,
  deleteNote,
} from "../service";
import { notesRoute } from "../routes";
import { note, noteFormSchema } from "../schema";
import { launchChromium } from "../../../../scripts/lib/browser";
import type { AppEnv } from "@server/types";

it("keeps note ownership server-side and applies form defaults", () => {
  expect(noteFormSchema.parse({ title: "  Draft  ", userId: "other", deletedAt: "today" })).toEqual(
    {
      title: "Draft",
      body: "",
      pinned: false,
      accent: "neutral",
    },
  );
  expect(noteFormSchema.safeParse({ title: "Draft", pinned: "false" }).success).toBe(false);
});

it("registers tools that create and list an owned note", async () => {
  expect(TOOLS.map((t) => t.name)).toEqual(
    expect.arrayContaining(["whoami", "list_notes", "create_note"]),
  );
  const { db } = createRealDb();
  const [user] = await db.insert(users).values({ email: "member@example.test" }).returning();
  const ctx = {
    db,
    props: { userId: user!.id, roles: ["user"], permissions: ["notes.read", "notes.create"] },
  } as any;
  const [other] = await db.insert(users).values({ email: "other@example.test" }).returning();
  await db.insert(note).values({ userId: other.id, title: "Private" });
  const created = await createNoteTool.run(
    createNoteTool.inputSchema.parse({ title: "From MCP", userId: other.id }),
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
    permissions: ["notes.read", "notes.create", "notes.update", "notes.delete"],
  };
  const other = { ...fixtureUser, id: "other-user" };
  let database: ReturnType<typeof createRealDb>;
  let noteId: number;

  beforeEach(async () => {
    database = createRealDb();
    await database.db.insert(users).values({ id: owner.id, email: "owner@example.test" });
    await database.db.insert(users).values({ id: other.id, email: "other@example.test" });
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
      expect((await app.request(path, form("http://localhost", ""))).status).toBe(404);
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

  it("requires action permission at the service boundary", async () => {
    const actor = { ...owner, permissions: [] };
    const { db } = database;
    const data = noteFormSchema.parse({ title: "Unauthorized" });
    for (const operation of [
      () => listNotes(db, actor),
      () => hasNotes(db, actor),
      () => createNote(db, actor, data),
      () => getNoteForEdit(db, actor, noteId),
      () => updateNote(db, actor, noteId, data),
      () => deleteNote(db, actor, noteId),
    ])
      await expect(operation()).rejects.toMatchObject({ status: 403 });
    expect(await db.select().from(note)).toMatchObject([
      { title: "Original title", deletedAt: null },
    ]);
  });

  it("keeps service operations private even for admins and global permissions", async () => {
    const { db } = database;
    const data = noteFormSchema.parse({ title: "Other" });
    const before = await db.select().from(note);
    for (const actor of [
      { ...owner, id: other.id },
      { ...owner, id: other.id, roles: ["admin"], permissions: [] },
      { ...owner, id: other.id, permissions: owner.permissions.map((p: string) => p + ".any") },
    ]) {
      expect(await listNotes(db, actor)).toEqual([]);
      expect(await hasNotes(db, actor)).toBe(false);
      expect(await getNoteForEdit(db, actor, noteId)).toBeUndefined();
      expect(await updateNote(db, actor, noteId, data)).toBeUndefined();
      expect(await deleteNote(db, actor, noteId)).toBeUndefined();
    }
    expect(await db.select().from(note)).toEqual(before);
  });

  it("ignores supplied ownership and excludes deleted rows from all operations", async () => {
    const { db } = database;
    const data = {
      ...noteFormSchema.parse({ title: "100% owned", pinned: "on" }),
      userId: other.id,
    };
    const created = await createNote(db, owner, data);
    expect(created.userId).toBe(owner.id);
    await updateNote(db, owner, noteId, data);
    expect((await getNoteForEdit(db, owner, noteId))?.userId).toBe(owner.id);
    expect(await listNotes(db, owner, { q: "%", pinned: true })).toHaveLength(2);
    expect(await hasNotes(db, owner)).toBe(true);
    for (const id of [noteId, created.id]) {
      await deleteNote(db, owner, id);
      expect(await getNoteForEdit(db, owner, id)).toBeUndefined();
      expect(await updateNote(db, owner, id, data)).toBeUndefined();
      expect(await deleteNote(db, owner, id)).toBeUndefined();
    }
    expect(await hasNotes(db, owner)).toBe(false);
    expect(await listNotes(db, owner)).toEqual([]);
  });

  it("checks permission before validating a new note or edit", async () => {
    const app = appFor({ ...owner, permissions: [] });
    for (const path of ["/notes", `/notes/${noteId}`]) {
      expect((await app.request(path, form("http://localhost", ""))).status).toBe(403);
    }
  });

  it("keeps inline refresh available with only the matching write permission", async () => {
    const app = createTestApp(
      { ...owner, permissions: ["notes.update", "notes.delete"] },
      undefined,
      true,
      false,
      undefined,
      database.db,
    );
    const path = `http://localhost/notes/${noteId}`;
    const update = await app.fetch(
      new Request(path, {
        ...form("http://localhost"),
        headers: { Origin: "http://localhost", "HX-Target": `article#note-${noteId}` },
      }),
      env,
    );
    expect(update.status).toBe(200);
    expect(update.headers.get("HX-Retarget")).toBe("#note-grid");
    expect(await update.text()).toContain("Changed title");
    const remove = await app.fetch(
      new Request(path, {
        method: "DELETE",
        headers: { Origin: "http://localhost", "HX-Target": "div#note-grid" },
      }),
      env,
    );
    expect(remove.status).toBe(200);
    expect(await remove.text()).not.toContain("Changed title");
  });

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

  it("returns a JSON 400 from the shared query validator for an invalid filter", async () => {
    const response = await appFor(owner).request("http://localhost/notes?pinned=bad");
    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toContain("application/json");
    expect(await response.json()).toMatchObject({ error: expect.any(String) });
  });

  it("allows same-origin updates and rejects writes to a soft-deleted note", async () => {
    const app = appFor(owner);
    const path = `http://localhost/notes/${noteId}`;
    expect((await app.request(path, form("http://localhost"))).status).toBe(303);
    expect(await database.db.select().from(note)).toMatchObject([{ title: "Changed title" }]);
    expect(
      (await app.request(path, { method: "DELETE", headers: { "Sec-Fetch-Site": "same-origin" } }))
        .status,
    ).toBe(200);
    expect((await app.request(path, form("http://localhost", "Late write"))).status).toBe(404);
    expect(await database.db.select().from(note)).toMatchObject([{ title: "Changed title" }]);
  });
});

it.runIf(process.env.FRUG_BROWSER_TEST === "1")(
  "searches, edits inline, restores history and supports native Notes forms",
  async () => {
    const database = createRealDb();
    const user = createMockData().users[0];
    await database.db.insert(users).values({ id: user.id, email: user.email });
    await database.db.insert(note).values([
      { title: "Alpha note", userId: user.id, updatedAt: "2026-01-01" },
      { title: "Beta note", userId: user.id, updatedAt: "2026-01-01" },
    ]);
    const app = createTestApp(user, undefined, true, false, undefined, database.db);
    const server = createServer(async (req, res) => {
      try {
        const url = new URL(req.url!, `http://${req.headers.host}`);
        if (!url.pathname.startsWith("/notes")) {
          const asset = await readFile(join("dist/client", url.pathname));
          const contentType = url.pathname.endsWith(".css")
            ? "text/css"
            : url.pathname.endsWith(".svg")
              ? "image/svg+xml"
              : "text/javascript";
          res.writeHead(200, { "content-type": contentType }).end(asset);
          return;
        }

        if (req.headers["hx-request"] && (req.method === "POST" || url.searchParams.has("q"))) {
          await setTimeout(750);
        }
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk);
        const response = await app.fetch(
          new Request(url, {
            method: req.method,
            headers: req.headers as Record<string, string>,
            body: chunks.length ? Buffer.concat(chunks) : undefined,
          }),
          env,
        );
        res
          .writeHead(response.status, {
            ...Object.fromEntries(response.headers),
            ...(response.headers.getSetCookie().length
              ? { "set-cookie": response.headers.getSetCookie() }
              : {}),
          })
          .end(
            (await response.text())
              .replaceAll("/worker/core/components/main.ts", "/static/client.js")
              .replaceAll("/worker/index.css", "/static/main.css"),
          );
      } catch {
        res.writeHead(404).end();
      }
    });
    await new Promise<void>((ready, fail) =>
      server.once("error", fail).listen(0, "127.0.0.1", ready),
    );
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Expected a local TCP port");
    const browser = await launchChromium();
    const open = async (javaScriptEnabled: boolean) => {
      const page = await browser.newPage({ javaScriptEnabled, reducedMotion: "reduce" });
      page.setDefaultTimeout(5000);
      await page.goto(`http://127.0.0.1:${address.port}/notes`);
      return page;
    };

    try {
      const page = await open(true);
      await page.waitForFunction(() => "htmx" in window);
      const search = page.getByRole("searchbox", { name: "Search notes" });
      await search.fill("Alpha");
      await page.getByText("Searching…", { exact: true }).waitFor();
      await page.waitForURL("**/notes?q=Alpha");
      await page.getByRole("status").filter({ hasText: "1 note found" }).waitFor();
      expect(await search.evaluate((el: Element) => document.activeElement === el)).toBe(true);

      await page.getByRole("link", { name: "Edit Alpha note" }).click();
      const title = page.getByRole("textbox", { name: "Title" });
      await page.waitForFunction(() => document.activeElement?.getAttribute("name") === "title");
      expect(await page.locator("#note-grid article").count()).toBe(1);
      expect(page.url()).toMatch(/\/notes\?q=Alpha$/);

      await title.fill("   ");
      const invalid = page.waitForResponse((res: any) => res.status() === 422);
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.getByText("Saving…", { exact: true }).waitFor();
      await invalid;
      await page.getByText("Title is required", { exact: true }).waitFor();
      expect(await title.getAttribute("aria-invalid")).toBe("true");
      await page.waitForFunction(() => document.activeElement?.getAttribute("role") === "alert");

      await page.getByRole("link", { name: "Cancel" }).click();
      await page.waitForFunction(
        () => document.activeElement?.getAttribute("aria-label") === "Edit Alpha note",
      );
      await page.getByRole("link", { name: "Edit Alpha note" }).click();
      await title.fill("Alpha revised");
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.getByRole("heading", { name: "Alpha revised" }).waitFor();
      await page.waitForFunction(
        () => document.activeElement?.getAttribute("aria-label") === "Edit Alpha revised",
      );

      await page.goBack();
      await page.getByRole("heading", { name: "Beta note" }).waitFor();
      await page.goForward();
      await page.getByRole("status").filter({ hasText: "1 note found" }).waitFor();
      expect(await page.getByRole("heading", { name: "Beta note" }).count()).toBe(0);

      const native = await open(false);
      await native.getByRole("searchbox", { name: "Search notes" }).fill("Beta");
      await native.getByRole("button", { name: "Search", exact: true }).click();
      await native.waitForURL("**/notes?q=Beta");
      await native.getByRole("link", { name: "Edit Beta note" }).click();
      await native.getByRole("heading", { name: "Edit note" }).waitFor();
      await native.getByRole("textbox", { name: "Title" }).fill("Beta revised");
      const submitted = native.waitForResponse((res: any) => res.request().method() === "POST");
      await native.getByRole("button", { name: "Save changes" }).click();
      const saved = await submitted;
      expect(saved.status()).toBe(303);
      expect(saved.headers().location).toBe("/notes?q=Beta");
      await native.waitForURL("**/notes?q=Beta");
      await native.getByRole("heading", { name: "Beta revised" }).waitFor();
    } finally {
      await browser.close();
      server.close();
      database.close();
    }
  },
  30_000,
);
