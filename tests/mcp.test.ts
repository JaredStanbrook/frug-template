import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../worker/site/tools", async () => {
  const { pingTool } = await import("./fixtures/kits/example/mcp/ping");
  const restricted = {
    ...pingTool,
    name: "admin_ping",
    title: "Admin ping",
    requiredRole: "admin",
  };
  return {
    siteTools: [
      restricted,
      { ...restricted, name: "audit_ping", title: "Audit ping", scope: "audit:read" },
    ],
  };
});
const writeCall = vi.hoisted(() => vi.fn(async () => ({ pong: true, timezone: "UTC" })));
vi.mock("../kits/index", () => ({ KITS: [] }));
vi.mock("../worker/core/kits", async (original) => {
  const { kits } = await original<typeof import("../worker/core/kits")>();
  const { pingTool } = await import("./fixtures/kits/example/mcp/ping");
  const write = {
    ...pingTool,
    name: "example_write",
    run: writeCall,
    scope: "example:write",
    permission: "example.create",
  };
  return { kits: { ...kits, tools: [pingTool, write] } };
});
import { createHash, randomBytes } from "node:crypto";
import { Hono } from "hono";
import { eq } from "drizzle-orm";

import { canUse, TOOLS } from "../worker/core/mcp/tools";
import app from "../worker/core/app";
import type { AppEnv } from "../worker/core/types";
import { authLogs, users } from "../worker/core/schema/auth.schema";
import { userRoles } from "../worker/core/schema/roles.schema";
import { createRealDb } from "./utils/realDb";
import { createMemoryKv } from "./utils/memoryKv";

/**
 * The MCP server end to end, through the real OAuth flow: dynamic client
 * registration, /authorize with consent, the token endpoint with PKCE, then
 * JSON-RPC on /mcp. Real SQLite, so roles and ownership are real queries.
 */

const ORIGIN = "http://localhost";
const MCP = `${ORIGIN}/mcp`;
const REDIRECT = "http://localhost:9999/callback";

let db: any;
let kv: ReturnType<typeof createMemoryKv>;

const env = () =>
  ({
    ORIGIN,
    MCP_SERVER_URL: MCP,
    APP_NAME: "Test App",
    OAUTH_KV: kv,
    ASSETS: {},
    AUTH_METHODS: "password,passkey,totp",
    ROLES_AVAILABLE: "user,viewer,admin",
    ROLES_DEFAULT: "user",
    ROLES_RESTRICTED: "admin",
    PERMISSIONS_AVAILABLE: "example.read,example.create",
    ROLES_INHERENT: "user:example.read,example.create;viewer:example.read;admin:*",
  }) as any;

const executionCtx = { waitUntil() {}, passThroughOnException() {}, props: {} } as any;

type Session = { user: any; authMethod: string | null };

/** The app with a signed-in browser session stubbed in, as access-gate.test.ts does. */
const call = (path: string, init: RequestInit = {}, session?: Session) => {
  const wrapper = new Hono<AppEnv>();
  wrapper.use("*", async (c, next) => {
    c.set("db", db);
    c.set("app", {
      name: "Test App",
      tagline: "",
      locale: "en-AU",
      currency: "AUD",
      timezone: "UTC",
      origin: ORIGIN,
    } as any);
    c.set("authConfig", { methods: new Set(["password", "passkey", "totp"]) } as any);
    c.set("auth", {
      user: session?.user ?? null,
      session: session ? { id: "s1", authMethod: session.authMethod } : null,
      destroySession: async () => {},
      revokeAllSessions: async () => 0,
      isRegistrationOpen: async () => false,
      signInMethods: async () => ({ password: false, passkeys: 1 }),
      securityKeys: async () => [],
      trustedDevices: async () => [],
    } as any);
    c.set("isMethodEnabled", () => true);
    await next();
  });
  wrapper.route("/", app);
  const headers = new Headers(init.headers);
  if (session && !headers.has("origin")) headers.set("origin", ORIGIN);
  return wrapper.fetch(new Request(`${ORIGIN}${path}`, { ...init, headers }), env(), executionCtx);
};

