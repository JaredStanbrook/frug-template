// ---------------------------------------------------------------------------
// EXAMPLE FEATURE — see worker/schema/note.schema.ts.
//
// A complete vertical slice: guarded routes, Zod-validated forms, ownership
// enforced in SQL, soft deletes, and HTMX fragment responses.
// Copy this file's shape for a real feature, then delete it.
// ---------------------------------------------------------------------------

import { Hono, type Context } from "hono";
import { requireSameOriginWrite } from "@server/middleware/browser-write.middleware";
import { and, eq } from "drizzle-orm";
import { zValidator } from "@server/lib/validator";

import type { AppEnv } from "@server/types";
import { note, noteFormSchema, noteFilterSchema } from "@server/schema/note.schema";
import { requireUser } from "@server/middleware/guard.middleware";
import { AccessControl } from "@server/services/access.service";
import { createNote, listNotes, ownedBy } from "./service";
import { htmxResponse, htmxToast, flashToast } from "@server/lib/htmx-helpers";
import {
  InlineNoteEditor,
  NoteCard,
  NoteFormPage,
  NoteGrid,
  NoteListPage,
  notesLocation,
  resultCount,
} from "./NoteComponents";

export const notesRoute = new Hono<AppEnv>();

const access = new AccessControl();

// Every route below needs a signed-in user.
notesRoute.use("*", requireUser, requireSameOriginWrite);

const filters = zValidator("query", noteFilterSchema);
const gridProps = async (c: Context<AppEnv>, q: string, pinned: boolean) => {
  const user = c.var.auth.user!;
  return {
    notes: await listNotes(c.var.db, user.id, { q, pinned }),
    locale: c.var.app.locale,
    timezone: c.var.app.timezone,
    query: q,
    pinnedOnly: pinned,
    canCreate: user.permissions.includes("notes.create") || user.roles.includes("admin"),
  };
};

const results = (props: Awaited<ReturnType<typeof gridProps>>, focusId?: number) => (
  <>
    <NoteGrid {...props} focusId={focusId} />
    <p id="notes-results-status" hx-swap-oob="innerHTML">
      {resultCount(props.notes.length)}
    </p>
  </>
);

const formValues = async (c: Context<AppEnv>) => {
  const raw = await c.req.parseBody();
  const parsed = noteFormSchema.safeParse(raw);
  if (parsed.success) return parsed;
  const field = (name: string) => (typeof raw[name] === "string" ? raw[name] : "");
  return {
    success: false as const,
    errors: Object.fromEntries(
      parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
    ),
    values: {
      title: field("title"),
      body: field("body"),
      accent: field("accent") || "neutral",
      pinned: ["on", "true"].includes(field("pinned")),
    },
  };
};

notesRoute.get("/", filters, async (c) => {
  const user = c.var.auth.user!;
  access.authorize(user, "notes", "read");
  const { q, pinned } = c.req.valid("query");

  c.header("Vary", "HX-Target", { append: true });
  const props = await gridProps(c, q, pinned);
  if (c.req.header("HX-Target") === "div#note-grid") return c.html(results(props));

  const [any] = await c.var.db.select({ id: note.id }).from(note).where(ownedBy(user.id)).limit(1);
  return c.render(<NoteListPage {...props} hasNotes={Boolean(any)} />, { title: "Notes" });
});

notesRoute.get("/new", (c) => {
  access.authorize(c.var.auth.user!, "notes", "create");
  return htmxResponse(c, "New note", <NoteFormPage />);
});

notesRoute.post("/", async (c) => {
  const user = c.var.auth.user!;
  access.authorize(user, "notes", "create");
  const form = await formValues(c);
  if (!form.success) {
    c.status(422);
    return c.render(<NoteFormPage {...form} />, { title: "New note" });
  }

  await createNote(c.var.db, user.id, form.data);
  flashToast(c, "Note created");
  return c.redirect("/notes", 303);
});

notesRoute.get("/:id/edit", filters, async (c) => {
  const user = c.var.auth.user!;
  const id = Number(c.req.param("id"));
  const { q, pinned } = c.req.valid("query");
  access.authorize(user, "notes", "update");
  const [existing] = await c.var.db
    .select()
    .from(note)
    .where(and(eq(note.id, id), ownedBy(user.id)));
  if (!existing) return c.notFound();

  const props = { note: existing, query: q, pinnedOnly: pinned };
  c.header("Vary", "HX-Target", { append: true });
  if (c.req.header("HX-Target") === `article#note-${id}`) {
    return c.html(
      c.req.query("cancel") === "1" ? (
        <NoteCard {...props} locale={c.var.app.locale} timezone={c.var.app.timezone} focus />
      ) : (
        <InlineNoteEditor {...props} />
      ),
    );
  }
  return c.render(<NoteFormPage {...props} />, { title: "Edit note" });
});

notesRoute.post("/:id", filters, async (c) => {
  const user = c.var.auth.user!;
  const id = Number(c.req.param("id"));
  const { q, pinned } = c.req.valid("query");
  access.authorize(user, "notes", "update");

  const inline = c.req.header("HX-Target") === `article#note-${id}`;
  const form = await formValues(c);
  if (!form.success) {
    const [existing] = await c.var.db
      .select()
      .from(note)
      .where(and(eq(note.id, id), ownedBy(user.id)));
    if (!existing) return c.notFound();
    const props = { ...form, note: existing, query: q, pinnedOnly: pinned };
    if (inline) return c.html(<InlineNoteEditor {...props} />, 422);
    c.status(422);
    return c.render(<NoteFormPage {...props} />, { title: "Edit note" });
  }

  const [changed] = await c.var.db
    .update(note)
    .set({ ...form.data, body: form.data.body || null, updatedAt: new Date().toISOString() })
    .where(and(eq(note.id, id), ownedBy(user.id)))
    .returning({ id: note.id });
  if (!changed) return c.notFound();

  if (inline) {
    // A changed title, pin or timestamp can change the filtered list or its order.
    c.header("HX-Retarget", "#note-grid");
    htmxToast(c, "Note saved");
    return c.html(results(await gridProps(c, q, pinned), id));
  }

  flashToast(c, "Note saved");
  return c.redirect(notesLocation("/notes", q, pinned), 303);
});

// ==========================================
// DELETE (soft)
// ==========================================
notesRoute.delete("/:id", filters, async (c) => {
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
  if (c.req.header("HX-Target") === "div#note-grid") {
    const { q, pinned } = c.req.valid("query");
    return c.html(results(await gridProps(c, q, pinned), id));
  }
  return c.body(null, 200);
});
