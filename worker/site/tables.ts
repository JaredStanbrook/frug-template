import type { SQLiteTable } from "drizzle-orm/sqlite-core";
// frugal:example:start
import { note } from "./schema";
// frugal:example:end

export const siteTables: Record<string, SQLiteTable> = {
  // frugal:example:start
  note,
  // frugal:example:end
  // The admin inspector exposes all rows of registered tables.
};
