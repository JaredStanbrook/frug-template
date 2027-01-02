// worker/features/notes/service.ts
//
// EXAMPLE FEATURE — the notes queries, shared by the HTMX routes
// and MCP tools in this folder, so
// both answer from the same `where` clause. Delete with the rest of notes.

import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import type { Variables } from "@server/types";
import type { SafeUser } from "@server/schema/auth.schema";
import { AccessControl } from "@server/services/access.service";
import { note, type NoteFilter, type NoteForm } from "./schema";

type Db = Variables["db"];
type Actor = Pick<SafeUser, "id" | "roles" | "permissions">;
const access = new AccessControl();

export const authorizeNote = (user: Actor, action: "read" | "create" | "update" | "delete") =>
  access.authorize(user, "notes", action);

// Preserve the existing button visibility independently of .any action permissions.
export const showCreateButton = (user: Actor) =>
  user.permissions.includes("notes.create") || user.roles.includes("admin");

/** Admin and .any allow actions, but every note stays private to its owner. */
const ownedBy = (userId: string) => and(eq(note.userId, userId), isNull(note.deletedAt));

/** One owner's notes, pinned first, then most recently changed. */
const queryNotes = (
  db: Db,
  userId: string,
  { q = "", pinned = false }: Partial<NoteFilter> = {},
) => {
  // `%` and `_` are LIKE wildcards, so a search for "100%" would otherwise
  // match everything. Escaping them only works if the pattern also declares
  // an escape character — SQLite treats a backslash as an ordinary character
  // without the ESCAPE clause, which is why this uses raw sql rather than
  // Drizzle's `like()`.
  const term = `%${q.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
  const matches = (column: typeof note.title | typeof note.body) =>
    sql`${column} LIKE ${term} ESCAPE '\\'`;

  return db
    .select()
    .from(note)
    .where(
      and(
        ownedBy(userId),
        pinned ? eq(note.pinned, true) : undefined,
        q ? or(matches(note.title), matches(note.body)) : undefined,
      ),
    )
    .orderBy(desc(note.pinned), desc(note.updatedAt));
};

export async function listNotes(db: Db, user: Actor, filter?: Partial<NoteFilter>) {
  authorizeNote(user, "read");
  return queryNotes(db, user.id, filter);
}

export async function hasNotes(db: Db, user: Actor) {
  authorizeNote(user, "read");
  const [row] = await db.select({ id: note.id }).from(note).where(ownedBy(user.id)).limit(1);
  return !!row;
}

export async function getNoteForEdit(db: Db, user: Actor, id: number) {
  authorizeNote(user, "update");
  const [row] = await db
    .select()
    .from(note)
    .where(and(eq(note.id, id), ownedBy(user.id)));
  return row;
}

type NoteData = Pick<typeof note.$inferInsert, "title" | "body" | "pinned" | "accent">;
const fields = (data: NoteData) => ({
  title: data.title,
  body: data.body || null,
  pinned: data.pinned ?? false,
  accent: data.accent ?? "neutral",
  updatedAt: new Date().toISOString(),
});

/** Create a note owned by the signed-in user. */
export const createNote = async (db: Db, user: Actor, data: NoteData) => {
  authorizeNote(user, "create");
  const [row] = await db
    .insert(note)
    .values({ ...fields(data), userId: user.id })
    .returning();
  return row;
};

// Inline writes already return the owner's filtered grid, even without a separate read grant.
async function changeNote(
  db: Db,
  user: Actor,
  id: number,
  change: ReturnType<typeof fields> | { deletedAt: string },
  refresh?: NoteFilter,
) {
  const [changed] = await db
    .update(note)
    .set(change)
    .where(and(eq(note.id, id), ownedBy(user.id)))
    .returning({ id: note.id });
  if (!changed) return undefined;
  return { id: changed.id, notes: refresh ? await queryNotes(db, user.id, refresh) : undefined };
}

export async function updateNote(
  db: Db,
  user: Actor,
  id: number,
  data: NoteForm,
  refresh?: NoteFilter,
) {
  authorizeNote(user, "update");
  return changeNote(db, user, id, fields(data), refresh);
}

export async function deleteNote(db: Db, user: Actor, id: number, refresh?: NoteFilter) {
  authorizeNote(user, "delete");
  return changeNote(db, user, id, { deletedAt: new Date().toISOString() }, refresh);
}