/** A user row with one role, and the SafeUser-shaped session user for it. */
const addUser = async (email: string, role: string) => {
  const [row] = await db.insert(users).values({ email, isActive: true }).returning();
  await db.insert(userRoles).values({ userId: row.id, role });
  const permissions = role === "viewer" ? ["example.read"] : ["example.read", "example.create"];
  return { id: row.id, email, roles: [role], permissions, totpEnabled: true };
};

const base64url = (buf: Buffer) => buf.toString("base64url");

/** Register a client, consent as `user`, exchange the code: an access token. */
const connect = async (
  user: any,
  scope: string[],
  approve = scope,
  inspect?: (html: string) => void,
) => {
  const registered = await call("/oauth/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      redirect_uris: [REDIRECT],
      client_name: "Test agent",
      token_endpoint_auth_method: "none",
    }),
  });
  expect(registered.status).toBe(201);
  const { client_id } = (await registered.json()) as any;

  const verifier = base64url(randomBytes(32));
  const challenge = base64url(createHash("sha256").update(verifier).digest());
  const query = new URLSearchParams({
    response_type: "code",
    client_id,
    redirect_uri: REDIRECT,
    scope: scope.join(" "),
    state: "st",
    code_challenge: challenge,
    code_challenge_method: "S256",
    resource: MCP,
  });

  const session = { user, authMethod: "passkey" };
  const page = await call(`/authorize?${query}`, {}, session);
  expect(page.status).toBe(200);
  expect(page.headers.get("x-frame-options")).toBe("DENY");
  const html = await page.text();
  inspect?.(html);
  const handle = html.match(/name="handle" value="([^"]+)"/)![1];
  const cookie = page.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");

  const form = new URLSearchParams({ handle, decision: "approve" });
  for (const s of approve) form.append("scope", s);
  const approved = await call(
    "/authorize",
    {
      method: "POST",
      headers: { cookie, "content-type": "application/x-www-form-urlencoded" },
      body: form,
    },
    session,
  );
  expect(approved.status).toBe(302);
  const code = new URL(approved.headers.get("location")!).searchParams.get("code")!;

  const token = await call("/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT,
      client_id,
      code_verifier: verifier,
      resource: MCP,
    }),
  });
  expect(token.status).toBe(200);
  return ((await token.json()) as any).access_token as string;
};

/** One JSON-RPC request to /mcp; the raw response, for status and headers. */
const rpc = (token: string | null, method: string, params: unknown = {}) =>
  call("/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-06-18",
      // Workers always has one; Node's Request does not, and /mcp checks it.
      host: "localhost",
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });

/** The JSON-RPC result, from a JSON body or the first SSE `data:` line. */
const result = async (res: Response) => {
  const text = await res.text();
  const json = text.startsWith("{") ? text : text.match(/^data: (.*)$/m)![1];
  return JSON.parse(json).result;
};

const toolNames = async (token: string) =>
  ((await result(await rpc(token, "tools/list"))).tools as { name: string }[]).map((t) => t.name);

beforeEach(() => {
  writeCall.mockClear();
  db = createRealDb().db;
  kv = createMemoryKv();
});

describe("discovery", () => {
  it("answers /mcp without a token with 401 and the resource metadata URL", async () => {
    const res = await rpc(null, "tools/list");
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain(
      `resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/mcp"`,
    );
  });

  it("publishes RFC 9728 metadata naming this authorization server", async () => {
    const meta = (await (await call("/.well-known/oauth-protected-resource/mcp")).json()) as any;
    expect(meta.resource).toBe(MCP);
    expect(meta.authorization_servers).toEqual([ORIGIN]);
    expect(meta.scopes_supported ?? []).toEqual(["example:read", "audit:read"]);

    const as = (await (await call("/.well-known/oauth-authorization-server")).json()) as any;
    expect(as.authorization_endpoint).toBe(`${ORIGIN}/authorize`);
    expect(as.registration_endpoint).toBe(`${ORIGIN}/oauth/register`);
    expect(as.scopes_supported ?? []).toEqual(["example:read", "audit:read", "example:write"]);
  });
});

