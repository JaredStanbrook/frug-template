// ---------------------------------------------------------------------------
// EXAMPLE FEATURE — see worker/schema/note.schema.ts.
//
// A complete vertical slice: guarded routes, Zod-validated forms, ownership
// enforced in SQL, soft deletes, and HTMX fragment responses.
// Copy this file's shape for a real feature, then delete it.
// ---------------------------------------------------------------------------

import { Hono } from "hono";
import { requireSameOriginWrite } from "@server/middleware/browser-write.middleware";
import { and, eq } from "drizzle-orm";
import { zValidator } from "@server/lib/validator";

import type { AppEnv } from "@server/types";
import { note, noteFormSchema, noteFilterSchema } from "@server/schema/note.schema";
import { requireUser } from "@server/middleware/guard.middleware";
import { AccessControl } from "@server/services/access.service";
import { createNote, listNotes, ownedBy } from "./service";
import { htmxResponse, htmxToast, flashToast } from "@server/lib/htmx-helpers";
import { NoteListPage, NoteGrid, NoteFormPage } from "./NoteComponents";

export const notesRoute = new Hono<AppEnv>();

const access = new AccessControl();

// Every route below needs a signed-in user.
notesRoute.use("*", requireUser, requireSameOriginWrite);

// ==========================================
// LIST  (also serves live search)
// ==========================================
notesRoute.get("/", zValidator("query", noteFilterSchema), async (c) => {
  const user = c.var.auth.user!;
  access.authorize(user, "notes", "read");

  const { q, pinned } = c.req.valid("query");

  const [notes, all] = await Promise.all([
    listNotes(c.var.db, user.id, { q, pinned }),
    // Unfiltered counts, so the header and the pinned toggle keep showing the
    // totals rather than collapsing to the size of the current result set.
    c.var.db.select({ pinned: note.pinned }).from(note).where(ownedBy(user.id)),
  ]);

  // hx-boost makes every ordinary navigation an HTMX request too, so
  // HX-Request alone cannot tell "searching" from "arrived here by link".
  // The search form names its target, and only that gets the bare grid.
  c.header("Vary", "HX-Target", { append: true });
  const isGridSwap = c.req.header("HX-Target") === "div#note-grid";

  const props = {
    notes,
    locale: c.var.app.locale,
    query: q,
    pinnedOnly: pinned,
    canCreate: user.permissions.includes("notes.create") || user.roles.includes("admin"),
  };

  if (isGridSwap) return c.html(<NoteGrid {...props} />);

  return c.render(
    <NoteListPage {...props} total={all.length} pinnedCount={all.filter((n) => n.pinned).length} />,
    { title: "Notes" },
  );
});

// ==========================================
// CREATE
// ==========================================
notesRoute.get("/new", async (c) => {
  access.authorize(c.var.auth.user!, "notes", "create");
  return htmxResponse(c, "New note", <NoteFormPage />);
});

notesRoute.post("/", zValidator("form", noteFormSchema), async (c) => {
  const user = c.var.auth.user!;
  access.authorize(user, "notes", "create");

  const data = c.req.valid("form");

  await createNote(c.var.db, user.id, data);

  flashToast(c, "Note created");
  return c.redirect("/notes");
});

// ==========================================
// UPDATE
// ==========================================
notesRoute.get("/:id/edit", async (c) => {
  const user = c.var.auth.user!;
  const id = Number(c.req.param("id"));

  access.authorize(user, "notes", "update");
  const [existing] = await c.var.db
    .select()
    .from(note)
    .where(and(eq(note.id, id), ownedBy(user.id)));

  if (!existing) return c.notFound();

  return htmxResponse(c, "Edit note", <NoteFormPage note={existing} />);
});

notesRoute.post("/:id", zValidator("form", noteFormSchema), async (c) => {
  const user = c.var.auth.user!;
  const id = Number(c.req.param("id"));
  const data = c.req.valid("form");

  access.authorize(user, "notes", "update");
  const [changed] = await c.var.db
    .update(note)
    .set({
      title: data.title,
      body: data.body || null,
      pinned: data.pinned,
      accent: data.accent,
      updatedAt: new Date().toISOString(),
    })
    .where(and(eq(note.id, id), ownedBy(user.id)))
    .returning({ id: note.id });

  if (!changed) return c.notFound();

  flashToast(c, "Note saved");
  return c.redirect("/notes");
});

// ==========================================
// DELETE (soft)
// ==========================================
notesRoute.delete("/:id", async (c) => {
  const user = c.var.auth.user!;
  const id = Number(c.req.param("id"));

  access.authorize(user, "notes", "delete");
  const [changed] = await c.var.db
    .update(note)
    .set({ deletedAt: new Date().toISOString() })
    .where(and(eq(note.id, id), ownedBy(user.id)))
    .returning({ id: note.id });

  if (!changed) return c.notFound();

  htmxToast(c, "Note deleted");
  // Empty body replaces the row this request targeted.
  return c.body(null, 200);
});
