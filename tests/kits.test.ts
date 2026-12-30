import { describe, it, expect, vi } from "vitest";

// The template as shipped, whatever kits this site has installed.
vi.mock("../kits/index", () => ({ KITS: [] }));

import app from "../worker/app";
import { kits } from "../worker/kits";
import { loadKits } from "../worker/kits";
import { notesExample } from "../worker/notes-example";
import { TOOLS } from "../worker/mcp/tools";
import {
  RESERVED_SEGMENTS,
  checkKitSet,
  manifestErrors,
  satisfies,
  type KitManifest,
} from "../worker/lib/kits";
import frugal from "../frugal.json";
import example from "./fixtures/kits/example";

/**
 * The kit contract without any kit installed: the template must run exactly
 * as before, and the rules the loader and installer share must hold.
 * tests/kits-example.test.ts boots the app with the example kit installed.
 */

const valid = (): KitManifest => JSON.parse(JSON.stringify(example.manifest));

describe("template with no kits", () => {
  it("ships an empty registry", () => {
    expect(kits.kits).toEqual([]);
    expect(kits.nav).toEqual([]);
    expect(TOOLS.map((t) => t.name)).toEqual(
      notesExample.enabled ? ["whoami", "list_notes", "create_note"] : ["whoami"],
    );
  });

  it("reserves every first path segment the template serves", () => {
    const served = new Set(app.routes.map((r) => r.path.split("/")[1]).filter((s) => s !== "*"));
    for (const segment of served) expect(RESERVED_SEGMENTS).toContain(segment);
  });

  it("leaves the auth config untouched", () => {
    const config = {
      roles: { inherent: { user: ["notes.read"] } },
      permissions: { available: ["notes.read"] },
    } as any;
    expect(kits.withKitAuth(config)).toBe(config);
  });
});

describe("version ranges", () => {
  it.each([
    ["3.4.0", ">=3.4.0 <4.0.0", true],
    ["4.0.0", ">=3.4.0 <4.0.0", false],
    ["3.3.9", ">=3.4.0 <4.0.0", false],
    ["3.9.1", "^3.4.0", true],
    ["4.0.0", "^3.4.0", false],
    ["0.2.5", "^0.2.0", true],
    ["0.3.0", "^0.2.0", false],
    ["3.4.9", "~3.4.0", true],
    ["3.5.0", "~3.4.0", false],
    ["2.0.0", "^1.0.0 || ^2.0.0", true],
    ["9.9.9", "*", true],
    ["3.4.0", "3.4.0", true],
    ["3.4.0", "nonsense", false],
  ])("%s in %s is %s", (version, range, expected) => {
    expect(satisfies(version, range)).toBe(expected);
  });
});

describe("manifest validation", () => {
  it("accepts the example kit", () => {
    expect(manifestErrors(example.manifest)).toEqual([]);
  });

  it.each<[string, (m: any) => void, RegExp]>([
    ["missing pages", (m) => delete m.pages, /"pages" must/],
    ["a page outside the kit", (m) => (m.pages[0].route = "/example/../admin"), /route under/],
    ["an invalid page role", (m) => (m.pages[0].role = "owner"), /role/],
    ["a bad name", (m) => (m.name = "My-CRM"), /"name" must be/],
    ["a reserved name", (m) => ((m.name = "admin"), (m.routePrefix = "/admin")), /taken by a page/],
    ["a prefix other than the name", (m) => (m.routePrefix = "/stuff"), /must be "\/example"/],
    [
      "an unknown field",
      (m) => (m.rotuePrefix = "/example"),
      /"rotuePrefix" is not a kit.json field/,
    ],
    ["a bad version", (m) => (m.version = "1.0"), /"version" must look like/],
    ["a bad range", (m) => (m.frug = "three"), /"frug" must be a version range/],
    [
      "an env key outside the namespace",
      (m) => (m.env[0].key = "TOKEN"),
      /must be upper case and start with EXAMPLE_/,
    ],
    ["an env var with no description", (m) => (m.env[0].description = ""), /needs a "description"/],
    ["a nav link outside the prefix", (m) => (m.nav[0].href = "/notes"), /outside \/example/],
    [
      "a permission outside the namespace",
      (m) => (m.permissions = ["notes.read"]),
      /must start with "example."/,
    ],
    [
      "a grant of an undeclared permission",
      (m) => (m.grants.user = ["example.write"]),
      /not in "permissions"/,
    ],
    [
      "a public path outside the prefix",
      (m) => (m.public = ["/login"]),
      /be \/example or a path under it/,
    ],
    ["a table outside the namespace", (m) => (m.tables = ["items"]), /start with "example_"/],
    ["a tool outside the namespace", (m) => (m.mcpTools = ["ping"]), /start with "example_"/],
  ])("rejects %s", (_, change, message) => {
    const m = valid();
    change(m);
    expect(manifestErrors(m).join("\n")).toMatch(message);
  });

  it("rejects two kits claiming the same thing", () => {
    const other = {
      ...valid(),
      name: "other",
      routePrefix: "/other",
      pages: [],
      env: [],
      nav: [],
      permissions: [],
      grants: {},
      public: [],
      tables: ["other_item"],
      mcpTools: ["other_ping"],
    };
    expect(checkKitSet([valid(), other], frugal.version)).toEqual([]);
    expect(checkKitSet([valid(), valid()], frugal.version).join("\n")).toMatch(/claimed by both/);
  });

  it("rejects a kit made for another template version", () => {
    expect(checkKitSet([{ ...valid(), frug: "^2.0.0" }], frugal.version).join("\n")).toMatch(
      /needs template version \^2.0.0; this site is on/,
    );
  });
});

