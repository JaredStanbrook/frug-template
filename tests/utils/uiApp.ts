import { Hono } from "hono";
import app from "../../worker/core/app";
import type { AppEnv } from "../../worker/core/types";
import type { AppConfig } from "../../worker/core/config/app.config";
import type { AuthConfig } from "../../worker/core/config/auth.config";
import { createFakeDb, createMockData } from "./fakeDb";
import { createMemoryKv } from "./memoryKv";
const createAppConfig = (): AppConfig => ({
  name: "Test App",
  tagline: "Testing",
  locale: "en-AU",
  currency: "AUD",
  timezone: "UTC",
  origin: "http://localhost:3000",
});

const createAuthConfig = (
  methods: string[] = ["password"],
  requireEmailVerification = false,
): AuthConfig => ({
  methods: new Set(methods as any),
  secondFactors: new Set(["totp"] as const),
  trustedDeviceDays: 30,
  session: { duration: 1000, renewalThreshold: 500, maxSessions: 5 },
  security: {
    maxFailedAttempts: 5,
    lockoutDuration: 300,
    requireEmailVerification,
    requirePhoneVerification: false,
    allowedEmails: [],
    jwtSecret: "test",
    jwtExpiry: 3600,
    hashIterations: 1000,
  },
  roles: {
    available: ["user", "admin"],
    default: "user",
    restricted: ["admin"],
    inherent: {},
  },
  permissions: { available: [] },
  password: {
    minLength: 8,
    requireUppercase: false,
    requireLowercase: false,
    requireNumbers: false,
    requireSpecialChars: false,
  },
});

/**
 * `methods` is worth varying: the auth pages hide their tab strip entirely
 * when only one method is enabled, so a single-method config never renders
 * roughly half of those screens.
 */
export const createTestApp = (
  user: any | null,
  methods?: string[],
  registrationOpen = true,
  requireEmailVerification = false,
  signIn = { password: true, passkeys: 0 },
  db: unknown = createFakeDb(createMockData()),
) => {
  const wrapper = new Hono<AppEnv>();
  wrapper.use("*", async (c, next) => {
    c.set("db", db as AppEnv["Variables"]["db"]);
    c.set("app", createAppConfig());
    c.set("authConfig", createAuthConfig(methods, requireEmailVerification));
    c.set("auth", {
      user,
      session: user ? { id: user.id } : null,
      destroySession() {},
      isRegistrationOpen: async () => registrationOpen,
      signInMethods: async () => signIn,
      securityKeys: async () => [],
      trustedDevices: async () => [],
      resetChecks: async () => null,
    } as any);
    c.set("isMethodEnabled", () => true);
    await next();
  });

  wrapper.route("/", app);
  return wrapper;
};

export const env = {
  KV: {},
  OAUTH_KV: createMemoryKv(),
  DB: {},
  ASSETS: {},
  APP_NAME: "Test App",
  ORIGIN: "http://localhost:3000",
  MCP_SERVER_URL: "http://localhost:3000/mcp",
} as any;

export const get = (testApp: Hono<AppEnv>, path: string) =>
  testApp.fetch(new Request(`http://localhost${path}`), env);
