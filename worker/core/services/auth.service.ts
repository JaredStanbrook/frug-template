// worker/core/services/auth.service.ts
import { eq, and, gt, desc, isNull, inArray, asc, like } from "drizzle-orm";
import { verify } from "hono/jwt";
import { z } from "zod";
import {
  users,
  credentials,
  authLogs,
  verificationCodes,
  updateUserProfileSchema,
  changePasswordRequestSchema,
  changePinRequestSchema,
} from "../schema/auth.schema";
import type { RegisterUser, InsertUser, InsertAuthLog, SafeUser } from "../schema/auth.schema";
import { hashPassword, verifyPassword, randomString, needsRehash, hashToken } from "../lib/crypto";
import { summariseUserAgent } from "./analytics.service";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type RegistrationResponseJSON,
  type AuthenticationResponseJSON,
  type AuthenticatorTransport,
} from "@simplewebauthn/server";
import { isoBase64URL, isoUint8Array } from "@simplewebauthn/server/helpers";
import type { AuthConfig, SecondFactor } from "../config/auth.config";
import { userRoles } from "../schema/roles.schema";
import { sessions, userDevices } from "../schema/session.schema";
import type { SessionSummary } from "../schema/session.schema";
import { RoleService } from "./roles.service";
import type { Context } from "hono";
import { sign } from "hono/jwt";
import { setCookie, deleteCookie, getCookie } from "hono/cookie";
import * as OTPAuth from "otpauth";
import { emailFlowsAvailable, escapeHtml, linkEmail, sendEmail } from "./email.service";
import {
  cleanPhone,
  endGuestLinks,
  linkedRecently,
  textGuestLink,
  whoHasNumber,
} from "./guest.service";
import { phoneEnding, phoneForms, sendText, textFlowsAvailable } from "./sms.service";
import { CODE_TTL, checkPhoneCode, codeProblem, issuePhoneCode } from "./otp.service";

/**
 * Signing algorithm for the session JWT. `sign` defaults to HS256; `verify`
 * takes it explicitly, so keep both reading from this constant — a mismatch
 * silently rejects every session.
 */
const JWT_ALG = "HS256" as const;

/**
 * Session timestamps: ISO-8601, with milliseconds.
 *
 * Deliberately not SQLite's `current_timestamp`, which resolves to the second.
 * Sessions opened within the same second would then sort arbitrarily against
 * each other, and `enforceSessionLimit` decides which ones to end by that
 * order — so signing in on a third device could sign you out of the wrong one.
 * Every session row written here sets these explicitly, so they are all the
 * same shape and genuinely comparable.
 */
const sessionNow = () => new Date().toISOString();

/**
 * One-time links sent by email, stored hashed in `verification_codes` by
 * type. A reset link is short-lived because it is a password equivalent; a
 * confirmation link only proves a mailbox, so it can wait in an inbox a day.
 */
/**
 * "password_reset_phone": a reset link sent after the person has already
 * proved the confirmed mobile, so the reset page doesn't ask for it again.
 */
type LinkTokenType = "password_reset" | "password_reset_phone" | "email_verify";
const RESET_TYPES: LinkTokenType[] = ["password_reset", "password_reset_phone"];
const RESET_LINK_TTL = 60 * 60 * 1000;
const VERIFY_LINK_TTL = 24 * 60 * 60 * 1000;
/** At most one link of each type per account per minute. See `issueLinkToken`. */
const LINK_COOLDOWN = 60 * 1000;

const CHALLENGE_PREFIX = "challenge:";
const CHALLENGE_TTL = 300; // 5 minutes

/**
 * A well-formed hash that no password matches, verified against when the
 * account does not exist.
 *
 * Without it, an unknown identifier returns immediately while a known one
 * pays for a 100,000-iteration PBKDF2 — a timing difference large enough to
 * read over the network, which turns the login form into an oracle for
 * "is this person a user here". The error message is identical either way;
 * this makes the clock match the message.
 */
const ABSENT_USER_HASH = "AAAAAAAAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

/** Every passkey sign-in failure the visitor could learn from says only this. */
/**
 * Sign-in methods that prove two factors: a passkey with user verification
 * (possession plus biometric or device PIN), or something you know or can
 * read (a password, PIN or emailed code) plus an authenticator code or a
 * security key. A texted code is never one of the two (a number can be moved
 * to another SIM), and a trusted device skipped its second step. Anything
 * else, including a session from before methods were recorded, is
 * single-factor. MCP authorization requires one of these.
 */
export const TWO_FACTOR_METHODS: ReadonlySet<string> = new Set([
  "passkey",
  ...["password", "pin", "email", "passkey-unverified"].flatMap((p) => [
    `${p}+totp`,
    `${p}+security_key`,
  ]),
]);

/** Thrown when a sign-in needs its second step; `factors` are the ways it can take. */
export class SecondFactorRequired extends Error {
  constructor(readonly factors: SecondFactor[]) {
    super("SECOND_FACTOR_REQUIRED");
  }
}

/** How long a sign-in, or proving it again, lets a session change sign-in settings. */
export const REAUTH_WINDOW = 5 * 60_000;
export type ReauthMethod = "password" | "passkey" | "totp" | "email" | "sms";

/** Names the sign-in waiting for its second step (Auth.holdForSecondFactor). */
const PENDING_COOKIE = "mfa_pending";
/** This browser's id, for trusted devices and new-device emails (user_devices). */
const DEVICE_COOKIE = "device_id";

const PASSKEY_SIGN_IN_FAILED =
  "Could not sign in with a passkey for that email. Check it, or sign in another way.";

export class Auth {
  private db: any;
  private kv: KVNamespace;
  private authConfig: AuthConfig;
  private isMethodEnabled: (method: string) => boolean;
  private c: Context;
  private roleService: RoleService;

  public user: SafeUser | null = null;
  public session: {
    id: string;
    authMethod?: string | null;
    /** When this session was signed in, or last reauthenticated (ISO). */
    verifiedAt?: string;
  } | null = null;

  /**
   * How the current request signed in, set by the login and registration
   * methods and written to the session row by `createSession`.
   */
  private signInMethod: string | null = null;

  constructor(
    c: Context,
    db: any,
    kv: KVNamespace,
    authConfig: AuthConfig,
    isMethodEnabled: (method: string) => boolean,
  ) {
    this.c = c;
    this.db = db;
    this.kv = kv;
    this.authConfig = authConfig;
    this.isMethodEnabled = isMethodEnabled;
    this.roleService = new RoleService(db, authConfig);
  }

  // ==========================================
  // HELPERS
  // ==========================================

  /**
   * Extracts IP and UserAgent from the Hono Context.
   * Supports Cloudflare Workers specific headers.
   */
  private getContextDetails() {
    const ipAddress =
      this.c.req.header("cf-connecting-ip") || this.c.req.header("x-forwarded-for") || "unknown";
    const userAgent = this.c.req.header("user-agent") || "unknown";
    return { ipAddress, userAgent };
  }

  /**
   * Centralized check to see if a specific email is allowed to register.
   * Throws an error if the ALLOWED_EMAIL env var is set and the email doesn't match.
   */
  private validateRegistrationEligibility(email: string) {
    // Access the parsed array from your config object
    const allowedList = this.authConfig.security.allowedEmails;

    // If the list is empty, we assume registration is open to everyone
    if (!allowedList || allowedList.length === 0) {
      return;
    }

    // Check if the email exists in the list (Case Insensitive)
    const isAllowed = allowedList.some(
      (allowedEmail) => allowedEmail.toLowerCase() === email.toLowerCase(),
    );

    if (!isAllowed) {
      console.warn(`Blocked registration attempt for: ${email}`);
      throw new Error("Registration is currently invite-only.");
    }
  }
  /**
   * Whether anyone may register right now.
   *
   * Always true unless SINGLE_ACCOUNT is on. Then the site has exactly one
   * owner: sign-up is open only while no account exists, and only to
   * BOOTSTRAP_ADMIN_EMAIL — so the one account that can ever be created is the
   * admin. Without the email check, whoever found the site first after a
   * deploy would take the only account, and as a plain user with no way to
   * make anyone an admin.
   */
  async isRegistrationOpen(): Promise<boolean> {
    if (!this.authConfig.security.singleAccount) return true;
    if (!(this.c.env.BOOTSTRAP_ADMIN_EMAIL || "").trim()) return false;
    const [anyone] = await this.db.select({ id: users.id }).from(users).limit(1);
    return !anyone;
  }

  /** Throws unless `email` may register now. Every sign-up path calls this. */
  private async assertRegistrationOpen(email: string) {
    if (!(await this.isRegistrationOpen())) {
      throw new Error("Sign-up is closed on this site.");
    }
    if (!this.authConfig.security.singleAccount) return;

    const owner = (this.c.env.BOOTSTRAP_ADMIN_EMAIL || "").trim().toLowerCase();
    if (email.trim().toLowerCase() !== owner) {
      // Same message as closed: the form must not confirm which address owns the site.
      console.warn(`Blocked single-account registration for: ${email}`);
      throw new Error("Sign-up is closed on this site.");
    }
  }

  /**
   * The one place an email address is turned into the form we store and
   * compare. Lowercased and trimmed.
   *
   * SQLite compares text case-sensitively, so skipping this anywhere brings
   * back a bug that is very hard to report: registering as `Jared@example.com`
   * and later signing in as `jared@example.com` gives "Invalid credentials",
   * and the unique index lets both addresses exist as separate accounts.
   */
  private normaliseEmail<T extends string | null | undefined>(email: T): T {
    return (typeof email === "string" ? email.trim().toLowerCase() : email) as T;
  }

  /**
   * Check a new password against the configured policy.
   *
   * `authConfig.password` was parsed from the environment and read by nothing:
   * the only check anywhere was a hard-coded `min(8)` in the zod schema, so
   * PASSWORD_MIN_LENGTH and the rest were settings that silently did nothing.
   * Every path that sets a password now comes through here.
   */
  private assertPasswordPolicy(password: string) {
    const policy = this.authConfig.password;
    if (!policy) return;

    const problems: string[] = [];
    if (password.length < policy.minLength) {
      problems.push(`be at least ${policy.minLength} characters`);
    }
    if (policy.requireUppercase && !/[A-Z]/.test(password))
      problems.push("include a capital letter");
    if (policy.requireLowercase && !/[a-z]/.test(password))
      problems.push("include a lowercase letter");
    if (policy.requireNumbers && !/[0-9]/.test(password)) problems.push("include a number");
    if (policy.requireSpecialChars && !/[^A-Za-z0-9]/.test(password)) {
      problems.push("include a symbol");
    }

    if (problems.length > 0) {
      // Say all of it at once. Revealing one rule at a time turns choosing a
      // password into a guessing game against an invisible checklist.
      throw new Error(`Password must ${problems.join(", ")}.`);
    }
  }

  private getTotpObject(secret: string, label: string = "User") {
    return new OTPAuth.TOTP({
      issuer: this.authConfig.totp?.issuer,
      label: label,
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(secret),
    });
  }
  verifyTotpCode(secret: string | null | undefined, code: string): boolean {
    if (!secret || !code) return false;

    const totp = this.getTotpObject(secret);

    const delta = totp.validate({ token: code, window: 1 });

    return delta !== null;
  }
  /**
   * Strip secrets from a raw `users` row and hydrate roles + permissions.
   *
   * Every path that hands a user back to a caller — a login response, a
   * session lookup, `this.user` — goes through here. The raw row carries
   * `passwordHash`, `pin` and `totpSecret`; returning it directly leaks
   * credentials to the client, so never skip this on the way out.
   */
  private async toSafeUser(user: any): Promise<SafeUser> {
    // One call, one concurrent query pair — see RoleService.getRolesAndPermissions.
    const { roles, permissions } = await this.roleService.getRolesAndPermissions(user.id);
    return this.safeUserFrom(user, roles, permissions);
  }