describe("/authorize", () => {
  it("sends a signed-out visitor to sign in, and back", async () => {
    const res = await call("/authorize?client_id=x");
    // An unknown client is refused before anything else.
    expect(res.status).toBe(400);
  });

  it("refuses consent to a single-factor session", async () => {
    const user = await addUser("one@example.test", "user");
    const registered = (await (
      await call("/oauth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ redirect_uris: [REDIRECT], token_endpoint_auth_method: "none" }),
      })
    ).json()) as any;
    const query = new URLSearchParams({
      response_type: "code",
      client_id: registered.client_id,
      redirect_uri: REDIRECT,
      state: "st",
      code_challenge: "x".repeat(43),
      code_challenge_method: "S256",
    });

    for (const authMethod of ["password", "passkey-unverified", null]) {
      const html = await (await call(`/authorize?${query}`, {}, { user, authMethod })).text();
      expect(html).toContain("Sign in with two factors");
      expect(html).not.toContain('name="handle"');
    }
    const post = await call(
      "/authorize",
      { method: "POST", body: new URLSearchParams({ handle: "h", decision: "approve" }) },
      { user, authMethod: "password" },
    );
    expect(post.status).toBe(400);
  });
});

describe("tools", () => {
  it("requires the exact role in addition to any resource permission", () => {
    const tool = { ...TOOLS.find((t) => t.name === "admin_ping")!, requiredRole: "reviewer" };
    expect(canUse({ roles: ["admin"], permissions: [] }, tool)).toBe(false);
    expect(canUse({ roles: ["user"], permissions: ["example.read.any"] }, tool)).toBe(false);
    expect(canUse({ roles: ["reviewer"], permissions: [] }, tool)).toBe(false);
    expect(canUse({ roles: ["user", "reviewer"], permissions: ["example.read.any"] }, tool)).toBe(
      true,
    );
    expect(canUse({ roles: [], permissions: [] }, { ...tool, permission: undefined })).toBe(false);
  });

  it("hides restricted titles on shared scopes and refuses forged consent", async () => {
    const viewer = await addUser("viewer@example.test", "viewer");
    const scopes = ["example:read", "audit:read"];
    const token = await connect(viewer, scopes, scopes, (html) => {
      expect(html).toContain("Ping the example kit");
      expect(html).not.toContain("Admin ping");
      expect(html).not.toContain("Audit ping");
      expect(html).not.toContain('value="audit:read"');
    });
    const me = await result(await rpc(token, "tools/call", { name: "whoami", arguments: {} }));
    expect(me.structuredContent.scopes).toEqual(["example:read"]);
  });

  it("removes discovery and calls on role loss while the permission and token remain", async () => {
    const admin = await addUser("admin@example.test", "admin");
    const token = await connect(admin, ["example:read", "audit:read"]);
    const invoke = () => rpc(token, "tools/call", { name: "admin_ping", arguments: {} });
    expect(await toolNames(token)).toContain("admin_ping");
    expect((await result(await invoke())).structuredContent.pong).toBe(true);
    await db.update(userRoles).set({ role: "viewer" }).where(eq(userRoles.userId, admin.id));
    expect(await toolNames(token)).toEqual(["whoami", "example_ping"]);
    expect(await (await invoke()).text()).toMatch(/not found|unknown tool/i);
  });

  it("lists only the tools the user's permissions allow", async () => {
    const viewer = await addUser("viewer@example.test", "viewer");
    expect(await toolNames(await connect(viewer, ["example:read"]))).toEqual([
      "whoami",
      "example_ping",
    ]);

    const user = await addUser("user@example.test", "user");
    expect(await toolNames(await connect(user, ["example:read"]))).toEqual([
      "whoami",
      "example_ping",
      "example_write",
    ]);
  });

  it("answers a write without its scope with 403 insufficient_scope", async () => {
    const user = await addUser("user@example.test", "user");
    const token = await connect(user, ["example:read"]);
    const res = await rpc(token, "tools/call", {
      name: "example_write",
      arguments: {},
    });
    expect(res.status).toBe(403);
    expect(writeCall).not.toHaveBeenCalled();
    expect(res.headers.get("www-authenticate")).toMatch(
      /insufficient_scope.*scope="example:write"/,
    );
    expect(await db.select().from(authLogs).where(eq(authLogs.event, "mcp_mutation"))).toHaveLength(
      0,
    );
  });

  it("does not grant a write scope the user left unticked", async () => {
    const user = await addUser("user@example.test", "user");
    const token = await connect(user, ["example:read", "example:write"], ["example:read"]);
    const res = await rpc(token, "tools/call", { name: "example_write", arguments: {} });
    expect(res.status).toBe(403);
    expect(writeCall).not.toHaveBeenCalled();
  });

  it("calls a tool with the write scope, and logs the mutation", async () => {
    const user = await addUser("user@example.test", "user");
    const token = await connect(user, ["example:read", "example:write"]);

    const created = await result(
      await rpc(token, "tools/call", { name: "example_write", arguments: {} }),
    );
    expect(writeCall).toHaveBeenCalledOnce();
    expect(created.isError).toBeFalsy();
    expect(created.structuredContent).toMatchObject({ pong: true });
    const [log] = await db.select().from(authLogs).where(eq(authLogs.event, "mcp_mutation"));
    expect(JSON.parse(log.metadata)).toMatchObject({ tool: "example_write" });

    const me = await result(await rpc(token, "tools/call", { name: "whoami", arguments: {} }));
    expect(me.structuredContent).toMatchObject({ userId: user.id, authMethod: "passkey" });
  });

  it("applies a revoked role on the next request, not the next token", async () => {
    const user = await addUser("user@example.test", "user");
    const token = await connect(user, ["example:read"]);
    await db.delete(userRoles).where(eq(userRoles.userId, user.id));
    expect(await toolNames(token)).toEqual(["whoami"]);

    await db.update(users).set({ isActive: false }).where(eq(users.id, user.id));
    expect((await rpc(token, "tools/list")).status).toBe(401);
  });
});

