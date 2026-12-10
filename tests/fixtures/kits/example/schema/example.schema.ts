import { sqliteTable, text } from "drizzle-orm/sqlite-core";

export const exampleItem = sqliteTable("example_item", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
});
