import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";

import { users } from "../worker/core/schema/auth.schema";
import { sessions } from "../worker/core/schema/session.schema";
import { createRealDb } from "./utils/realDb";

/**
 * The real-database helper itself. A join whose tables share a column name
 * (`id`, `created_at`) read back as objects keeps only one of them, so the
 * other table's field silently took its value, and a test of any joined
 * query was checking the wrong numbers.
 *
 * It joins tables every site keeps (users and sessions), so it still runs
 * once the Notes example is deleted.
 */
describe("createRealDb", () => {
  it("keeps both tables' columns in a join, even when their names match", async () => {
    const { db } = createRealDb();
    const at = "2026-01-01T00:00:00.000Z";
    await db.insert(users).values({ id: "user-1", email: "a@example.com", updatedAt: at });
    await db
      .insert(sessions)
      .values({ id: "session-7", userId: "user-1", expiresAt: at, lastSeenAt: at });

    const [row] = await db
      .select({ session: sessions, owner: users })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId));

    expect(row.session.id).toBe("session-7");
    expect(row.owner.id).toBe("user-1");
  });
});
