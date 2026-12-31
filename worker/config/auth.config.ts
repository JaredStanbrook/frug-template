// config/auth.config.ts

/**
 * Centralized authentication configuration
 * All auth behavior is driven by Cloudflare Workers environment bindings
 */

import { DEFAULT_PBKDF2_ITERATIONS, MAX_PBKDF2_ITERATIONS } from "../lib/crypto";
import { textFlowsAvailable } from "../services/sms.service";

export type AuthMethod = "passkey" | "password" | "pin" | "totp" | "email" | "sms";

/** Extra security after signing in: an authenticator app, a texted code, a security key. */
export type SecondFactor = "totp" | "sms" | "security_key";

/** The ways to sign in on their own (AUTH_METHODS). */
export const PRIMARY_METHODS = ["password", "passkey", "email", "sms", "pin"] as const;

export interface AuthConfig {
  /**
   * The ways to sign in (AUTH_METHODS), plus "totp" when the authenticator
   * app is offered as extra security, so `isMethodEnabled("totp")` still says
   * whether it is on.
   */
  methods: Set<AuthMethod>;
  /** Extra security an account can turn on (AUTH_SECOND_FACTORS). */
  secondFactors: Set<SecondFactor>;
  /** Days a ticked "trust this device" skips the second step; 0 turns it off. */
  trustedDeviceDays: number;
  session: {
    duration: number; // milliseconds
    renewalThreshold: number; // milliseconds before expiry to auto-renew
    maxSessions: number; // max concurrent sessions per user
  };
  security: {
    maxFailedAttempts: number;
    lockoutDuration: number; // milliseconds
    requireEmailVerification: boolean;
    requirePhoneVerification: boolean;
    allowedEmails: string[];
    /**
     * SINGLE_ACCOUNT: the site belongs to one person. Sign-up accepts only
     * BOOTSTRAP_ADMIN_EMAIL, and only while no account exists at all — after
     * that there is no way to register. See `Auth.isRegistrationOpen`.
     */
    singleAccount?: boolean;
    /**
     * GUESTS_ENABLED: people may use the site without an account, as a guest
     * (a name and a mobile number, no email). Off by default. See
     * `services/guest.service.ts`.
     */
    guests?: boolean;
    jwtSecret: string;
    jwtExpiry: number;
    /** PBKDF2 rounds for new password hashes — see DEFAULT_PBKDF2_ITERATIONS. */
    hashIterations: number;
  };
  password?: {
    minLength: number;
    requireUppercase: boolean;
    requireLowercase: boolean;
    requireNumbers: boolean;
    requireSpecialChars: boolean;
  };
  pin?: {
    length: number;
    numbersOnly: boolean;
  };
  totp?: {
    issuer: string;
    algorithm: "SHA1" | "SHA256" | "SHA512";
    digits: number;
    period: number;
  };
  passkey?: {
    rpName: string;
    rpId: string;
  };
  // RBAC Configuration
  roles: {
    available: readonly string[];
    default: string;
    restricted: readonly string[];
    inherent: Record<string, string[]>;
  };
  permissions: {
    available: readonly string[];
  };
}

/**
 * Parse environment variables from Cloudflare Workers env and build auth configuration
 */
