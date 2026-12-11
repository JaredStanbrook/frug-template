/**
 * One-time codes: six digits, sent by text or email, for signing in, a
 * second step, confirming a mobile number, and a guest's link. Stored hashed
 * in verification_codes; five minutes, one use, at most one a minute per
 * person and purpose, and gone after CODE_TRIES wrong guesses.
 */

import { and, eq, gt, sql } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";

import { verificationCodes } from "@server/schema/auth.schema";
import { hashToken } from "@server/lib/crypto";

type Db = DrizzleD1Database<any>;

export type CodePurpose =
  | "sms_login"
  | "email_login"
  | "sms_2fa"
  | "phone_verify"
  | "guest_code"
  | "recovery_sms"
  | "reauth";

export const CODE_TTL = 5 * 60_000;
/** One code a minute, so nobody can flood a phone with texts. */
const CODE_COOLDOWN = 60_000;
export const CODE_TRIES = 5;

/** A new code, replacing any earlier one. Null if one went out in the last minute. */
export const issuePhoneCode = async (
  db: Db,
  userId: string,
  purpose: CodePurpose,
  now = new Date(),
) => {
  const [recent] = await db
    .select({ id: verificationCodes.id })
    .from(verificationCodes)
    .where(
      and(
        eq(verificationCodes.userId, userId),
        eq(verificationCodes.type, purpose),
        gt(verificationCodes.createdAt, new Date(now.getTime() - CODE_COOLDOWN).toISOString()),
      ),
    );
  if (recent) return null;
  await db
    .delete(verificationCodes)
    .where(and(eq(verificationCodes.userId, userId), eq(verificationCodes.type, purpose)));
  const [n] = crypto.getRandomValues(new Uint32Array(1));
  const code = String(n % 1_000_000).padStart(6, "0");
  await db.insert(verificationCodes).values({
    userId,
    type: purpose,
    code: await hashToken(code),
    expiresAt: new Date(now.getTime() + CODE_TTL).toISOString(),
    createdAt: now.toISOString(),
  });
  return code;
};

/**
 * Checks a code. Right: spent, so it works once. Wrong: one try used, and
 * after CODE_TRIES the code is gone ("used-up").
 */
export const checkPhoneCode = async (
  db: Db,
  userId: string,
  purpose: CodePurpose,
  code: string,
  /** `keep`: a right code is checked but not spent (a second factor is still to come). */
  opts: { keep?: boolean; now?: Date } = {},
) => {
  const now = opts.now ?? new Date();
  const [row] = await db
    .select()
    .from(verificationCodes)
    .where(
      and(
        eq(verificationCodes.userId, userId),
        eq(verificationCodes.type, purpose),
        gt(verificationCodes.expiresAt, now.toISOString()),
      ),
    );
  if (!row) return "expired" as const;
  const typed = code.replace(/\s/g, "");
  if (/^\d{6}$/.test(typed) && row.code === (await hashToken(typed))) {
    if (!opts.keep) await db.delete(verificationCodes).where(eq(verificationCodes.id, row.id));
    return "ok" as const;
  }
  const [tried] = await db
    .update(verificationCodes)
    .set({ attempts: sql`${verificationCodes.attempts} + 1` })
    .where(eq(verificationCodes.id, row.id))
    .returning({ attempts: verificationCodes.attempts });
  if ((tried?.attempts ?? CODE_TRIES) >= CODE_TRIES) {
    await db.delete(verificationCodes).where(eq(verificationCodes.id, row.id));
    return "used-up" as const;
  }
  return "wrong" as const;
};

/** What to tell someone whose code did not work. */
export const codeProblem = (result: "expired" | "used-up" | "wrong") =>
  result === "wrong"
    ? "That code isn't right. Check the text and try again."
    : result === "used-up"
      ? `That's ${CODE_TRIES} wrong tries, so that code has stopped working. Ask for a new one.`
      : "That code has expired. Ask for a new one.";
