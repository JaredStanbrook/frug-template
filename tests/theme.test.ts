import { describe, it, expect } from "vitest";
import { runInNewContext } from "node:vm";

import { THEME_SCRIPT } from "../worker/core/lib/theme";

/**
 * The head script decides light or dark before the first paint, so a dark
 * visitor never sees a light flash. These pin down its choice.
 */
const runHead = ({
  stored,
  osDark = false,
}: { stored?: string | Error; osDark?: boolean } = {}) => {
  const classes = new Set<string>(["light"]);
  const matchMedia = () => ({ matches: osDark });
  const window: Record<string, unknown> = { matchMedia };
  runInNewContext(THEME_SCRIPT, {
    window,
    matchMedia,
    localStorage: {
      getItem: () => {
        if (stored instanceof Error) throw stored;
        return stored ?? null;
      },
    },
    document: {
      documentElement: {
        classList: {
          add: (...c: string[]) => c.forEach((x) => classes.add(x)),
          remove: (...c: string[]) => c.forEach((x) => classes.delete(x)),
        },
      },
    },
  });
  return { classes: [...classes], theme: window.__theme };
};

describe("THEME_SCRIPT", () => {
  it("applies a stored dark choice over a light OS", () => {
    expect(runHead({ stored: "dark" })).toEqual({ classes: ["dark"], theme: "dark" });
  });

  it("applies a stored light choice over a dark OS", () => {
    expect(runHead({ stored: "light", osDark: true })).toEqual({
      classes: ["light"],
      theme: "light",
    });
  });

  it("follows the OS when nothing is stored", () => {
    expect(runHead({ osDark: true })).toEqual({ classes: ["dark"], theme: "system" });
    expect(runHead()).toEqual({ classes: ["light"], theme: "system" });
  });

  it("treats an unknown stored value as system", () => {
    expect(runHead({ stored: "purple", osDark: true }).theme).toBe("system");
  });

  it("still runs where storage throws (blocked site data)", () => {
    expect(runHead({ stored: new Error("denied"), osDark: true })).toEqual({
      classes: ["dark"],
      theme: "system",
    });
  });
});