export function parseAuthConfig(env: any): AuthConfig {
  // Parse AUTH_METHODS (comma-separated: "passkey,password,totp")
  const list = (v: string | undefined) =>
    (v ?? "")
      .split(",")
      .map((m: string) => m.trim())
      .filter(Boolean);
  const methods = new Set(list(env.AUTH_METHODS) as AuthMethod[]);
  // AUTH_SECOND_FACTORS is newer than AUTH_METHODS, where "totp" used to sit.
  // A site that never set it keeps the authenticator app it had.
  const secondFactors = new Set(
    (env.AUTH_SECOND_FACTORS === undefined
      ? methods.has("totp")
        ? ["totp"]
        : []
      : list(env.AUTH_SECOND_FACTORS)
    ).filter((f): f is SecondFactor => ["totp", "sms", "security_key"].includes(f)),
  );
  if (methods.has("totp")) secondFactors.add("totp");
  if (secondFactors.has("totp")) methods.add("totp");
  const trustedDays = parseInt(env.TRUSTED_DEVICE_DAYS ?? "30");
  const allowedEmailsEnv = env.ALLOWED_EMAILS || "";
  const allowedEmails = allowedEmailsEnv
    .split(",")
    .map((email: string) => email.trim())
    .filter((email: string) => email.length > 0);

  // Session configuration
  const sessionDuration = parseInt(env.SESSION_DURATION || "86400000"); // 24 hours default
  const sessionRenewalThreshold = parseInt(env.SESSION_RENEWAL_THRESHOLD || "3600000"); // 1 hour
  const maxSessions = parseInt(env.MAX_SESSIONS_PER_USER || "5");

  // Security configuration
  const maxFailedAttempts = parseInt(env.MAX_FAILED_LOGIN_ATTEMPTS || "5");
  const lockoutDuration = parseInt(env.LOCKOUT_DURATION || "900000"); // 15 minutes
  const requireEmailVerification = env.REQUIRE_EMAIL_VERIFICATION === "true";
  const requirePhoneVerification = env.REQUIRE_PHONE_VERIFICATION === "true";

  // RBAC Configuration Parsing
  // Default to a simple user/admin system if not configured
  const rolesAvailable = (env.ROLES_AVAILABLE || "admin,user")
    .split(",")
    .map((r: string) => r.trim());

  const roleDefault = env.ROLES_DEFAULT || "user";

  const rolesRestricted = (env.ROLES_RESTRICTED || "admin")
    .split(",")
    .map((r: string) => r.trim())
    .filter((r: string) => r.length > 0); // Remove empty strings if env var is empty

  const permissionsAvailable = (env.PERMISSIONS_AVAILABLE || "")
    .split(",")
    .map((p: string) => p.trim())
    .filter((p: string) => p.length > 0);
  const rolesInherentEnv = env.ROLES_INHERENT || "";
  const rolesInherent: Record<string, string[]> = {};
  if (rolesInherentEnv) {
    // Expected format: "user:blogs.read,blogs.create;editor:blogs.update.any,blogs.delete.any"
    const roleDefs = rolesInherentEnv.split(";");
    roleDefs.forEach((def: string) => {
      const [role, perms] = def.split(":");
      if (role && perms) {
        rolesInherent[role.trim()] = perms.split(",").map((p: string) => p.trim());
      }
    });
  }

  // frugal:example:start
  if (env.NOTES_USER_PERMISSIONS) {
    const grants = env.NOTES_USER_PERMISSIONS.split(",");
    permissionsAvailable.push(...grants, "notes.update.any", "notes.delete.any");
    rolesInherent.user = [...(rolesInherent.user ?? []), ...grants];
  }
  // frugal:example:end
  // Build final configuration object
  const config: AuthConfig = {
    methods,
    secondFactors,
    trustedDeviceDays: Number.isFinite(trustedDays) && trustedDays > 0 ? trustedDays : 0,
    session: {
      duration: sessionDuration,
      renewalThreshold: sessionRenewalThreshold,
      maxSessions,
    },
    security: {
      maxFailedAttempts,
      lockoutDuration,
      requireEmailVerification,
      requirePhoneVerification,
      allowedEmails,
      singleAccount: env.SINGLE_ACCOUNT === "true",
      guests: env.GUESTS_ENABLED === "true",
      // No fallback on purpose. A default here signs real sessions with a
      // value published in this template's source; `requireSecrets` stops the
      // app before an empty one can be used.
      jwtSecret: env.JWT_SECRET ?? "",
      jwtExpiry: parseInt(env.JWT_EXPIRY) || 7 * 24 * 60 * 60,
      hashIterations: parseHashIterations(env.PASSWORD_HASH_ITERATIONS),
    },
    roles: {
      available: rolesAvailable,
      default: roleDefault,
      restricted: rolesRestricted,
      inherent: rolesInherent,
    },
    permissions: {
      available: permissionsAvailable,
    },
  };

  // Password configuration (only if enabled).
  //
  // The defaults follow NIST SP 800-63B: length is the requirement that
  // matters, and composition rules are off unless asked for. Demanding an
  // uppercase, a digit and a symbol does not buy much entropy — it reliably
  // produces "Password1!" — while pushing people towards reuse and sticky
  // notes. A longer minimum is worth more than all four classes together.
  //
  // These defaults used to be `!== "false"`, so every rule was on and none of
  // them was enforced anywhere. Opt in by setting the variable to "true" if a
  // compliance checklist demands it.
  if (methods.has("password")) {
    config.password = {
      minLength: parseInt(env.PASSWORD_MIN_LENGTH || "12"),
      requireUppercase: env.PASSWORD_REQUIRE_UPPERCASE === "true",
      requireLowercase: env.PASSWORD_REQUIRE_LOWERCASE === "true",
      requireNumbers: env.PASSWORD_REQUIRE_NUMBERS === "true",
      requireSpecialChars: env.PASSWORD_REQUIRE_SPECIAL === "true",
    };
  }

  // PIN configuration (only if enabled)
  if (methods.has("pin")) {
    config.pin = {
      length: parseInt(env.PIN_LENGTH || "6"),
      numbersOnly: env.PIN_NUMBERS_ONLY !== "false",
    };
  }

  // TOTP configuration (only if enabled)
  if (methods.has("totp")) {
    config.totp = {
      issuer: env.TOTP_ISSUER || "MyApp",
      algorithm: (env.TOTP_ALGORITHM || "SHA1") as "SHA1" | "SHA256" | "SHA512",
      digits: parseInt(env.TOTP_DIGITS || "6"),
      period: parseInt(env.TOTP_PERIOD || "30"),
    };
  }

  // passkey configuration (only if enabled)
  if (methods.has("passkey")) {
    config.passkey = {
      rpName: env.RP_NAME || "MyApp",
      rpId: env.RP_ID || "localhost",
    };
  }

  return config;
}