describe("loading kits", () => {
  it("collects routes, nav, tools, tables and public paths", () => {
    const loaded = loadKits([example], frugal.version);
    expect(loaded.nav).toEqual([{ label: "Example", href: "/example" }]);
    expect(loaded.tools.map((t) => t.name)).toEqual(["example_ping"]);
    expect(loaded.tables.map((t) => t.name)).toEqual(["example_item"]);
    expect(loaded.publicPaths).toEqual(["/example/hook"]);
  });

  it("uses a kit's public accounts only when it is the sole installed kit", () => {
    const accounts = { ...example, accountRegistration: "/example?view=register" };
    const other = {
      manifest: { pages: [], name: "other", routePrefix: "/other", version: "1.0.0", frug: "*" },
    };
    expect(loadKits([accounts], frugal.version).primaryAccountKit).toBe(accounts);
    const multiple = loadKits([accounts, other], frugal.version);
    expect(multiple.accountKits).toEqual([accounts]);
    expect(multiple.primaryAccountKit).toBeUndefined();
  });

  it.each(["//kit.invalid/example", "/other", "/example/../other"])(
    "rejects account registration outside the kit: %s",
    (accountRegistration) => {
      expect(() => loadKits([{ ...example, accountRegistration }], frugal.version)).toThrow(
        /accountRegistration must point to a route inside the kit/,
      );
    },
  );

  it("adds kit permissions and grants to the auth config", () => {
    const { withKitAuth } = loadKits([example], frugal.version);
    const config = withKitAuth({
      roles: { inherent: { user: ["notes.read"] } },
      permissions: { available: ["notes.read"] },
    } as any);
    expect(config.permissions.available).toEqual(["notes.read", "example.read"]);
    expect(config.roles.inherent.user).toEqual(["notes.read", "example.read"]);
  });

  it("refuses to start with a tool or table the manifest does not declare", () => {
    const undeclared = { ...example, manifest: { ...valid(), mcpTools: [], tables: [] } };
    expect(() => loadKits([undeclared], frugal.version)).toThrow(
      /MCP tool "example_ping" is not listed[\s\S]*table "example_item" is not listed/,
    );
  });

  it("refuses to start with a kit for another template version", () => {
    expect(() => loadKits([example], "9.0.0")).toThrow(/A starter kit cannot load/);
  });
});

describe("scheduled kits", () => {
  const tick = { cron: "* * * * *", scheduledTime: 180000 };
  const env = {} as import("../worker/types").Bindings;
  const manifest = (name: string) => ({
    name,
    routePrefix: "/" + name,
    pages: [],
    version: "1.0.0",
    frug: ">=4.5.0 <7.0.0",
  });

  it("accepts a tick without installed kits", async () => {
    const { default: worker } = await import("../worker/index");
    expect(worker.fetch).toBeTypeOf("function");
    await worker.scheduled(tick, env);
  });

  it("awaits other kits even when a handler throws synchronously", async () => {
    const done = vi.fn();
    const registry = loadKits(
      [
        {
          manifest: manifest("broken"),
          scheduled() {
            throw new Error("failed");
          },
        },
        { manifest: manifest("plain") },
        {
          manifest: manifest("working"),
          async scheduled(event, bindings) {
            await new Promise((resolve) => setTimeout(resolve, 5));
            done(event, bindings);
          },
        },
      ],
      frugal.version,
    );
    await expect(registry.scheduled(tick, env)).rejects.toThrow("broken");
    expect(done).toHaveBeenCalledExactlyOnceWith(tick, env);
  });
});