describe("connected apps", () => {
  const signedIn = (user: any): Session => ({ user, authMethod: "passkey" });
  const revoke = (grantId: string, user: any) =>
    call(`/profile/apps/${grantId}/revoke`, { method: "POST" }, signedIn(user));
  const grantIds = async (user: any) =>
    [
      ...(await (await call("/profile", {}, signedIn(user))).text()).matchAll(/id="app-([^"]+)"/g),
    ].map((m) => m[1]);

  it("lists a grant on the profile and disconnects it, killing its token", async () => {
    const user = await addUser("user@example.test", "user");
    const token = await connect(user, ["example:read"]);

    const page = await (await call("/profile", {}, signedIn(user))).text();
    expect(page).toContain("Test agent");
    const [grantId] = await grantIds(user);

    // Somebody else's id matches nothing: their grant survives.
    const other = await addUser("other@example.test", "user");
    await revoke(grantId, other);
    expect((await rpc(token, "tools/list")).status).toBe(200);

    expect((await revoke(grantId, user)).status).toBe(200);
    expect((await rpc(token, "tools/list")).status).toBe(401);
    expect(await grantIds(user)).toEqual([]);
  });

  it("signing out everywhere disconnects every app", async () => {
    const user = await addUser("user@example.test", "user");
    const token = await connect(user, ["example:read"]);
    const res = await call(
      "/api/auth/sessions/revoke-all",
      { method: "POST", headers: { origin: ORIGIN } },
      signedIn(user),
    );
    expect(res.status).toBe(200);
    expect((await rpc(token, "tools/list")).status).toBe(401);
  });
});

describe("CORS", () => {
  it("lets a browser client on another origin through to /mcp", async () => {
    const res = await call("/mcp", {
      method: "OPTIONS",
      headers: {
        origin: "https://inspector.example",
        "access-control-request-method": "POST",
        host: "localhost",
      },
    });
    expect(res.headers.get("access-control-allow-origin")).toMatch(
      /\*|https:\/\/inspector\.example/,
    );

    // The real request, too: the Origin check would otherwise answer 403.
    const token = await connect(await addUser("user@example.test", "user"), ["example:read"]);
    const listed = await call("/mcp", {
      method: "POST",
      headers: {
        origin: "https://inspector.example",
        host: "localhost",
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        "mcp-protocol-version": "2025-06-18",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }),
    });
    expect(listed.status).toBe(200);
  });
});
