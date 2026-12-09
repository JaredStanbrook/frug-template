// worker/services/notes.service.ts
//
// EXAMPLE FEATURE — the notes queries, shared by the HTMX routes
// (worker/routes/notes.tsx) and the MCP tools (worker/mcp/tools/notes.ts), so
// both answer from the same `where` clause. Delete with the rest of notes.

import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import type { Variables } from "../types";
import { note, type NoteAccent } from "../schema/note.schema";

type Db = Variables["db"];

/** Scope every read to one owner and skip soft-deleted rows. */
export const ownedBy = (userId: string) => and(eq(note.userId, userId), isNull(note.deletedAt));

/** One owner's notes, pinned first, then most recently changed. */
export const listNotes = (db: Db, userId: string, { q = "", pinned = false } = {}) => {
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

/** Create a note owned by `userId`; returns the stored row. */
export const createNote = async (
  db: Db,
  userId: string,
  data: { title: string; body?: string | null; pinned?: boolean; accent?: NoteAccent },
) => {
  const [row] = await db
    .insert(note)
    .values({
      title: data.title,
      body: data.body || null,
      pinned: data.pinned ?? false,
      accent: data.accent ?? "neutral",
      userId,
      updatedAt: new Date().toISOString(),
    })
    .returning();
  return row;
};