/**
 * Helper functions to check enabled auth methods
 */
export function isMethodEnabled(config: AuthConfig, method: AuthMethod): boolean {
  return config.methods.has(method);
}

export function getEnabledMethods(config: AuthConfig): AuthMethod[] {
  return Array.from(config.methods);
}

export function requiresAnyMethod(config: AuthConfig, ...methods: AuthMethod[]): boolean {
  return methods.some((method) => config.methods.has(method));
}

/**
 * Validate that required environment variables are set
 */
export function validateAuthConfig(env: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const config = parseAuthConfig(env);

  if (!env.JWT_SECRET) {
    errors.push("JWT_SECRET must be set as a Secret on the Worker (see docs/deploy.md).");
  }

  // SESSION_DURATION is milliseconds, and the neighbouring JWT_EXPIRY is
  // seconds — so "86400" in the wrong box is a plausible-looking number that
  // expires every session 86 seconds after it opens. Nothing else can catch
  // that: it is a valid integer, and the app simply signs everybody out over
  // and over. A minute is far below any sane session and safely above any
  // millisecond value a person would choose on purpose.
  if (config.session.duration > 0 && config.session.duration < 60_000) {
    errors.push(
      `SESSION_DURATION is ${config.session.duration}ms (~${Math.round(
        config.session.duration / 1000,
      )}s), which signs users out almost immediately. It is in milliseconds — 86400000 is a day.`,
    );
  }

  if (config.session.renewalThreshold > config.session.duration) {
    errors.push(
      "SESSION_RENEWAL_THRESHOLD is longer than SESSION_DURATION, so every session renews on " +
        "first use and never expires.",
    );
  }

  // Method Validation
  if (config.methods.size === 0) {
    errors.push("At least one AUTH_METHOD must be specified");
  }

  if (config.methods.has("totp") && !env.TOTP_ISSUER) {
    errors.push("TOTP_ISSUER must be set when TOTP is enabled");
  }

  const emailConfigured = Boolean(env.EMAIL && env.EMAIL_FROM);
  if (config.methods.has("email") && !emailConfigured) {
    errors.push("Email auth needs the EMAIL send_email binding and EMAIL_FROM.");
  }

  // Every guarded page waits for a confirmed address, and the address can
  // only be confirmed by a link that cannot be sent: nobody gets in.
  if (config.security.requireEmailVerification && !emailConfigured) {
    errors.push(
      "REQUIRE_EMAIL_VERIFICATION is on but no email can be sent: add the EMAIL send_email " +
        "binding and set EMAIL_FROM (docs/deploy.md, Email), or nobody can confirm their address.",
    );
  }

  if (config.methods.has("sms") && !textFlowsAvailable(env)) {
    errors.push(
      "SMS sign-in needs Twilio: set TWILIO_ACCOUNT_SID, TWILIO_FROM and the " +
        "TWILIO_AUTH_TOKEN secret (docs/texting.md).",
    );
  }

  // RBAC Validation
  if (!config.roles.available.includes(config.roles.default)) {
    errors.push(
      `Configured default role '${config.roles.default}' is not listed in ROLES_AVAILABLE.`,
    );
  }

  config.roles.restricted.forEach((role) => {
    if (!config.roles.available.includes(role)) {
      errors.push(`Configured restricted role '${role}' is not listed in ROLES_AVAILABLE.`);
    }
  });

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * PASSWORD_HASH_ITERATIONS, held to what the Workers runtime can run. A value
 * over the limit is clamped with a warning rather than passed through: passed
 * through, every sign-up and sign-in fails with a PBKDF2 error.
 */
export function parseHashIterations(value: string | undefined): number {
  const parsed = parseInt(value ?? "");
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_PBKDF2_ITERATIONS;
  if (parsed > MAX_PBKDF2_ITERATIONS) {
    console.warn(
      `PASSWORD_HASH_ITERATIONS=${parsed} is above the Workers limit of ` +
        `${MAX_PBKDF2_ITERATIONS}; using ${MAX_PBKDF2_ITERATIONS}.`,
    );
    return MAX_PBKDF2_ITERATIONS;
  }
  return parsed;
}
