import { expect, it } from "vitest";
import { getTableColumns } from "drizzle-orm";
import * as auth from "../worker/core/schema/auth.schema";
import { sessions, sessionsRelations } from "../worker/core/schema/session.schema";

it("uses the deployed session columns in auth validation and relations", () => {
  expect(Object.keys(auth.selectSessionSchema.shape)).toEqual(
    Object.keys(getTableColumns(sessions)),
  );
  expect(auth.sessionsRelations).toBe(sessionsRelations);
  expect(
    auth.insertSessionSchema.safeParse({ userId: "one", expiresAt: "2028-01-01T00:00:00Z" })
      .success,
  ).toBe(true);
});
