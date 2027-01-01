// worker/core/services/guest.service.ts
//
// People who use the site without an account. Off unless GUESTS_ENABLED is
// "true". A guest is a users row with a name and a mobile number and no
// email: the mobile is who they are. Site code makes one with
// `auth.createGuest()`, from its own form (a booking, a checkout).
//
// - One guest per mobile number. Coming back with the same number gets the
//   same guest, rather than another row.
// - Knowing a number is not enough to sign in as that guest: anyone can type
//   one. The way back in is the guest's link.
// - The link (/m/<token>, routes/guest.tsx) signs a guest back in. The site
//   sends it however it reaches people (`textGuestLink`, a receipt, the page
//   they finished on). With texts set up, the link also texts a code to the
//   guest's mobile, and only that code lets them in. It works until it expires, any number of times, and only
//   for a guest: once they make an account (/register), its links stop.

import { and, asc, eq, gt, inArray, isNull, lte } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";

import { users, verificationCodes } from "@server/schema/auth.schema";
import { hashToken, randomString } from "@server/lib/crypto";
import { phoneForms, sendText, type SmsEnv } from "./sms.service";

type Db = DrizzleD1Database<any>;

const GUEST_LINK_TTL = 90 * 86_400_000;
const TYPE = "guest_access";

/** A mobile number as stored: without spaces, brackets, dots or dashes. */
export const cleanPhone = (phone: string) => phone.replace(/[\s().-]/g, "");

/**
 * Whoever has this mobile number: a guest, an account, or nobody. An account
 * wins, so a guest never lands beside someone's own account.
 */
export const whoHasNumber = async (db: Db, phone: string, countryCode = "") => {
  const forms = phoneForms(phone, countryCode);
  const rows = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(and(inArray(users.phoneNumber, forms), eq(users.isActive, true)))
    .orderBy(asc(users.createdAt));
  const account = rows.find((r) => r.email);
  if (account) return { kind: "account" as const, id: account.id };
  return rows[0] ? { kind: "guest" as const, id: rows[0].id } : undefined;
};

/** A new link token for a guest. Stored as a hash: the token is as good as a password. */
export const issueGuestLink = async (db: Db, userId: string, now = new Date()) => {
  // Clear this guest's expired ones as we go.
  await db
    .delete(verificationCodes)
    .where(
      and(
        eq(verificationCodes.userId, userId),
        eq(verificationCodes.type, TYPE),
        lte(verificationCodes.expiresAt, now.toISOString()),
      ),
    );
  const token = randomString(32); // 128 bits, hex
  await db.insert(verificationCodes).values({
    userId,
    type: TYPE,
    code: await hashToken(token),
    expiresAt: new Date(now.getTime() + GUEST_LINK_TTL).toISOString(),
    createdAt: now.toISOString(),
  });
  return token;
};

/** The link itself, going to `next` (a path on this site) once signed in. */
export const guestLinkUrl = (origin: string, token: string, next?: string) =>
  `${origin}/m/${token}${next ? `?next=${encodeURIComponent(next)}` : ""}`;

/** A guest's link, made now, to send them. `origin` is `c.var.app.origin`. */
export const guestLink = async (db: Db, origin: string, userId: string, next?: string) =>
  guestLinkUrl(origin, await issueGuestLink(db, userId), next);

/** The guest a live token belongs to; undefined once it expires or they have an account. */
export const guestForLink = async (db: Db, token: string, now = new Date()) => {
  if (!/^[0-9a-f]{32}$/.test(token)) return undefined;
  const [row] = await db
    .select({ id: users.id, phoneNumber: users.phoneNumber })
    .from(verificationCodes)
    .innerJoin(users, eq(users.id, verificationCodes.userId))
    .where(
      and(
        eq(verificationCodes.code, await hashToken(token)),
        eq(verificationCodes.type, TYPE),
        gt(verificationCodes.expiresAt, now.toISOString()),
        isNull(users.email),
        eq(users.isActive, true),
      ),
    );
  return row;
};

/** Ends every link a guest has: when they make an account, or an admin ends them. */
export const endGuestLinks = (db: Db, userId: string) =>
  db
    .delete(verificationCodes)
    .where(and(eq(verificationCodes.userId, userId), eq(verificationCodes.type, TYPE)));

/**
 * Text a guest their link. Returns false when it could not be sent (no
 * Twilio and not local development, or Twilio refused it).
 */
export const textGuestLink = async (
  db: Db,
  env: SmsEnv,
  site: { origin: string; name: string },
  guest: { id: string; phoneNumber: string },
  next?: string,
) => {
  const link = await guestLink(db, site.origin, guest.id, next);
  return sendText(env, { to: guest.phoneNumber, body: `Your link for ${site.name}: ${link}` });
};

/** Whether this guest was given a link in the last ten minutes, so one isn't texted again. */
export const linkedRecently = async (db: Db, userId: string, now = new Date()) => {
  const [recent] = await db
    .select({ id: verificationCodes.id })
    .from(verificationCodes)
    .where(
      and(
        eq(verificationCodes.userId, userId),
        eq(verificationCodes.type, TYPE),
        gt(verificationCodes.createdAt, new Date(now.getTime() - 10 * 60_000).toISOString()),
      ),
    );
  return !!recent;
};
