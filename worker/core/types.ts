import type { SiteVars } from "../site/vars";
import { drizzle } from "drizzle-orm/d1";
import type { AppConfig } from "./config/app.config";
import type { AuthConfig } from "./config/auth.config";
import type { Auth } from "./services/auth.service";

/**
 * Plain-text `vars` and secrets from wrangler.jsonc / .dev.vars.
 *
 * Everything Cloudflare hands us is a string; parsing into typed config
 * happens once per request in `config.middleware.ts`. Site vars live in worker/site/vars.ts.
 */
export type Vars = SiteVars & {
  /** "production" | "staging" | whatever you name an env in wrangler.jsonc. */
  ENVIRONMENT: string;
  DEV_INSPECTOR?: string;
  APP_LOCALE: string;
  APP_CURRENCY: string;
  /** IANA zone that decides what "today" means, e.g. "Australia/Perth". */
  APP_TIMEZONE: string;
  ORIGIN: string;
  /** The MCP endpoint's canonical URL, ORIGIN + "/mcp". See worker/core/mcp/. */
  MCP_SERVER_URL: string;
  /** A Wrangler secret, never a var. Signs the session JWT. */
  JWT_SECRET: string;
  AUTH_METHODS: string;
  /** Extra security accounts can turn on: totp, sms, security_key. */
  AUTH_SECOND_FACTORS?: string;
  /** Days "trust this device" skips the second step; "0" turns it off. */
  TRUSTED_DEVICE_DAYS?: string;
  ROLES_AVAILABLE: string;
  ROLES_DEFAULT: string;
  ROLES_RESTRICTED: string;
  ROLES_INHERENT: string;
  PERMISSIONS_AVAILABLE: string;
  RP_NAME: string;
  RP_ID: string;
  /**
   * First-run admin bootstrap. When set, registering with this exact email
   * grants admin — but only while no admin exists yet. See
   * `Auth.resolveBootstrapRole`.
   */
  BOOTSTRAP_ADMIN_EMAIL: string;
  /** "true" closes sign-up for good once the owner's account exists. */
  SINGLE_ACCOUNT: string;
  /** "true" lets site code sign people in as guests (services/guest.service.ts). */
  GUESTS_ENABLED?: string;
  /**
   * The access gate: "off" (or unset) leaves the site open; "session" or
   * "link" locks it to visitors holding an invitation link from
   * /admin/access. See worker/core/services/access-gate.service.ts.
   */
  ACCESS_GATE?: string;
  /**
   * Comma-separated path prefixes the gate guards, e.g. "/reports,/beta".
   * Unset or empty: the whole site.
   */
  ACCESS_GATE_PATHS?: string;
  /**
   * The optional cookie categories the site uses, e.g.
   * "functional,performance". Unset: all three; empty: none, and no banner.
   * See worker/core/config/cookies.config.ts.
   */
  COOKIE_CATEGORIES?: string;
  /** Days analytics rows are kept. Unset: 395 (13 months). */
  ANALYTICS_RETENTION_DAYS?: string;
  /**
   * The address password reset and confirmation emails come from, on a domain
   * onboarded to Cloudflare Email Service. Empty: no email is sent. See
   * worker/core/services/email.service.ts.
   */
  EMAIL_FROM?: string;
  /** Twilio, for texts (services/sms.service.ts). Empty: no text is sent. */
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_FROM?: string;
  SMS_COUNTRY_CODE?: string;
  /** A Wrangler secret, never a var. */
  TWILIO_AUTH_TOKEN?: string;
};

/**
 * Cloudflare's edge rate limiter, declared under `ratelimits` in
 * wrangler.jsonc. Not part of the generated Env types in every Wrangler
 * version, so it is declared here.
 */
export interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export type Bindings = Vars & {
  /** Auth challenges, session metadata, short-lived caches. */
  KV: KVNamespace;
  /** MCP OAuth clients, grants and tokens (@cloudflare/workers-oauth-provider). */
  OAUTH_KV: KVNamespace;
  /** Primary database. Schema lives in worker/core/schema/, migrations in drizzle/. */
  DB: D1Database;
  /** Static client bundle produced by `vite build --mode client`. */
  ASSETS: Fetcher;
  /** Optional file storage. Remove here and in wrangler.jsonc if unused. */
  R2: R2Bucket;
  /**
   * Cloudflare Email Service (`send_email` in wrangler.jsonc). Optional: with
   * it or EMAIL_FROM missing, nothing is sent. See email.service.ts.
   */
  EMAIL?: SendEmail;
  /** Per-IP throttle on the auth API. See worker/core/routes/api/auth.ts. */
  RATE_LIMITER: RateLimiter;
  /**
   * This deployment's id, new on every deploy. Versions /static/main.css so
   * it can be cached for a year. See worker/core/lib/asset-version.ts.
   */
  CF_VERSION_METADATA: WorkerVersionMetadata;
};

export type Db = ReturnType<typeof drizzle>;
export type Actor = Pick<import("./schema/auth.schema").SafeUser, "id" | "roles" | "permissions">;

export type Variables = {
  db: Db;
  app: AppConfig;
  authConfig: AuthConfig;
  isMethodEnabled: (method: string) => boolean;
  auth: Auth;
  /** Set by the access gate once a visitor's invitation link checks out. */
  accessGranted?: boolean;
  /** The invitation behind `accessGranted`, e.g. to read who created it. */
  accessLink?: import("./schema/access.schema").SelectAccessLink;
  /** The starter kit serving this request, if any. See worker/core/kits.ts. */
  kit?: string;
};

export type AppEnv = {
  Bindings: Bindings;
  Variables: Variables;
};
