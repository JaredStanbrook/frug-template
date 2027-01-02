// ---------------------------------------------------------------------------
// EXAMPLE FEATURE — see worker/features/notes/schema.ts.
//
// A complete vertical slice: guarded routes, Zod-validated forms, ownership
// enforced in SQL, soft deletes, and HTMX fragment responses.
// Copy this file's shape for a real feature, then delete it.
// ---------------------------------------------------------------------------

import { Hono, type Context } from "hono";
import { requireSameOriginWrite } from "@server/middleware/browser-write.middleware";
import { zValidator } from "@server/lib/validator";

import type { AppEnv } from "@server/types";
import { type SelectNote, noteFormSchema, noteFilterSchema } from "./schema";
import { requireUser } from "@server/middleware/guard.middleware";
import {
  authorizeNote,
  showCreateButton,
  createNote,
  listNotes,
  getNoteForEdit,
  hasNotes,
  updateNote,
  deleteNote,
} from "./service";
import { htmxResponse, htmxToast, flashToast } from "@server/lib/htmx-helpers";
import {
  InlineNoteEditor,
  NoteCard,
  NoteFormPage,
  NoteGrid,
  NoteListPage,
  notesLocation,
  resultCount,
} from "./views/NoteComponents";

export const notesRoute = new Hono<AppEnv>();

// Every route below needs a signed-in user.
notesRoute.use("*", requireUser, requireSameOriginWrite);

const filters = zValidator("query", noteFilterSchema);
const gridProps = (c: Context<AppEnv>, q: string, pinned: boolean, notes: SelectNote[]) => {
  const user = c.var.auth.user!;
  return {
    notes,
    locale: c.var.app.locale,
    timezone: c.var.app.timezone,
    query: q,
    pinnedOnly: pinned,
    canCreate: showCreateButton(user),
  };
};

const results = (props: ReturnType<typeof gridProps>, focusId?: number) => (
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
  const { q, pinned } = c.req.valid("query");

  c.header("Vary", "HX-Target", { append: true });
  const notes = await listNotes(c.var.db, user, { q, pinned });
  const props = gridProps(c, q, pinned, notes);
  if (c.req.header("HX-Target") === "div#note-grid") return c.html(results(props));

  const any = notes.length > 0 || (await hasNotes(c.var.db, user));
  return c.render(<NoteListPage {...props} hasNotes={any} />, { title: "Notes" });
});

notesRoute.get("/new", (c) => {
  authorizeNote(c.var.auth.user!, "create");
  return htmxResponse(c, "New note", <NoteFormPage />);
});

notesRoute.post("/", async (c) => {
  const user = c.var.auth.user!;
  authorizeNote(user, "create");
  const form = await formValues(c);
  if (!form.success) {
    c.status(422);
    return c.render(<NoteFormPage {...form} />, { title: "New note" });
  }

  await createNote(c.var.db, user, form.data);
  flashToast(c, "Note created");
  return c.redirect("/notes", 303);
});

notesRoute.get("/:id/edit", filters, async (c) => {
  const user = c.var.auth.user!;
  const id = Number(c.req.param("id"));
  const { q, pinned } = c.req.valid("query");
  const existing = await getNoteForEdit(c.var.db, user, id);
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
  authorizeNote(user, "update");

  const inline = c.req.header("HX-Target") === `article#note-${id}`;
  const form = await formValues(c);
  if (!form.success) {
    const existing = await getNoteForEdit(c.var.db, user, id);
    if (!existing) return c.notFound();
    const props = { ...form, note: existing, query: q, pinnedOnly: pinned };
    if (inline) return c.html(<InlineNoteEditor {...props} />, 422);
    c.status(422);
    return c.render(<NoteFormPage {...props} />, { title: "Edit note" });
  }

  const changed = await updateNote(
    c.var.db,
    user,
    id,
    form.data,
    inline ? { q, pinned } : undefined,
  );
  if (!changed) return c.notFound();

  if (changed.notes) {
    // A changed title, pin or timestamp can change the filtered list or its order.
    c.header("HX-Retarget", "#note-grid");
    htmxToast(c, "Note saved");
    return c.html(results(gridProps(c, q, pinned, changed.notes), id));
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

  const { q, pinned } = c.req.valid("query");
  const refresh = c.req.header("HX-Target") === "div#note-grid";
  const changed = await deleteNote(c.var.db, user, id, refresh ? { q, pinned } : undefined);
  if (!changed) return c.notFound();

  htmxToast(c, "Note deleted");
  if (changed.notes) {
    return c.html(results(gridProps(c, q, pinned, changed.notes), id));
  }
  return c.body(null, 200);
});
