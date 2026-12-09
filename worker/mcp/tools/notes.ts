// EXAMPLE FEATURE — MCP tools for notes. Delete with the rest of notes.
import { z } from "zod";
import { insertNoteSchema, noteFilterSchema, selectNoteSchema } from "@server/schema/note.schema";
import { AccessControl } from "@server/services/access.service";
import { createNote, listNotes } from "@server/services/notes.service";
import { defineTool } from "./define";

const access = new AccessControl();
const user = (p: { userId: string; roles: string[]; permissions: string[] }) => ({
  id: p.userId,
  roles: p.roles,
  permissions: p.permissions,
});

export const listNotesTool = defineTool({
  name: "list_notes",
  title: "List notes",
  description: "Your notes, pinned first. Optionally filter by text or to pinned notes only.",
  scope: "notes:read",
  permission: "notes.read",
  inputSchema: z.object({
    q: noteFilterSchema.shape.q,
    pinnedOnly: selectNoteSchema.shape.pinned.optional(),
  }),
  outputSchema: z.object({ notes: z.array(selectNoteSchema) }),
  run: async ({ q, pinnedOnly }, { db, props }) => {
    access.authorize(user(props), "notes", "read");
    return { notes: await listNotes(db, props.userId, { q, pinned: pinnedOnly ?? false }) };
  },
});

export const createNoteTool = defineTool({
  name: "create_note",
  title: "Create a note",
  description: "Create a note owned by you.",
  scope: "notes:write",
  permission: "notes.create",
  inputSchema: insertNoteSchema.pick({ title: true, body: true, pinned: true, accent: true }),
  outputSchema: selectNoteSchema,
  run: async (data, { db, props }) => {
    access.authorize(user(props), "notes", "create");
    return createNote(db, props.userId, data);
  },
});