  private safeUserFrom(user: any, roles: string[], permissions: Set<string>): SafeUser {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      totpEnabled: user.totpEnabled,
      sms2faEnabled: user.sms2faEnabled,
      isActive: user.isActive,
      emailVerified: user.emailVerified,
      phoneNumber: user.phoneNumber,
      phoneVerified: user.phoneVerified,
      failedLoginAttempts: user.failedLoginAttempts,
      lockedUntil: user.lockedUntil,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      roles,
      permissions: Array.from(permissions),
    };
  }

  /**
   * First-run admin bootstrap, so a new site never needs a terminal.
   *
   * `admin` is listed in ROLES_RESTRICTED and cannot be self-assigned at
   * registration, which leaves a chicken-and-egg problem: someone has to
   * create the first admin. Rather than require a CLI, set
   * BOOTSTRAP_ADMIN_EMAIL and register normally — that one account is
   * promoted on sign-up.
   *
   * Three conditions, all required, keep this from being a back door:
   *   1. BOOTSTRAP_ADMIN_EMAIL is set to a non-empty value.
   *   2. The registering email matches it exactly (case-insensitive).
   *   3. NO admin exists yet.
   *
   * Condition 3 means the mechanism disarms itself permanently the moment it
   * succeeds. Leaving the var set afterwards is harmless, but clearing it is
   * still good hygiene.
   */
  private async resolveBootstrapRole(email: string | undefined | null, fallback: string) {
    const configured = (this.c.env.BOOTSTRAP_ADMIN_EMAIL || "").trim();
    if (!configured || !email) return fallback;
    if (configured.toLowerCase() !== email.trim().toLowerCase()) return fallback;

    const [existingAdmin] = await this.db
      .select({ id: userRoles.id })
      .from(userRoles)
      .where(eq(userRoles.role, "admin"))
      .limit(1);

    if (existingAdmin) {
      console.warn(
        "BOOTSTRAP_ADMIN_EMAIL is set but an admin already exists — ignoring. " +
          "Clear the variable; it can no longer take effect.",
      );
      return fallback;
    }

    console.log(`Bootstrapping first admin for ${email}.`);
    return "admin";
  }

  // ==========================================
  // SESSION MANAGEMENT
  // ==========================================

  async validateSession(token: string) {
    // JWT verification errors can include the raw cookie value.
    const payload = await verify(token, this.authConfig.security.jwtSecret, JWT_ALG).catch(
      () => null,
    );
    if (!payload) return { user: null };

    try {
      const userId = payload.sub as string;
      const sessionId = payload.jti as string | undefined;

      // 2. The session row decides whether it is still live. A signature alone
      //    cannot be taken back: before this table existed, signing out only
      //    deleted the cookie, so a token copied beforehand kept working for
      //    as long as it had left to run.
      if (!sessionId) return { user: null };

      // 3. Everything else this needs, in one round trip. The user id is in
      //    the verified token, so the user, roles and permissions do not have
      //    to wait for the session row: issued one after another these were
      //    four D1 hops ahead of every signed-in page, and each hop is a trip
      //    to wherever the database lives. Safe to batch because none of the
      //    four joins: drizzle reads D1 batch rows by column name, so a join
      //    with a repeated column name must not go in a batch.
      const [[session], [user], activeRoles, directPerms] = await this.db.batch([
        this.db.select().from(sessions).where(eq(sessions.id, sessionId)).limit(1),
        this.db.select().from(users).where(eq(users.id, userId)).limit(1),
        this.roleService.activeRolesQuery(userId),
        this.roleService.directPermissionsQuery(userId),
      ]);

      if (!session || session.userId !== userId) return { user: null };
      if (session.revokedAt) return { user: null };
      if (new Date(session.expiresAt) <= new Date()) return { user: null };
      if (!user) return { user: null };

      // Deactivating an account has to end the sessions it already has, or it
      // only stops the next sign-in.
      if (!user.isActive) return { user: null };

      // Bookkeeping the response does not depend on: written after it is sent.
      this.afterResponse(this.touchSession(session));

      const { roles, permissions } = this.roleService.resolve(activeRoles, directPerms);
      const safeUser = this.safeUserFrom(user, roles, permissions);
      this.user = safeUser;
      this.session = {
        id: session.id,
        authMethod: session.authMethod,
        verifiedAt: session.reauthAt ?? session.createdAt,
      };

      return { user: safeUser };
    } catch {
      console.error("Could not load the session from storage.");
      return { user: null, storageUnavailable: true };
    }
  }

  /**
   * Let a write finish after the response has gone, via `waitUntil`. Outside
   * a Worker request (tests, scripts) there is no execution context, so it is
   * awaited inline instead; either way a failure is logged, never thrown at a
   * request that has already been answered.
   */
  afterResponse(work: Promise<unknown>) {
    const logged = work.catch((e) => console.error("Deferred write failed", e));
    try {
      this.c.executionCtx.waitUntil(logged);
    } catch {
      // No execution context: the promise still runs; nothing waits on it.
    }
  }

  /**
   * Record that the session was used, and extend it if it is near the end.
   *
   * `lastSeenAt` is written at most once a minute. It is only there so the
   * "signed in on these devices" list can say something useful, and a write on
   * every request would cost more than the information is worth.
   *
   * The renewal is what makes `session.duration` and `renewalThreshold` mean
   * something: an active session slides forward rather than logging the user
   * out mid-task, while one that is genuinely idle still reaches its expiry
   * and stops.
   */
  private async touchSession(session: { id: string; expiresAt: string; lastSeenAt: string }) {
    const now = Date.now();
    const update: Record<string, string> = {};

    if (now - new Date(session.lastSeenAt).getTime() > 60_000) {
      update.lastSeenAt = sessionNow();
    }

    const remaining = new Date(session.expiresAt).getTime() - now;
    if (remaining < this.authConfig.session.renewalThreshold) {
      update.expiresAt = new Date(now + this.authConfig.session.duration).toISOString();
    }

    if (Object.keys(update).length === 0) return;
    await this.db.update(sessions).set(update).where(eq(sessions.id, session.id));
  }

  /**
   * Open a session: one row, and a cookie naming it.
   */
  async createSession(user: { id: string; roles: string[] }) {
    const secret = this.authConfig.security.jwtSecret;
    const expiresIn = this.authConfig.security.jwtExpiry;
    const { ipAddress, userAgent } = this.getContextDetails();

    // The row's expiry is the one that counts, so it governs the cookie too.
    const duration = Math.min(this.authConfig.session.duration, expiresIn * 1000);
    const expiresAt = new Date(Date.now() + duration).toISOString();

    const [session] = await this.db
      .insert(sessions)
      .values({
        userId: user.id,
        expiresAt,
        ipAddress,
        userAgent,
        authMethod: this.signInMethod,
        createdAt: sessionNow(),
        lastSeenAt: sessionNow(),
      })
      .returning();

    await this.enforceSessionLimit(user.id, session.id);
    await this.recordDevice(user.id);

    const payload = {
      sub: user.id,
      // Named, so the token can be traced to a row and that row revoked. The
      // `role` claim below is informational only — roles are read from the
      // database on every request, never from here.
      jti: session.id,
      role: user.roles,
      exp: Math.floor(Date.now() / 1000) + Math.floor(duration / 1000),
    };

    const token = await sign(payload, secret, JWT_ALG);
    const isHttps =
      this.c.req.url.startsWith("https://") || this.c.req.header("x-forwarded-proto") === "https";

    setCookie(this.c, "auth_token", token, {
      httpOnly: true,
      secure: isHttps,
      // Lax, not Strict. Strict withholds the cookie on any cross-site
      // navigation, so following a link to the app from an email or a chat
      // lands the user on a signed-out page even though their session is
      // live — they sign in again, or conclude it is broken. Cross-site POSTs
      // are already refused by the origin check on the auth API.
      sameSite: "Lax",
      path: "/",
      maxAge: Math.floor(duration / 1000),
    });

    this.session = {
      id: session.id,
      authMethod: this.signInMethod,
      verifiedAt: new Date().toISOString(),
    };
    return { token, user, sessionId: session.id };
  }

  /**
   * Keep only the most recent `maxSessions` live sessions for a user.
   *
   * `session.maxSessions` has been in the config from the start and enforced
   * nowhere, so sessions accumulated for ever: every sign-in on every device
   * left another key under the mat, and the list of them was unbounded and
   * invisible.
   */
  private async enforceSessionLimit(userId: string, keepSessionId: string) {
    const limit = this.authConfig.session.maxSessions;
    if (!limit || limit <= 0) return;

    const live = await this.db
      .select({ id: sessions.id })
      .from(sessions)
      .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)))
      .orderBy(desc(sessions.createdAt));

    const surplus = live.slice(limit).filter((s: { id: string }) => s.id !== keepSessionId);
    for (const stale of surplus) {
      await this.revokeSession(stale.id, "session_limit", userId);
    }
  }

  /** Revoke one session. Idempotent, and it never un-revokes an older one. */
  async revokeSession(sessionId: string, reason: string = "logout", userId?: string) {
    const changed = await this.db
      .update(sessions)
      .set({ revokedAt: new Date().toISOString(), revokedReason: reason })
      .where(
        and(
          eq(sessions.id, sessionId),
          isNull(sessions.revokedAt),
          userId === undefined ? undefined : eq(sessions.userId, userId),
        ),
      )
      .returning({ id: sessions.id });

    return changed.length > 0;
  }

  /**
   * Revoke every live session for a user, optionally sparing one.
   *
   * Used for "sign out everywhere", and after a password change or reset —
   * whoever learned the old password should not keep the access it bought
   * them, which is the entire reason the user changed it.
   */
  async revokeAllSessions(userId: string, opts: { except?: string; reason?: string } = {}) {
    const live = await this.db
      .select({ id: sessions.id })
      .from(sessions)
      .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));

    let revoked = 0;
    for (const session of live) {
      if (session.id === opts.except) continue;
      if (await this.revokeSession(session.id, opts.reason ?? "revoke_all", userId)) revoked++;
    }
    return revoked;
  }

  /** The user's live sessions, newest first, for a "where am I signed in" list. */
  async listSessions(userId: string): Promise<SessionSummary[]> {
    const rows = await this.db
      .select()
      .from(sessions)
      .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)))
      .orderBy(desc(sessions.lastSeenAt));

    const now = new Date();
    return rows
      .filter((row: any) => new Date(row.expiresAt) > now)
      .map((row: any) => ({
        id: row.id,
        createdAt: row.createdAt,
        lastSeenAt: row.lastSeenAt,
        expiresAt: row.expiresAt,
        ipAddress: row.ipAddress,
        userAgent: row.userAgent,
        current: row.id === this.session?.id,
      }));
  }

  async destroySession() {
    // Revoke the row first. Clearing the cookie alone leaves a working token
    // in the hands of anyone who copied it, which is precisely the thing
    // "sign out" is supposed to prevent.
    if (this.session?.id) {
      await this.revokeSession(this.session.id, "logout");
    }

    this.clearSessionCookie();
    this.session = null;
    this.user = null;
  }

  clearSessionCookie() {
    const isHttps =
      this.c.req.url.startsWith("https://") || this.c.req.header("x-forwarded-proto") === "https";
    deleteCookie(this.c, "auth_token", {
      path: "/",
      secure: isHttps,
    });
  }

  // ==========================================
  // CHALLENGE MANAGEMENT (passkey)
  // ==========================================

  async setChallenge(challenge: string): Promise<string> {
    const challengeId = randomString(32);
    const kvKey = `${CHALLENGE_PREFIX}${challengeId}`;
    await this.kv.put(kvKey, challenge, {
      expirationTtl: CHALLENGE_TTL,
    });
    return challengeId;
  }

  async getChallenge(challengeId: string): Promise<string | null> {
    const kvKey = `${CHALLENGE_PREFIX}${challengeId}`;
    const challenge = await this.kv.get(kvKey, "text");
    if (challenge) {
      await this.kv.delete(kvKey);
    }
    return challenge;
  }

  // ==========================================
  // LOGGING
  // ==========================================

  /**
   * Logs an authentication event.
   * Automatically populates IP and UserAgent from the request context.
   */
  async logAuthEvent(
    params: Omit<InsertAuthLog, "id" | "createdAt" | "ipAddress" | "userAgent">,
  ): Promise<void> {
    const { ipAddress, userAgent } = this.getContextDetails();

    await this.db.insert(authLogs).values({
      ...params,
      ipAddress,
      userAgent,
    });
  }

  // ==========================================
  // GUESTS (GUESTS_ENABLED; services/guest.service.ts says what a guest is)
  // ==========================================

  /**
   * Whether someone may use the site as a guest. Only with GUESTS_ENABLED,
   * and never on a single-account site or while every account must confirm an
   * email: a guest has no email to confirm, and the guards would hold them at
   * /verify-email.
   */
  async guestsAllowed(): Promise<boolean> {
    const { guests, singleAccount, requireEmailVerification } = this.authConfig.security;
    return (
      !!guests && !singleAccount && !requireEmailVerification && (await this.isRegistrationOpen())
    );
  }

  /**
   * The guest with this name and mobile number, for a site's own form.
   *
   * A new number makes a guest and signs them in for this browser's session.
   * A number that already has a guest returns that guest, so one person is one
   * row, but is NOT signed in: anyone can type a number, and signing them in
   * would show them that person's things. Their way back in is their link
   * (`guestLink()`). A number that belongs to an account is refused.
   *
   * No email, deliberately: a guest cannot collide with an account on the
   * unique email index, and nobody becomes a guest by knowing an address.
   */
  async createGuest(data: {
    displayName: string;
    phoneNumber: string;
  }): Promise<{ user: SafeUser; signedIn: boolean }> {
    if (!(await this.guestsAllowed())) {
      throw new Error("You need an account for this. Sign up, or sign in.");
    }
    const known = await whoHasNumber(this.db, data.phoneNumber, this.c.env.SMS_COUNTRY_CODE);
    if (known?.kind === "account") {
      throw new Error("There's an account with this mobile number. Sign in to carry on.");
    }
    if (known) {
      const [row] = await this.db.select().from(users).where(eq(users.id, known.id));
      return { user: await this.toSafeUser(row), signedIn: false };
    }

    const [row] = await this.db
      .insert(users)
      .values({
        displayName: data.displayName,
        phoneNumber: cleanPhone(data.phoneNumber),
        isActive: true,
        updatedAt: new Date().toISOString(),
      })
      .returning();
    await this.roleService.assignRole(row.id, this.authConfig.roles.default, undefined, undefined);
    const guest = await this.toSafeUser(row);
    await this.createSession(guest);
    await this.logAuthEvent({ userId: row.id, event: "registration", method: "guest" });
    this.user = guest;
    return { user: guest, signedIn: true };
  }

  /**
   * Refuses a sign-up with a guest's mobile number: a second account beside
   * the guest would split what they have. Their way is their link, then
   * "Create an account", which makes the guest itself the account.
   */
  private async refuseGuestNumber(phone: string | undefined) {
    if (!phone || !this.authConfig.security.guests) return;
    const known = await whoHasNumber(this.db, phone, this.c.env.SMS_COUNTRY_CODE);
    if (known?.kind !== "guest") return;
    // Sent, not signed in: anyone can type a number. Once in ten minutes, so
    // the form can't be used to flood someone's phone.
    if (textFlowsAvailable(this.c.env) && !(await linkedRecently(this.db, known.id))) {
      await textGuestLink(
        this.db,
        this.c.env,
        { origin: new URL(this.linkTo("/")).origin, name: this.siteName() },
        { id: known.id, phoneNumber: phone },
        "/register",
      );
    }
    throw new Error(
      textFlowsAvailable(this.c.env)
        ? "This mobile number is already used by a guest. We've texted it a link: open it and " +
            "choose Create an account there, so everything comes with you."
        : "This mobile number is already used by a guest. Open your guest link and choose " +
            "Create an account there, so everything comes with you.",
    );
  }

  /**
   * A signed-in guest makes their guest an account: an email and a password
   * on the same row, so everything they did comes with them. Their links stop
   * working; from now on they sign in like anyone else.
   */
  async upgradeGuest(rawEmail: string, password: string) {
    const guest = this.user;
    if (!guest || guest.email) throw new Error("Only a guest can be made into an account.");
    if (!this.isMethodEnabled("password")) {
      throw new Error("Accounts with a password aren't open here.");
    }

    const email = this.normaliseEmail(rawEmail);
    this.validateRegistrationEligibility(email);
    this.assertPasswordPolicy(password);
    const [taken] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email));
    if (taken) throw new Error("That email already has an account. Sign in with it instead.");

    const [row] = await this.db
      .update(users)
      .set({
        email,
        passwordHash: await hashPassword(password, this.authConfig.security.hashIterations),
        updatedAt: new Date().toISOString(),
      })
      .where(and(eq(users.id, guest.id), isNull(users.email)))
      .returning();
    if (!row) throw new Error("Only a guest can be made into an account.");

    await endGuestLinks(this.db, guest.id);
    await this.logAuthEvent({ userId: guest.id, event: "registration", method: "guest_upgrade" });
    this.afterResponse(this.sendEmailVerification(row));
    this.user = await this.toSafeUser(row);
    return this.user;
  }

  // ==========================================
  // REGISTRATION
  // ==========================================

  async register(data: RegisterUser) {
    const email = this.normaliseEmail(data.email);
    this.validateRegistrationEligibility(email);
    await this.assertRegistrationOpen(email);
    await this.refuseGuestNumber(data.phoneNumber);

    if (data.password && this.isMethodEnabled("password")) {
      this.assertPasswordPolicy(data.password);
    }

    let roleToAssign = this.authConfig.roles.default;

    if (data.role) {
      // Validation: Is this a known role?
      if (!this.authConfig.roles.available.includes(data.role)) {
        throw new Error("Invalid role requested.");
      }

      // Security: Is this a restricted role? (e.g., prevent self-registering as 'admin')
      const restricted = this.authConfig.roles.restricted || [];
      if (restricted.includes(data.role)) {
        console.warn(`Blocked attempt to self-register restricted role: ${data.role}`);
        throw new Error("You are not authorized to register with this role.");
      }

      roleToAssign = data.role;
    }
    const existingUser = await this.db.select().from(users).where(eq(users.email, email)).get();

    if (existingUser) throw new Error("Email already registered");

    const userData: InsertUser = {
      username: data.username,
      email,
      displayName: data.displayName,
      phoneNumber: data.phoneNumber,
    };

    const iterations = this.authConfig.security.hashIterations;

    if (data.password && this.isMethodEnabled("password")) {
      userData.passwordHash = await hashPassword(data.password, iterations);
    }

    if (data.pin && this.isMethodEnabled("pin")) {
      userData.pin = await hashPassword(data.pin, iterations);
    }

    const [newUser] = await this.db.insert(users).values(userData).returning();

    roleToAssign = await this.resolveBootstrapRole(newUser.email, roleToAssign);
    await this.roleService.assignRole(newUser.id, roleToAssign, undefined, undefined);

    const { roles, permissions } = await this.roleService.getRolesAndPermissions(newUser.id);

    const safeUser: SafeUser = {
      id: newUser.id,
      username: newUser.username,
      email: newUser.email,
      displayName: newUser.displayName,
      totpEnabled: newUser.totpEnabled,
      sms2faEnabled: newUser.sms2faEnabled,
      isActive: newUser.isActive,
      emailVerified: newUser.emailVerified,
      phoneNumber: newUser.phoneNumber,
      phoneVerified: newUser.phoneVerified,
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: null,
      createdAt: newUser.createdAt,
      updatedAt: newUser.updatedAt,

      roles: roles,
      permissions: Array.from(permissions),
    };
    this.signInMethod = data.password ? "password" : null;
    await this.logAuthEvent({
      userId: newUser.id,
      event: "registration",
      method: data.password ? "password" : "passkey",
      metadata: JSON.stringify({ assignedRole: roleToAssign }),
    });

    // Confirm the address, after the response: sign-up should not wait on mail.
    this.afterResponse(this.sendEmailVerification(newUser));
    this.user = safeUser;

    return {
      user: safeUser,
      requiresVerification: this.authConfig.security.requireEmailVerification,
    };
  }

  // ==========================================
  // FINISHING A SIGN-IN: THE SECOND STEP, TRUSTED AND NEW DEVICES
  // ==========================================
  //
  // Every way of signing in except a verified passkey ends in
  // `completeSignIn`. If the account has extra security turned on
  // (secondFactorsFor) and this device is not trusted, the sign-in is held:
  // a row in verification_codes ("mfa:<primary>", five minutes) named by an
  // httpOnly cookie, and SecondFactorRequired says which steps it can take.
  // The browser never holds the password while it waits.

  /** The extra steps this account can take after signing in with `primary`. */
  async secondFactorsFor(user: any, primary: string): Promise<SecondFactor[]> {
    const factors: SecondFactor[] = [];
    // What an account turned on always counts, even if the site has since
    // stopped offering it (AUTH_SECOND_FACTORS): turning a setting off must
    // not quietly weaken accounts that rely on it. A texted code still needs
    // texts to work, or the account could not finish signing in at all.
    if (user.totpEnabled && user.totpSecret) factors.push("totp");
    if (
      primary !== "sms" &&
      user.sms2faEnabled &&
      user.phoneVerified &&
      user.phoneNumber &&
      textFlowsAvailable(this.c.env)
    ) {
      factors.push("sms");
    }
    const [key] = await this.db
      .select({ id: credentials.id })
      .from(credentials)
      .where(and(eq(credentials.userId, user.id), eq(credentials.kind, "security_key")))
      .limit(1);
    if (key) factors.push("security_key");
    return factors;
  }

  /**
   * The end of every sign-in but a verified passkey: straight in, or held for
   * a second step. `totpCode` lets a client that already has the code send it
   * with the password, as before the second step had its own endpoint.
   */
  private async completeSignIn(
    user: any,
    primary: string,
    opts: { totpCode?: string; update?: Record<string, unknown> } = {},
  ) {
    const factors = await this.secondFactorsFor(user, primary);
    let method = primary;
    if (factors.length) {
      if (opts.totpCode && factors.includes("totp")) {
        // A wrong second factor is a failed login like any other: without the
        // counter, someone holding the password could guess six digits for ever.
        if (!this.verifyTotpCode(user.totpSecret, opts.totpCode)) {
          await this.handleFailedLogin(user.id, "totp");
          throw new Error("Invalid 2FA Code");
        }
        method = `${primary}+totp`;
      } else if (await this.isTrustedDevice(user.id)) {
        method = `${primary}+trusted`;
      } else {
        await this.holdForSecondFactor(user.id, primary);
        throw new SecondFactorRequired(factors);
      }
    }
    return this.finishSignIn(user, method, opts.update);
  }

  /** Signed in: the counters cleared, the event logged, `this.user` set. */
  private async finishSignIn(user: any, method: string, update: Record<string, unknown> = {}) {
    await this.db
      .update(users)
      .set({
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date().toISOString(),
        ...update,
      })
      .where(eq(users.id, user.id));
    this.signInMethod = method;
    await this.logAuthEvent({ userId: user.id, event: "login", method });
    const safeUser = await this.toSafeUser(user);
    this.user = safeUser;
    return { user: safeUser };
  }

  private async holdForSecondFactor(userId: string, primary: string) {
    const token = randomString(32);
    await this.db.insert(verificationCodes).values({
      userId,
      type: `mfa:${primary}`,
      code: await hashToken(token),
      expiresAt: new Date(Date.now() + CODE_TTL).toISOString(),
    });
    setCookie(this.c, PENDING_COOKIE, token, {
      httpOnly: true,
      secure: this.isHttps(),
      sameSite: "Lax",
      path: "/",
      maxAge: CODE_TTL / 1000,
    });
  }

  /** The sign-in waiting for its second step in this browser, if any. */
  private async pendingSignIn() {
    const token = getCookie(this.c, PENDING_COOKIE);
    if (!token) return null;
    const [row] = await this.db
      .select()
      .from(verificationCodes)
      .where(
        and(
          eq(verificationCodes.code, await hashToken(token)),
          like(verificationCodes.type, "mfa:%"),
          gt(verificationCodes.expiresAt, new Date().toISOString()),
        ),
      );
    if (!row?.userId) return null;
    const [user] = await this.db.select().from(users).where(eq(users.id, row.userId));
    if (!user?.isActive) return null;
    return { row, user, primary: row.type.slice("mfa:".length) };
  }

  private async requirePending(factor: SecondFactor) {
    const pending = await this.pendingSignIn();
    if (!pending) throw new Error("That took too long. Sign in again.");
    const { user, primary } = pending;
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      throw new Error("Account is temporarily locked");
    }
    if (!(await this.secondFactorsFor(user, primary)).includes(factor)) {
      throw new Error("That way isn't set up on your account. Choose another.");
    }
    return pending;
  }

  /** Text the second-step code to the account's confirmed mobile. */
  async sendSecondFactorSms() {
    const { user } = await this.requirePending("sms");
    const code = await issuePhoneCode(this.db, user.id, "sms_2fa");
    if (!code)
      throw new Error("A code went out less than a minute ago. Give it a moment to arrive.");
    const sent = await sendText(this.c.env, {
      to: user.phoneNumber,
      body: `Your ${this.siteName()} sign-in code is ${code}. It works for 5 minutes. Don't share it.`,
    });
    if (!sent) throw new Error("We couldn't text you a code just now. Try again in a minute.");
    return { ending: phoneEnding(user.phoneNumber) };
  }

  /** WebAuthn options for the second step: the account's security keys. */
  async securityKeyStepOptions() {
    const { user } = await this.requirePending("security_key");
    return this.assertionOptions(user.id, ["security_key"]);
  }

  /**
   * The second step. `proof` is a six-digit code for "totp" and "sms", or a
   * WebAuthn response and its challenge for "security_key". `remember`
   * trusts this device for TRUSTED_DEVICE_DAYS.
   */
  async verifySecondFactor(
    factor: SecondFactor,
    proof: { code?: string; response?: AuthenticationResponseJSON; challengeId?: string },
    remember = false,
  ) {
    const { row, user, primary } = await this.requirePending(factor);
    let ok = false;
    let problem = "That code isn't right. Check it and try again.";
    if (factor === "totp") {
      ok = this.verifyTotpCode(user.totpSecret, proof.code ?? "");
    } else if (factor === "sms") {
      const result = await checkPhoneCode(this.db, user.id, "sms_2fa", proof.code ?? "");
      ok = result === "ok";
      if (!ok) problem = codeProblem(result as "wrong" | "expired" | "used-up");
    } else if (proof.response && proof.challengeId) {
      ok = !!(await this.verifyAssertion(user.id, proof.response, proof.challengeId, [
        "security_key",
      ]).catch(() => null));
      problem = "That security key didn't work. Try again, or choose another way.";
    }
    if (!ok) {
      await this.handleFailedLogin(user.id, factor);
      throw new Error(problem);
    }

    await this.db.delete(verificationCodes).where(eq(verificationCodes.id, row.id));
    deleteCookie(this.c, PENDING_COOKIE, { path: "/" });
    if (remember) await this.trustDevice(user.id);
    return this.finishSignIn(user, `${primary}+${factor}`);
  }

  private isHttps() {
    return (
      this.c.req.url.startsWith("https://") || this.c.req.header("x-forwarded-proto") === "https"
    );
  }

  /** This browser's id (the `device_id` cookie), made on first use. */
  private async deviceHash() {
    let id = getCookie(this.c, DEVICE_COOKIE);
    if (!id || !/^[0-9a-f]{32}$/.test(id)) {
      id = randomString(32);
      setCookie(this.c, DEVICE_COOKIE, id, {
        httpOnly: true,
        secure: this.isHttps(),
        sameSite: "Lax",
        path: "/",
        maxAge: 400 * 86_400, // the longest a browser keeps a cookie
      });
    }
    return hashToken(id);
  }

  private async isTrustedDevice(userId: string) {
    if (!this.authConfig.trustedDeviceDays) return false;
    const id = getCookie(this.c, DEVICE_COOKIE);
    if (!id) return false;
    const [row] = await this.db
      .select({ id: userDevices.id })
      .from(userDevices)
      .where(
        and(
          eq(userDevices.userId, userId),
          eq(userDevices.deviceHash, await hashToken(id)),
          gt(userDevices.trustedUntil, new Date().toISOString()),
        ),
      );
    return !!row;
  }

  private async trustDevice(userId: string) {
    const days = this.authConfig.trustedDeviceDays;
    if (!days) return;
    const trustedUntil = new Date(Date.now() + days * 86_400_000).toISOString();
    await this.db
      .insert(userDevices)
      .values({
        userId,
        deviceHash: await this.deviceHash(),
        userAgent: this.getContextDetails().userAgent,
        trustedUntil,
      })
      .onConflictDoUpdate({
        target: [userDevices.userId, userDevices.deviceHash],
        set: { trustedUntil },
      });
    await this.logAuthEvent({ userId, event: "device_trusted" });
  }

  /** The devices this account trusts, newest first, for the profile. */
  async trustedDevices(userId: string) {
    const current = getCookie(this.c, DEVICE_COOKIE);
    const here = current ? await hashToken(current) : "";
    const rows = await this.db
      .select()
      .from(userDevices)
      .where(
        and(eq(userDevices.userId, userId), gt(userDevices.trustedUntil, new Date().toISOString())),
      )
      .orderBy(desc(userDevices.lastSeenAt));
    return rows.map((r: typeof userDevices.$inferSelect) => ({
      id: r.id,
      ...summariseUserAgent(r.userAgent ?? ""),
      trustedUntil: r.trustedUntil!,
      lastSeenAt: r.lastSeenAt,
      current: r.deviceHash === here,
    }));
  }

  /** Stop trusting one device (`id`), or every device (no id). */
  async forgetTrustedDevices(userId: string, id?: string) {
    const rows = await this.db
      .update(userDevices)
      .set({ trustedUntil: null })
      .where(
        and(
          eq(userDevices.userId, userId),
          gt(userDevices.trustedUntil, new Date().toISOString()),
          id ? eq(userDevices.id, id) : undefined,
        ),
      )
      .returning({ id: userDevices.id });
    if (rows.length) await this.logAuthEvent({ userId, event: "devices_forgotten" });
    return rows.length;
  }

  /**
   * Note the device a session opens on. A device new to an account that has
   * signed in before gets the owner an email: it is how they hear about a
   * sign-in that was not theirs.
   */
  private async recordDevice(userId: string) {
    const deviceHash = await this.deviceHash();
    const { userAgent } = this.getContextDetails();
    const now = new Date().toISOString();
    const [seen] = await this.db
      .update(userDevices)
      .set({ lastSeenAt: now, userAgent })
      .where(and(eq(userDevices.userId, userId), eq(userDevices.deviceHash, deviceHash)))
      .returning({ id: userDevices.id });
    if (seen) return;
    const [before] = await this.db
      .select({ id: userDevices.id })
      .from(userDevices)
      .where(eq(userDevices.userId, userId))
      .limit(1);
    await this.db
      .insert(userDevices)
      .values({ userId, deviceHash, userAgent, createdAt: now, lastSeenAt: now })
      .onConflictDoNothing();
    if (!before) return; // the account's first device: nothing to compare with
    await this.logAuthEvent({ userId, event: "new_device" });
    this.afterResponse(this.notifyNewDevice(userId, userAgent));
  }

  private async notifyNewDevice(userId: string, userAgent: string) {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId));
    if (!user?.email) return;
    const { device, browser, os } = summariseUserAgent(userAgent);
    const where = this.c.req.header("cf-ipcountry");
    const site = this.siteName();
    await sendEmail(
      this.c.env,
      linkEmail({
        to: user.email,
        subject: `New sign-in to your ${site} account`,
        intro:
          `Your ${site} account was just signed in to from ${browser} on ${os} (${device})` +
          `${where && where !== "XX" ? `, in ${where}` : ""}. If that was you, there's nothing to do.`,
        action: "Review your account",
        url: this.linkTo("/profile"),
        outro:
          "If it wasn't you, change your password and choose Sign out everywhere on your " +
          "profile straight away.",
      }),
    );
  }

  // ---------------------------------------------------------------------------
  // REAUTHENTICATION
  // Changing how an account signs in needs proof from the last few minutes:
  // the sign-in itself, or proving it again. A session left open on a shared
  // computer must not be enough to add a passkey or turn security off.
  // ---------------------------------------------------------------------------

  /** Signed in, or reauthenticated, within REAUTH_WINDOW. */
  recentlyVerified() {
    const at = this.session?.verifiedAt;
    return !!at && Date.now() - new Date(at).getTime() < REAUTH_WINDOW;
  }

  /**
   * How this account can prove it's them again. A texted or emailed code
   * only when it has nothing stronger: someone holding the phone or inbox
   * must not get round a password, passkey or authenticator.
   */
  async reauthMethods(): Promise<ReauthMethod[]> {
    if (!this.user) return [];
    const user = await this.db.select().from(users).where(eq(users.id, this.user.id)).get();
    if (!user) return [];
    const strong: ReauthMethod[] = [];
    if (user.passwordHash) strong.push("password");
    const [cred] = await this.db
      .select({ id: credentials.id })
      .from(credentials)
      .where(eq(credentials.userId, user.id))
      .limit(1);
    if (cred) strong.push("passkey");
    if (user.totpEnabled && user.totpSecret) strong.push("totp");
    if (strong.length) return strong;
    const weak: ReauthMethod[] = [];
    if (user.email && emailFlowsAvailable(this.c.env)) weak.push("email");
    if (user.phoneVerified && user.phoneNumber && textFlowsAvailable(this.c.env)) weak.push("sms");
    return weak;
  }

  private async requireReauthMethod(method: ReauthMethod) {
    if (!this.user || !this.session) throw new Error("Unauthorized");
    if (!(await this.reauthMethods()).includes(method)) {
      throw new Error("That way of confirming isn't available for this account.");
    }
    return this.db.select().from(users).where(eq(users.id, this.user.id)).get();
  }

  /** Email or text a code for reauthenticating, where the account may use one. */
  async sendReauthCode(via: "email" | "sms") {
    const user = await this.requireReauthMethod(via);
    const code = await issuePhoneCode(this.db, user.id, "reauth");
    if (!code)
      throw new Error("A code went out less than a minute ago. Give it a moment to arrive.");
    const site = this.siteName();
    const body = `Your ${site} code to confirm it's you is ${code}. It works for 5 minutes.`;
    const sent =
      via === "sms"
        ? await sendText(this.c.env, { to: user.phoneNumber, body: `${body} Don't share it.` })
        : await sendEmail(this.c.env, {
            to: user.email,
            subject: `Your ${site} code: ${code}`,
            text: `${body}\n\nIf you didn't ask for it, change your password.\n`,
            html: `<p>${escapeHtml(body)}</p><p>If you didn't ask for it, change your password.</p>`,
          });
    if (!sent) throw new Error("We couldn't send a code just now. Try again in a minute.");
    return via === "sms" ? { ending: phoneEnding(user.phoneNumber) } : { email: user.email };
  }

  /** WebAuthn options for reauthenticating with any passkey or security key. */
  async reauthOptions() {
    const user = await this.requireReauthMethod("passkey");
    return this.assertionOptions(user.id, ["passkey", "security_key"]);
  }

  /** Prove it's them again; this session then counts as fresh for REAUTH_WINDOW. */
  async reauthenticate(
    method: ReauthMethod,
    proof: {
      password?: string;
      code?: string;
      response?: AuthenticationResponseJSON;
      challengeId?: string;
    },
  ) {
    const user = await this.requireReauthMethod(method);
    let ok = false;
    if (method === "password") {
      ok = !!user.passwordHash && (await verifyPassword(proof.password ?? "", user.passwordHash));
    } else if (method === "totp") {
      ok = this.verifyTotpCode(user.totpSecret, proof.code ?? "");
    } else if (method === "passkey") {
      ok =
        !!proof.response &&
        !!proof.challengeId &&
        !!(await this.verifyAssertion(user.id, proof.response, proof.challengeId, [
          "passkey",
          "security_key",
        ]).catch(() => null));
    } else {
      ok = (await checkPhoneCode(this.db, user.id, "reauth", proof.code ?? "")) === "ok";
    }
    if (!ok) {
      // Counted like a failed sign-in, so a session can't guess a password.
      await this.handleFailedLogin(user.id, `reauth:${method}`);
      throw new Error("That didn't match. Try again.");
    }
    const now = new Date().toISOString();
    await this.db.update(sessions).set({ reauthAt: now }).where(eq(sessions.id, this.session!.id));
    this.session!.verifiedAt = now;
    await this.logAuthEvent({ userId: user.id, event: "reauthenticated", method });
    return { success: true };
  }

  /**
   * WebAuthn options listing this account's credentials of the given kinds.
   */
  private async assertionOptions(userId: string, kinds: Array<"passkey" | "security_key">) {
    const creds = await this.db
      .select()
      .from(credentials)
      .where(and(eq(credentials.userId, userId), inArray(credentials.kind, kinds)));
    if (!creds.length) throw new Error(PASSKEY_SIGN_IN_FAILED);
    const options = await generateAuthenticationOptions({
      rpID: this.c.env.RP_ID,
      allowCredentials: creds.map((cred: any) => ({
        id: cred.credentialId,
        transports: cred.transports ? (cred.transports as AuthenticatorTransport[]) : undefined,
      })),
      userVerification: "preferred",
    });
    const challengeId = await this.setChallenge(options.challenge);
    // The service requests no authentication extensions, so omit their binary input types on the wire.
    return { options: { ...options, extensions: undefined }, challengeId };
  }

  /**
   * Checks a WebAuthn response against one of this account's own credentials
   * of the given kinds, and moves its counter on. Throws if it isn't one.
   */
  private async verifyAssertion(
    userId: string,
    response: AuthenticationResponseJSON,
    challengeId: string,
    kinds: Array<"passkey" | "security_key">,
  ) {
    const expectedChallenge = await this.getChallenge(challengeId);
    if (!expectedChallenge) throw new Error("Login session expired. Please try again.");
    // The credential must be this account's own. Looked up by its id alone,
    // any valid one on the site (the attacker's own) would pass.
    const pass = await this.db
      .select()
      .from(credentials)
      .where(
        and(
          eq(credentials.credentialId, response.id),
          eq(credentials.userId, userId),
          inArray(credentials.kind, kinds),
        ),
      )
      .get();
    if (!pass) throw new Error(PASSKEY_SIGN_IN_FAILED);

    let verification;
    try {
      verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge,
        expectedOrigin: this.c.env.ORIGIN,
        expectedRPID: this.c.env.RP_ID,
        credential: {
          id: pass.credentialId,
          publicKey: isoBase64URL.toBuffer(pass.publicKey),
          counter: pass.counter,
          transports: pass.transports as AuthenticatorTransport[],
        },
      });
    } catch (error) {
      console.error(error);
      throw new Error("Verification calculation failed.");
    }
    if (!verification.verified) throw new Error("Verification failed.");

    await this.db
      .update(credentials)
      .set({
        counter: verification.authenticationInfo.newCounter,
        lastUsedAt: new Date().toISOString(),
      })
      .where(eq(credentials.id, pass.id));
    return { pass, userVerified: verification.authenticationInfo.userVerified };
  }

  // ==========================================
  // LOGIN METHODS
  // ==========================================

  private async handleFailedLogin(userId: string, method: string = "unknown") {
    const user = await this.db.select().from(users).where(eq(users.id, userId)).get();
    if (!user) return;

    const maxAttempts = this.authConfig.security.maxFailedAttempts || 5;
    const lockoutDuration = this.authConfig.security.lockoutDuration || 900000;

    // A lockout that has run its course clears the count with it. Otherwise the
    // counter stays at the maximum for ever after the first lockout, and every
    // single later typo re-locks the account for the full duration — the
    // second offence is punished harder than the first, which is not what a
    // "five attempts" policy says.
    const lockExpired = !!user.lockedUntil && new Date(user.lockedUntil) <= new Date();
    const attempts = (lockExpired ? 0 : user.failedLoginAttempts || 0) + 1;

    const updateData: any = { failedLoginAttempts: attempts, lockedUntil: null };

    if (attempts >= maxAttempts) {
      updateData.lockedUntil = new Date(Date.now() + lockoutDuration).toISOString();
    }

    await this.db.update(users).set(updateData).where(eq(users.id, userId));

    await this.logAuthEvent({ userId, event: "failed_login", method });
  }

  async loginWithPassword(identifier: string, password: string, totpCode?: string) {
    if (!this.isMethodEnabled("password"))
      throw new Error("Password authentication is not enabled");

    const user = await this.db
      .select()
      .from(users)
      .where(eq(users.email, this.normaliseEmail(identifier)))
      .get();

    if (!user) {
      // Spend the same time as a real verify — see ABSENT_USER_HASH.
      await verifyPassword(password, ABSENT_USER_HASH);
      throw new Error("Invalid credentials");
    }

    if (!user.isActive) throw new Error("Invalid credentials");

    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      throw new Error("Account is temporarily locked");
    }

    const isValid = await verifyPassword(password, user.passwordHash || "");

    if (!isValid) {
      await this.handleFailedLogin(user.id, "password");
      throw new Error("Invalid credentials");
    }

    // The only moment the plaintext is in hand, so the only free moment to
    // bring an old hash up to the current cost. Raising the iteration count
    // then upgrades accounts as their owners sign in, rather than needing a
    // password reset for everybody.
    const update: Record<string, unknown> = {};
    const iterations = this.authConfig.security.hashIterations;
    if (user.passwordHash && needsRehash(user.passwordHash, iterations)) {
      update.passwordHash = await hashPassword(password, iterations);
    }
    return this.completeSignIn(user, "password", { totpCode, update });
  }

  // ==========================================
  // TEXTS: CONFIRMING A MOBILE, SIGNING IN BY CODE (services/sms.service.ts)
  // ==========================================

  /** The users row that has confirmed this number, if any, other than `exceptId`. */
  private async confirmedOwnerOf(phone: string, exceptId?: string) {
    const rows = await this.db
      .select()
      .from(users)
      .where(
        and(
          inArray(users.phoneNumber, phoneForms(phone, this.c.env.SMS_COUNTRY_CODE)),
          eq(users.phoneVerified, true),
          eq(users.isActive, true),
        ),
      )
      .orderBy(asc(users.createdAt));
    return rows.find((r: { id: string }) => r.id !== exceptId);
  }

  /** Text the signed-in user a code that confirms their mobile number is theirs. */
  async sendPhoneVerification() {
    const user = this.user;
    if (!user) throw new Error("Unauthorized");
    if (!user.phoneNumber) throw new Error("Add a mobile number first.");
    if (user.phoneVerified) throw new Error("Your mobile number is already confirmed.");
    if (!textFlowsAvailable(this.c.env)) throw new Error("Texts aren't set up on this site.");
    if (await this.confirmedOwnerOf(user.phoneNumber, user.id)) {
      throw new Error("Another account has already confirmed this mobile number.");
    }
    const code = await issuePhoneCode(this.db, user.id, "phone_verify");
    if (!code)
      throw new Error("A code went out less than a minute ago. Give it a moment to arrive.");
    const sent = await sendText(this.c.env, {
      to: user.phoneNumber,
      body: `Your ${this.siteName()} code is ${code}. It confirms your mobile and works for 5 minutes. Don't share it.`,
    });
    if (!sent) throw new Error("We couldn't text you a code just now. Try again in a minute.");
    return { ending: phoneEnding(user.phoneNumber) };
  }

  /** The code from `sendPhoneVerification`: marks the number confirmed. */
  async verifyPhone(code: string) {
    const user = this.user;
    if (!user?.phoneNumber) throw new Error("Unauthorized");
    const result = await checkPhoneCode(this.db, user.id, "phone_verify", code);
    if (result !== "ok") throw new Error(codeProblem(result));
    // One confirmed owner per number, so a texted sign-in code opens one account.
    if (await this.confirmedOwnerOf(user.phoneNumber, user.id)) {
      throw new Error("Another account has already confirmed this mobile number.");
    }
    await this.db
      .update(users)
      .set({ phoneVerified: true, updatedAt: new Date().toISOString() })
      .where(eq(users.id, user.id));
    await this.logAuthEvent({ userId: user.id, event: "phone_verified", method: "sms" });
    this.user = { ...user, phoneVerified: true };
  }

  /**
   * Text a sign-in code to the account that has confirmed this number. Says
   * nothing either way: the form must not tell anyone whose number it is.
   */
  async sendSignInCode(phone: string) {
    if (!this.isMethodEnabled("sms")) throw new Error("Signing in by text is not enabled");
    if (!textFlowsAvailable(this.c.env)) throw new Error("Texts aren't set up on this site.");
    const user = await this.confirmedOwnerOf(phone);
    if (!user || (user.lockedUntil && new Date(user.lockedUntil) > new Date())) return;
    const code = await issuePhoneCode(this.db, user.id, "sms_login");
    if (!code) return;
    // After the response, so a known number answers no slower than an unknown one.
    this.afterResponse(
      sendText(this.c.env, {
        to: user.phoneNumber!,
        body: `Your ${this.siteName()} sign-in code is ${code}. It works for 5 minutes. Don't share it.`,
      }),
    );
  }

  /**
   * Sign in with a texted code. Extra security still applies: an account
   * with an authenticator app or security key is held for that step, and a
   * texted second step is never offered after a texted first one.
   */
  async loginWithSms(phone: string, code: string, totpCode?: string) {
    if (!this.isMethodEnabled("sms")) throw new Error("Signing in by text is not enabled");
    const user = await this.confirmedOwnerOf(phone);
    if (!user) throw new Error(codeProblem("wrong"));
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      throw new Error("Account is temporarily locked");
    }
    const result = await checkPhoneCode(this.db, user.id, "sms_login", code);
    if (result !== "ok") {
      await this.handleFailedLogin(user.id, "sms");
      throw new Error(codeProblem(result));
    }
    return this.completeSignIn(user, "sms", { totpCode });
  }

  /**
   * Email a sign-in code to an account's address. Says nothing either way:
   * the form must not tell anyone which addresses have accounts.
   */
  async sendEmailSignInCode(rawEmail: string) {
    if (!this.isMethodEnabled("email")) throw new Error("Signing in by email is not enabled");
    if (!emailFlowsAvailable(this.c.env)) throw new Error("Email isn't set up on this site.");
    const email = this.normaliseEmail(rawEmail);
    const user = await this.db.select().from(users).where(eq(users.email, email)).get();
    if (!user?.isActive || (user.lockedUntil && new Date(user.lockedUntil) > new Date())) return;
    const code = await issuePhoneCode(this.db, user.id, "email_login");
    if (!code) return;
    const site = this.siteName();
    // After the response, so a known address answers no slower than an unknown one.
    this.afterResponse(
      sendEmail(this.c.env, {
        to: email,
        subject: `Your ${site} sign-in code: ${code}`,
        text:
          `Your ${site} sign-in code is ${code}. It works for 5 minutes.\n\n` +
          "If you didn't ask for it, ignore this email: nobody can sign in without the code.\n",
        html:
          `<p>Your ${escapeHtml(site)} sign-in code is</p><p style="font-size:24px;` +
          `letter-spacing:4px"><strong>${code}</strong></p><p>It works for 5 minutes.</p>` +
          "<p>If you didn't ask for it, ignore this email: nobody can sign in without the code.</p>",
      }),
    );
  }

  /** Sign in with an emailed code. Reading it proves the address, so it is confirmed too. */
  async loginWithEmailCode(rawEmail: string, code: string, totpCode?: string) {
    if (!this.isMethodEnabled("email")) throw new Error("Signing in by email is not enabled");
    const email = this.normaliseEmail(rawEmail);
    const user = await this.db.select().from(users).where(eq(users.email, email)).get();
    if (!user?.isActive) throw new Error(codeProblem("wrong"));
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      throw new Error("Account is temporarily locked");
    }
    const result = await checkPhoneCode(this.db, user.id, "email_login", code);
    if (result !== "ok") {
      await this.handleFailedLogin(user.id, "email");
      throw new Error(codeProblem(result));
    }
    return this.completeSignIn(user, "email", { totpCode, update: { emailVerified: true } });
  }

  async loginWithPin(identifier: string, pin: string) {
    if (!this.isMethodEnabled("pin")) throw new Error("PIN authentication is not enabled");

    const user = await this.db
      .select()
      .from(users)
      .where(eq(users.email, this.normaliseEmail(identifier)))
      .get();

    if (!user || !user.pin) {
      await verifyPassword(pin, ABSENT_USER_HASH);
      throw new Error("Invalid credentials");
    }

    if (!user.isActive) throw new Error("Invalid credentials");

    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      throw new Error("Account is temporarily locked");
    }

    const isValid = await verifyPassword(pin, user.pin);

    if (!isValid) {
      await this.handleFailedLogin(user.id, "pin");
      throw new Error("Invalid credentials");
    }

    return this.completeSignIn(user, "pin");
  }

  // ==========================================
  // PROFILE MANAGEMENT
  // ==========================================

  async updateProfile(userId: string, data: z.infer<typeof updateUserProfileSchema>) {
    if (!this.user || this.user.id !== userId) throw new Error("Unauthorized");

    // Filter out undefined values to avoid overwriting with NULL if not intended
    const updateData: any = {};
    if (data.displayName !== undefined) updateData.displayName = data.displayName;
    // A new number is unconfirmed until its owner types the code texted to it.
    if (data.phoneNumber !== undefined && data.phoneNumber !== this.user.phoneNumber) {
      updateData.phoneNumber = data.phoneNumber ? cleanPhone(data.phoneNumber) : null;
      updateData.phoneVerified = false;
      // Codes would go to the new number, which nobody has confirmed.
      updateData.sms2faEnabled = false;
    }

    if (Object.keys(updateData).length === 0) return;

    await this.db
      .update(users)
      .set({
        ...updateData,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(users.id, userId));

    // Update the local user object so the response is immediate
    if (this.user) {
      this.user = { ...this.user, ...updateData };
    }
  }
  /**
   * Email a password reset link, if the address belongs to an active account.
   *
   * Says nothing either way. The route answers the same whether or not there
   * is an account, and runs this after the response (`afterResponse`), so the
   * time it takes does not tell a stranger either.
   */
  async requestPasswordReset(rawEmail: string) {
    if (!this.isMethodEnabled("password") || !emailFlowsAvailable(this.c.env)) return;

    const email = this.normaliseEmail(rawEmail);
    const user = await this.db.select().from(users).where(eq(users.email, email)).get();
    if (!user || !user.isActive) return;

    const token = await this.issueLinkToken(user.id, "password_reset", RESET_LINK_TTL);
    if (!token) return;

    await this.logAuthEvent({ userId: user.id, event: "password_reset_request", method: "email" });
    await this.emailResetLink(user.email!, token);
  }

  private async emailResetLink(to: string, token: string) {
    const site = this.siteName();
    await sendEmail(
      this.c.env,
      linkEmail({
        to,
        subject: `Reset your ${site} password`,
        intro:
          `Someone asked to reset the password for your ${site} account. If it was you, ` +
          "this link lets you choose a new one. It works once, within an hour.",
        action: "Choose a new password",
        url: this.linkTo(`/reset-password?token=${token}`),
        outro: "If it was not you, ignore this email. Your password has not changed.",
      }),
    );
  }

  // ---------------------------------------------------------------------------
  // RECOVERY
  // Every confirmed way in is checked: an emailed link, and a texted code too
  // where the account has a confirmed mobile, so one lost or stolen inbox or
  // phone is not enough. Extra security (authenticator, security key) is
  // still asked at the next sign-in: a reset changes the password only.
  // ---------------------------------------------------------------------------

  /**
   * What a reset link still needs: `phoneEnding` when a texted code must come
   * with it. Null when the link is no good.
   */
  async resetChecks(token: string) {
    const row = await this.peekLinkToken(token, RESET_TYPES);
    if (!row?.userId) return null;
    if (row.type === "password_reset_phone") return { user: row.userId };
    const user = await this.db.select().from(users).where(eq(users.id, row.userId)).get();
    if (!user) return null;
    const phone =
      user.phoneVerified && user.phoneNumber && textFlowsAvailable(this.c.env)
        ? phoneEnding(user.phoneNumber)
        : undefined;
    return { user: user.id, phoneEnding: phone, phoneNumber: user.phoneNumber as string };
  }

  /** Text the code a reset link needs (resetChecks says when). */
  async sendResetCode(token: string) {
    const checks = await this.resetChecks(token);
    if (!checks?.phoneEnding) throw new Error("This link doesn't need a texted code.");
    const code = await issuePhoneCode(this.db, checks.user, "recovery_sms");
    if (!code)
      throw new Error("A code went out less than a minute ago. Give it a moment to arrive.");
    const sent = await sendText(this.c.env, {
      to: checks.phoneNumber!,
      body: `Your ${this.siteName()} code to reset your password is ${code}. It works for 5 minutes. Don't share it.`,
    });
    if (!sent) throw new Error("We couldn't text you a code just now. Try again in a minute.");
    return checks.phoneEnding;
  }

  /**
   * Recovery that starts with the mobile: a texted code to a confirmed
   * number. Says nothing either way, like the email form.
   */
  async requestPhoneRecovery(phone: string) {
    if (!this.isMethodEnabled("password") || !textFlowsAvailable(this.c.env)) return;
    const user = await this.confirmedOwnerOf(phone);
    if (!user?.isActive) return;
    const code = await issuePhoneCode(this.db, user.id, "recovery_sms");
    if (!code) return;
    await this.logAuthEvent({ userId: user.id, event: "password_reset_request", method: "sms" });
    await sendText(this.c.env, {
      to: user.phoneNumber,
      body: `Your ${this.siteName()} code to reset your password is ${code}. It works for 5 minutes. Don't share it.`,
    });
  }

  /**
   * The texted code from requestPhoneRecovery. With email working, the reset
   * link then goes to the account's email (the second check) and this says
   * so; without, the link is returned to follow straight away.
   */
  async confirmPhoneRecovery(
    phone: string,
    code: string,
  ): Promise<{ emailed: true } | { token: string }> {
    if (!this.isMethodEnabled("password")) throw new Error("Passwords aren't used on this site.");
    const user = await this.confirmedOwnerOf(phone);
    if (!user?.isActive) throw new Error(codeProblem("wrong"));
    const result = await checkPhoneCode(this.db, user.id, "recovery_sms", code);
    if (result !== "ok") {
      await this.handleFailedLogin(user.id, "recovery_sms");
      throw new Error(codeProblem(result));
    }
    const emailing = !!user.email && emailFlowsAvailable(this.c.env);
    const token = await this.issueLinkToken(user.id, "password_reset_phone", RESET_LINK_TTL);
    if (!token) {
      if (emailing) return { emailed: true }; // one went out a moment ago
      throw new Error("A link was made less than a minute ago. Try again in a minute.");
    }
    if (!emailing) return { token };
    await this.emailResetLink(user.email!, token);
    return { emailed: true };
  }

  async resetPassword(token: string, newPassword: string, code?: string) {
    // Before the link is spent, so a password the policy refuses does not
    // cost the user their link.
    this.assertPasswordPolicy(newPassword);

    // The texted code first, also before the link is spent.
    const checks = await this.resetChecks(token);
    if (checks?.phoneEnding) {
      const result = await checkPhoneCode(this.db, checks.user, "recovery_sms", code ?? "");
      if (result !== "ok") throw new Error(codeProblem(result));
    }

    const spent = await this.consumeLinkToken(token, RESET_TYPES);
    if (!spent?.userId) {
      throw new Error(
        "This reset link is not valid: it may have expired or been used. Ask for a new one.",
      );
    }

    const newHash = await hashPassword(newPassword, this.authConfig.security.hashIterations);
    await this.db
      .update(users)
      .set({
        passwordHash: newHash,
        // The link proved the mailbox. And a reset is how somebody locked out
        // gets back in, so it ends the lockout as well.
        emailVerified: true,
        failedLoginAttempts: 0,
        lockedUntil: null,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(users.id, spent.userId));

    // A reset is the one case where every existing session should end without
    // exception: the person resetting is not necessarily the person signed in,
    // and that is the whole point of resetting.
    await this.revokeAllSessions(spent.userId, { reason: "password_reset" });
    await this.forgetTrustedDevices(spent.userId);

    await this.logAuthEvent({
      userId: spent.userId,
      event: "password_reset",
      method: checks?.phoneEnding ? "email+sms" : "link",
    });
    this.afterResponse(this.notifyPasswordReset(spent.userId));
    // The caller revokes what this service cannot reach (MCP grants in KV).
    return spent.userId;
  }

  /** Tell the owner, on every confirmed channel, that the password was reset. */
  private async notifyPasswordReset(userId: string) {
    const user = await this.db.select().from(users).where(eq(users.id, userId)).get();
    if (!user) return;
    const site = this.siteName();
    const message =
      `The password for your ${site} account was just reset, and every device was signed ` +
      "out. If that wasn't you, reset it again straight away.";
    if (user.email) {
      await sendEmail(this.c.env, {
        to: user.email,
        subject: `Your ${site} password was reset`,
        text: `${message}\n`,
        html: `<p>${escapeHtml(message)}</p>`,
      });
    }
    if (user.phoneVerified && user.phoneNumber) {
      await sendText(this.c.env, { to: user.phoneNumber, body: message });
    }
  }

  async changePassword(userId: string, data: z.infer<typeof changePasswordRequestSchema>) {
    if (!this.isMethodEnabled("password")) {
      throw new Error("Password authentication is disabled.");
    }

    // 1. Fetch the sensitive fields (passwordHash) which are usually excluded
    const user = await this.db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId))
      .get();

    if (!user || !user.passwordHash) {
      throw new Error("User has no password set or does not exist.");
    }

    // 2. Verify OLD password (Security Critical)
    const isMatch = await verifyPassword(data.currentPassword, user.passwordHash);
    if (!isMatch) {
      throw new Error("Current password is incorrect.");
    }

    this.assertPasswordPolicy(data.newPassword);

    // 3. Hash NEW password
    const newHash = await hashPassword(data.newPassword, this.authConfig.security.hashIterations);

    // 4. Update DB
    await this.db
      .update(users)
      .set({
        passwordHash: newHash,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(users.id, userId));

    // 5. End every other session. Someone changing their password usually
    //    believes the old one is known, and leaving the sessions it opened
    //    running gives whoever knows it continued access to the account. This
    //    session survives, so the user is not signed out of the tab they are
    //    standing in.
    await this.revokeAllSessions(userId, {
      except: this.session?.id,
      reason: "password_change",
    });
    // A trusted device skips the second step; whoever knew the old password
    // may have trusted theirs.
    await this.forgetTrustedDevices(userId);

    await this.logAuthEvent({ userId, event: "password_change", method: "password" });
  }

  async changePin(userId: string, data: z.infer<typeof changePinRequestSchema>) {
    if (!this.isMethodEnabled("pin")) {
      throw new Error("PIN authentication is disabled.");
    }

    const user = await this.db
      .select({ pin: users.pin })
      .from(users)
      .where(eq(users.id, userId))
      .get();

    if (!user || !user.pin) {
      throw new Error("User has no PIN set.");
    }

    const isMatch = await verifyPassword(data.currentPin, user.pin);
    if (!isMatch) {
      throw new Error("Current PIN is incorrect.");
    }

    const newHash = await hashPassword(data.newPin);

    await this.db
      .update(users)
      .set({
        pin: newHash,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(users.id, userId));

    await this.logAuthEvent({ userId, event: "pin_change", method: "pin" });
  }

  async deleteAccount(userId: string) {
    if (!this.user || this.user.id !== userId) throw new Error("Unauthorized");

    // 1. Delete from DB (Cascade will handle roles, sessions, credentials)
    await this.db.delete(users).where(eq(users.id, userId));

    // 2. Log the event (User is gone, but log remains)
    // Note: Since cascade might delete logs depending on your schema setup,
    // you might want to nullify the userId in logs instead of deleting them if you need audit trails.
    // For now, assuming standard delete:
    console.log(`User ${userId} deleted their account.`);
  }

  // ==========================================
  // TOTP MANAGEMENT
  // ==========================================

  async setupTotp() {
    if (!this.user) throw new Error("Unauthorized");
    if (!this.isMethodEnabled("totp")) throw new Error("TOTP is disabled");

    const secretObj = new OTPAuth.Secret({ size: 20 });
    const secret = secretObj.base32;

    const totp = this.getTotpObject(secret, this.user.email || "User");
    const otpauthUrl = totp.toString();

    return { secret, otpauthUrl };
  }

  async verifyAndEnableTotp(secret: string, code: string) {
    if (!this.user) throw new Error("Unauthorized");

    // 1. Validate using our shared helper
    const isValid = this.verifyTotpCode(secret, code);
    if (!isValid) throw new Error("Invalid TOTP code");

    // 2. Save to DB (Enable it)
    await this.db
      .update(users)
      .set({
        totpSecret: secret,
        totpEnabled: true, // Explicitly set enabled flag
      })
      .where(eq(users.id, this.user.id))
      .run();

    await this.logAuthEvent({
      userId: this.user.id,
      event: "totp_enabled",
    });

    return true;
  }

  async disableTotp() {
    if (!this.user) throw new Error("Unauthorized");

    await this.db
      .update(users)
      .set({
        totpSecret: null,
        totpEnabled: false,
      })
      .where(eq(users.id, this.user.id))
      .run();

    await this.logAuthEvent({
      userId: this.user.id,
      event: "totp_disabled",
      method: "totp",
    });
  }

  // ==========================================
  // PASSKEY: REGISTRATION
  // ==========================================

  // ==========================================
  // MORE WAYS TO SIGN IN, FOR AN ACCOUNT THAT HAS ONE
  // ==========================================
  //
  // Whichever way an account was made (password or passkey), it can add the
  // other: a passkey beside a password, a first password beside a passkey.
  // Only for an account with an email, which both ways sign in with.

  /** How an account can sign in now: has it a password, how many passkeys. Never the secrets. */
  async signInMethods(userId: string) {
    const [row] = await this.db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, userId));
    const passkeys = await this.db
      .select({ id: credentials.id })
      .from(credentials)
      .where(and(eq(credentials.userId, userId), eq(credentials.kind, "passkey")));
    return { password: Boolean(row?.passwordHash), passkeys: passkeys.length as number };
  }

  private accountForMethods() {
    if (!this.user) throw new Error("Unauthorized");
    if (!this.user.email)
      throw new Error("Add an email to your account first, then add ways to sign in.");
    return this.user as SafeUser & { email: string };
  }

  /**
   * Options for adding a passkey, or with `kind` "security_key" a security
   * key, to the signed-in account, excluding the ones it has. A security key
   * is any FIDO2 key (USB, NFC, Bluetooth) and is only ever a second step.
   */
  async generatePasskeyAddOptions(kind: "passkey" | "security_key" = "passkey") {
    this.assertKindEnabled(kind);
    const user = this.accountForMethods();
    const existing = await this.db
      .select({ credentialId: credentials.credentialId, transports: credentials.transports })
      .from(credentials)
      .where(eq(credentials.userId, user.id));

    const options = await generateRegistrationOptions({
      rpName: this.c.env.RP_NAME,
      rpID: this.c.env.RP_ID,
      userID: isoUint8Array.fromUTF8String(user.id),
      userName: user.email,
      userDisplayName: user.displayName || user.email,
      attestationType: "none",
      // A device that already holds one for this account is told so, not given two.
      excludeCredentials: existing.map((c: { credentialId: string; transports: unknown }) => ({
        id: c.credentialId,
        transports: (c.transports ?? []) as AuthenticatorTransport[],
      })),
      authenticatorSelection:
        kind === "security_key"
          ? // A key you carry, not this device's own passkey store.
            {
              authenticatorAttachment: "cross-platform",
              residentKey: "discouraged",
              userVerification: "discouraged",
            }
          : { residentKey: "preferred", userVerification: "preferred" },
    });
    const challengeId = await this.setChallenge(options.challenge);
    // SimpleWebAuthn adds credProps by default. It is the only registration extension we send.
    return {
      options: { ...options, extensions: { credProps: options.extensions?.credProps } },
      challengeId,
    };
  }

  private assertKindEnabled(kind: "passkey" | "security_key") {
    if (kind === "passkey" && !this.isMethodEnabled("passkey")) {
      throw new Error("Passkeys aren't turned on here.");
    }
    if (kind === "security_key" && !this.authConfig.secondFactors.has("security_key")) {
      throw new Error("Security keys aren't turned on here.");
    }
  }

  /** Saves a new passkey (or security key) on the signed-in account, once its device has made it. */
  async verifyPasskeyAdd(
    response: RegistrationResponseJSON,
    challengeId: string,
    kind: "passkey" | "security_key" = "passkey",
  ) {
    this.assertKindEnabled(kind);
    const user = this.accountForMethods();
    const expectedChallenge = await this.getChallenge(challengeId);
    if (!expectedChallenge) throw new Error("That took too long. Try adding the passkey again.");

    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response,
        expectedChallenge,
        expectedOrigin: this.c.env.ORIGIN,
        expectedRPID: this.c.env.RP_ID,
      });
    } catch (error) {
      console.error(error);
      throw new Error("Passkey verification failed validation.");
    }
    if (!verification.verified || !verification.registrationInfo) {
      throw new Error("Passkey could not be verified.");
    }
    const { credential } = verification.registrationInfo;
    const [taken] = await this.db
      .select({ id: credentials.id })
      .from(credentials)
      .where(eq(credentials.credentialId, credential.id));
    if (taken) throw new Error("That passkey is already saved.");

    await this.db.insert(credentials).values({
      userId: user.id,
      credentialId: credential.id,
      publicKey: isoBase64URL.fromBuffer(credential.publicKey),
      counter: credential.counter,
      transports: credential.transports || [],
      deviceName: kind === "security_key" ? "Security key" : "Passkey Authenticator",
      kind,
    });
    await this.logAuthEvent({
      userId: user.id,
      event: kind === "security_key" ? "security_key_added" : "passkey_added",
      method: kind,
      metadata: JSON.stringify({ credentialId: credential.id }),
    });
  }

  /** The account's security keys, for the profile. */
  async securityKeys(userId: string) {
    return this.db
      .select({
        id: credentials.id,
        createdAt: credentials.createdAt,
        lastUsedAt: credentials.lastUsedAt,
      })
      .from(credentials)
      .where(and(eq(credentials.userId, userId), eq(credentials.kind, "security_key")))
      .orderBy(asc(credentials.createdAt)) as Promise<
      { id: string; createdAt: string; lastUsedAt: string | null }[]
    >;
  }

  async removeSecurityKey(id: string) {
    if (!this.user) throw new Error("Unauthorized");
    const [gone] = await this.db
      .delete(credentials)
      .where(
        and(
          eq(credentials.id, id),
          eq(credentials.userId, this.user.id),
          eq(credentials.kind, "security_key"),
        ),
      )
      .returning({ id: credentials.id });
    if (!gone) throw new Error("That security key isn't on your account.");
    await this.logAuthEvent({ userId: this.user.id, event: "security_key_removed" });
  }

  /** A texted code as the second step. Needs a confirmed mobile. */
  async setSms2fa(enabled: boolean) {
    const user = this.user;
    if (!user) throw new Error("Unauthorized");
    if (enabled) {
      if (!this.authConfig.secondFactors.has("sms") || !textFlowsAvailable(this.c.env)) {
        throw new Error("Texted codes aren't turned on here.");
      }
      if (!user.phoneVerified) throw new Error("Confirm your mobile number first.");
    }
    await this.db
      .update(users)
      .set({ sms2faEnabled: enabled, updatedAt: new Date().toISOString() })
      .where(eq(users.id, user.id));
    await this.logAuthEvent({
      userId: user.id,
      event: enabled ? "sms_2fa_enabled" : "sms_2fa_disabled",
    });
    this.user = { ...user, sms2faEnabled: enabled };
  }

  /**
   * A first password, for an account made with a passkey. Changing one
   * needs the current password (changePassword); this is only for none.
   */
  async setPassword(newPassword: string) {
    if (!this.isMethodEnabled("password")) throw new Error("Passwords aren't turned on here.");
    const user = this.accountForMethods();
    this.assertPasswordPolicy(newPassword);
    const [set] = await this.db
      .update(users)
      .set({
        passwordHash: await hashPassword(newPassword, this.authConfig.security.hashIterations),
        updatedAt: new Date().toISOString(),
      })
      .where(and(eq(users.id, user.id), isNull(users.passwordHash)))
      .returning({ id: users.id });
    if (!set) throw new Error("You already have a password. Change it instead.");
    await this.logAuthEvent({ userId: user.id, event: "password_set", method: "password" });
  }

  async generatePasskeyRegistrationOptions(rawEmail: string, displayName?: string) {
    if (!this.isMethodEnabled("passkey")) throw new Error("Passkey registration is not enabled.");

    const email = this.normaliseEmail(rawEmail);
    this.validateRegistrationEligibility(email);
    await this.assertRegistrationOpen(email);

    const existingUser = await this.db.select().from(users).where(eq(users.email, email)).get();

    if (existingUser) throw new Error("Email already registered");

    const tempUserId = crypto.randomUUID();
    const options = await generateRegistrationOptions({
      rpName: this.c.env.RP_NAME,
      rpID: this.c.env.RP_ID,
      userID: isoUint8Array.fromUTF8String(tempUserId),
      userName: email,
      // What the phone or password manager shows when choosing a passkey.
      userDisplayName: displayName || email,
      attestationType: "none",
      excludeCredentials: [],
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "preferred",
      },
    });

    const challengeId = await this.setChallenge(options.challenge);
    return {
      options: { ...options, extensions: { credProps: options.extensions?.credProps } },
      challengeId,
    };
  }

  async verifyPasskeyRegistration(
    rawEmail: string,
    role: string | null | undefined,
    response: RegistrationResponseJSON,
    challengeId: string,
    displayName?: string,
  ) {
    const email = this.normaliseEmail(rawEmail);
    this.validateRegistrationEligibility(email);
    await this.assertRegistrationOpen(email);

    let roleToAssign = this.authConfig.roles.default;

    if (role) {
      // Validation: Is this a known role?
      if (!this.authConfig.roles.available.includes(role)) {
        throw new Error("Invalid role requested.");
      }

      // Security: Is this a restricted role? (e.g., prevent self-registering as 'admin')
      const restricted = this.authConfig.roles.restricted || [];
      if (restricted.includes(role)) {
        console.warn(`Blocked attempt to self-register restricted role: ${role}`);
        throw new Error("You are not authorized to register with this role.");
      }

      roleToAssign = role;
    }

    const expectedChallenge = await this.getChallenge(challengeId);
    if (!expectedChallenge) throw new Error("Registration session expired. Please try again.");

    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response,
        expectedChallenge,
        expectedOrigin: this.c.env.ORIGIN,
        expectedRPID: this.c.env.RP_ID,
      });
    } catch (error) {
      console.error(error);
      throw new Error("Passkey verification failed validation.");
    }

    if (!verification.verified || !verification.registrationInfo) {
      throw new Error("Passkey could not be verified.");
    }

    const { credential } = verification.registrationInfo;
    // A passkey is two factors only when the authenticator verified the
    // person (biometric or device PIN), not just that it was present.
    this.signInMethod = verification.registrationInfo.userVerified
      ? "passkey"
      : "passkey-unverified";

    const existingUser = await this.db.select().from(users).where(eq(users.email, email)).get();

    if (existingUser) throw new Error("Email already registered");

    const userData: InsertUser = {
      id: crypto.randomUUID(),
      email: email,
      displayName: displayName || null,
    };
    const [newUser] = await this.db.insert(users).values(userData).returning();

    roleToAssign = await this.resolveBootstrapRole(newUser.email, roleToAssign);
    await this.roleService.assignRole(newUser.id, roleToAssign, undefined, undefined);

    const { roles, permissions } = await this.roleService.getRolesAndPermissions(newUser.id);

    const safeUser: SafeUser = {
      id: newUser.id,
      username: newUser.username,
      email: newUser.email,
      displayName: newUser.displayName,
      totpEnabled: newUser.totpEnabled,
      sms2faEnabled: newUser.sms2faEnabled,
      isActive: newUser.isActive,
      emailVerified: newUser.emailVerified,
      phoneNumber: newUser.phoneNumber,
      phoneVerified: newUser.phoneVerified,
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: null,
      createdAt: newUser.createdAt,
      updatedAt: newUser.updatedAt,

      roles: roles,
      permissions: Array.from(permissions),
    };

    await this.db.insert(credentials).values({
      userId: newUser.id,
      credentialId: credential.id,
      publicKey: isoBase64URL.fromBuffer(credential.publicKey),
      counter: credential.counter,
      transports: credential.transports || [],
      deviceName: "Passkey Authenticator",
    });

    // Logging with specific metadata for passkeys
    await this.logAuthEvent({
      userId: newUser.id,
      event: "registration",
      method: "passkey",
      metadata: JSON.stringify({ credentialId: credential.id, assignedRole: roleToAssign }),
    });
    this.afterResponse(this.sendEmailVerification(newUser));
    this.user = safeUser;

    // The caller opens the session (createSession), as for every other method.
    return {
      user: safeUser,
      requiresVerification: this.authConfig.security.requireEmailVerification,
      verified: true,
    };
  }

  // ==========================================
  // PASSKEY: LOGIN
  // ==========================================

  async generatePasskeyLoginOptions(rawEmail: string) {
    if (!this.isMethodEnabled("passkey")) throw new Error("Passkey login is not enabled.");

    // One answer for an unknown email, an account with no passkey and a
    // deactivated one, as for a wrong password: anything more specific tells
    // a stranger which addresses have accounts here. Security keys are left
    // out: they are only ever a second step.
    const email = this.normaliseEmail(rawEmail);
    const user = await this.db.select().from(users).where(eq(users.email, email)).get();
    if (!user || !user.isActive) throw new Error(PASSKEY_SIGN_IN_FAILED);
    return this.assertionOptions(user.id, ["passkey"]);
  }

  async verifyPasskeyLogin(
    rawEmail: string,
    response: AuthenticationResponseJSON,
    challengeId: string,
  ) {
    const email = this.normaliseEmail(rawEmail);
    const user = await this.db.select().from(users).where(eq(users.email, email)).get();
    if (!user || !user.isActive) throw new Error(PASSKEY_SIGN_IN_FAILED);
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
      throw new Error("Account is temporarily locked");
    }

    const { pass, userVerified } = await this.verifyAssertion(user.id, response, challengeId, [
      "passkey",
    ]);
    await this.logAuthEvent({
      userId: user.id,
      event: "passkey_used",
      method: "passkey",
      metadata: JSON.stringify({ credentialId: pass.credentialId }),
    });

    // With the face, fingerprint or device PIN checked, a passkey is two
    // factors on its own. Without, it is only possession, and the account's
    // extra security applies as after a password.
    if (userVerified) return this.finishSignIn(user, "passkey");
    return this.completeSignIn(user, "passkey-unverified");
  }

  // ==========================================
  // EMAIL LINKS: CONFIRMATION AND RESET
  // ==========================================

  /** A display name for emails: APP_NAME, else the host links point at. */
  private siteName() {
    return this.c.env.APP_NAME || new URL(this.linkTo("/")).hostname;
  }

  /**
   * An absolute link for an email, on ORIGIN. Not on the request's Host
   * header: that is the sender's to choose, and a reset link pointed at their
   * host would hand them the token.
   */
  private linkTo(path: string) {
    return new URL(path, this.c.env.ORIGIN || new URL(this.c.req.url).origin).toString();
  }

  /**
   * Issue a one-time link token for an account, retiring any earlier one of
   * the same type, so only the newest link in the inbox works. Stored as a
   * hash: a token in the clear would be a password equivalent for anyone who
   * can read the table.
   *
   * Null when one was issued in the last minute. The per-IP limiter allows
   * twenty requests a minute, which is plenty to fill somebody else's inbox
   * from a form that takes any address; this is the per-account stop.
   */
  private async issueLinkToken(userId: string, type: LinkTokenType, ttl: number) {
    const recent = await this.db
      .select({ id: verificationCodes.id })
      .from(verificationCodes)
      .where(
        and(
          eq(verificationCodes.userId, userId),
          eq(verificationCodes.type, type),
          gt(verificationCodes.createdAt, new Date(Date.now() - LINK_COOLDOWN).toISOString()),
        ),
      )
      .get();
    if (recent) return null;

    await this.db
      .delete(verificationCodes)
      .where(and(eq(verificationCodes.userId, userId), eq(verificationCodes.type, type)));

    const token = randomString(32); // 128 bits, hex
    await this.db.insert(verificationCodes).values({
      userId,
      type,
      code: await hashToken(token),
      expiresAt: new Date(Date.now() + ttl).toISOString(),
      // ISO, like expiresAt, so the cooldown above compares like with like.
      createdAt: new Date().toISOString(),
    });
    return token;
  }

  /**
   * Spend a link token. The row is deleted in the same statement that finds
   * it, so a link works once even when two tabs race to use it.
   */
  private async consumeLinkToken(token: string, type: LinkTokenType | LinkTokenType[]) {
    const [row] = await this.db
      .delete(verificationCodes)
      .where(
        and(
          eq(verificationCodes.code, await hashToken(token)),
          inArray(verificationCodes.type, ([] as LinkTokenType[]).concat(type)),
          gt(verificationCodes.expiresAt, new Date().toISOString()),
        ),
      )
      .returning({ userId: verificationCodes.userId });
    return row as { userId: string | null } | undefined;
  }

  /** A live link token, left unspent: to see what it still needs. */
  private async peekLinkToken(token: string, types: LinkTokenType[]) {
    const [row] = await this.db
      .select({ userId: verificationCodes.userId, type: verificationCodes.type })
      .from(verificationCodes)
      .where(
        and(
          eq(verificationCodes.code, await hashToken(token)),
          inArray(verificationCodes.type, types),
          gt(verificationCodes.expiresAt, new Date().toISOString()),
        ),
      );
    return row as { userId: string | null; type: LinkTokenType } | undefined;
  }

  /**
   * Email a link that confirms the account's address. Sent on sign-up, and
   * again on request from /verify-email and the profile. Resolves to what
   * happened, so whoever asked can be told.
   */
  async sendEmailVerification(user: {
    id: string;
    email: string | null;
    emailVerified?: boolean | null;
  }): Promise<"sent" | "verified" | "too_soon" | "unavailable"> {
    if (user.emailVerified) return "verified";
    if (!user.email || !emailFlowsAvailable(this.c.env)) return "unavailable";

    const token = await this.issueLinkToken(user.id, "email_verify", VERIFY_LINK_TTL);
    if (!token) return "too_soon";

    const site = this.siteName();
    const sent = await sendEmail(
      this.c.env,
      linkEmail({
        to: user.email,
        subject: `Confirm your email for ${site}`,
        intro: `Confirm that ${user.email} is your address on ${site}. The link works once, within a day.`,
        action: "Confirm my email",
        url: this.linkTo(`/verify-email?token=${token}`),
        outro: `If you did not sign up to ${site}, ignore this email.`,
      }),
    );
    if (sent) {
      await this.logAuthEvent({
        userId: user.id,
        event: "email_verification_sent",
        method: "email",
      });
    }
    return sent ? "sent" : "unavailable";
  }

  /** Spend a confirmation link: the address it was sent to is confirmed. */
  async verifyEmail(token: string) {
    const spent = await this.consumeLinkToken(token, "email_verify");
    if (!spent?.userId) {
      throw new Error("This link is not valid: it may have expired or been used already.");
    }

    await this.db
      .update(users)
      .set({ emailVerified: true, updatedAt: new Date().toISOString() })
      .where(eq(users.id, spent.userId));
    if (this.user?.id === spent.userId) this.user = { ...this.user, emailVerified: true };

    await this.logAuthEvent({ userId: spent.userId, event: "email_verified", method: "email" });
    return { userId: spent.userId };
  }

  // ==========================================
  // AUTH LOGS
  // ==========================================

  async getAuthLogs(query?: {
    event?: string;
    method?: string;
    startDate?: string;
    limit?: number;
    offset?: number;
  }) {
    if (!this.user) {
      throw new Error("Not authenticated");
    }

    const conditions = [eq(authLogs.userId, this.user.id)];

    if (query?.event) {
      conditions.push(eq(authLogs.event, query.event));
    }

    if (query?.method) {
      conditions.push(eq(authLogs.method, query.method));
    }

    if (query?.startDate) {
      conditions.push(gt(authLogs.createdAt, query.startDate));
    }

    const logs = await this.db
      .select()
      .from(authLogs)
      .where(and(...conditions))
      .orderBy(desc(authLogs.createdAt))
      .limit(query?.limit || 50)
      .offset(query?.offset || 0);

    return logs;
  }
}
