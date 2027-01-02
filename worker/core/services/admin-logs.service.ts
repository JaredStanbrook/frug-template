import { desc, eq } from "drizzle-orm";
import { authLogs, users } from "../schema/auth.schema";
import type { Db, Actor } from "../types";
import { adminId } from "./access.service";

export async function recentLogs(db: Db, actor: Actor) {
  adminId(actor);
  return db
    .select({
      log: authLogs,
      user: { displayName: users.displayName, email: users.email },
    })
    .from(authLogs)
    .leftJoin(users, eq(authLogs.userId, users.id))
    .orderBy(desc(authLogs.createdAt))
    .limit(200);
}
