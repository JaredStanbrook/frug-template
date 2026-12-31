import { manifestErrors, type KitManifest } from "../../worker/lib/kits";

// One representative capture per page. Use synthetic local fixture IDs only.
export type ShotRole = "visitor" | "user" | "admin";
export interface ShotPage {
  route: string;
  role: ShotRole;
  path?: string;
  status?: number;
  phone?: boolean;
  dark?: boolean;
}

export function shotPages(gateEnabled: boolean, kits: KitManifest[]): ShotPage[] {
  const pages: ShotPage[] = [
    { route: "/", role: "visitor" },
    { route: "/cookies", role: "visitor", dark: true },
    { route: "/login", role: "visitor", phone: true, dark: true },
    { route: "/register", role: "visitor" },
    { route: "/forgot-password", role: "visitor", phone: true },
    { route: "/reset-password", path: "/reset-password?token=sample", role: "visitor" },
    { route: "/verify-email", path: "/verify-email?token=sample", role: "visitor", dark: true },
    { route: "/gone", role: "visitor" },
    { route: "/authorize", role: "visitor", status: 400 },
    { route: "/m/:token", path: "/m/expired", role: "visitor", status: 404 },
    { route: "/missing-page", role: "visitor", status: 404, phone: true, dark: true },
    { route: "/profile", role: "user", dark: true, phone: true },
    { route: "/admin/logs", role: "admin", phone: true },
    { route: "/admin/access", role: "admin", status: gateEnabled ? 200 : 404 },
    { route: "/admin/analytics", role: "admin", dark: true },
    { route: "/admin/analytics/users/:id", role: "admin" },
  ];
  // frugal:example:start
  pages.push(
    { route: "/notes", role: "user" },
    { route: "/notes/new", role: "user", phone: true },
    { route: "/notes/:id/edit", role: "user", dark: true },
  );
  // frugal:example:end
  for (const kit of kits) {
    const errors = manifestErrors(kit);
    if (errors.length) throw new Error(errors.join("\n"));
    for (const { route, role, path } of kit.pages) {
      pages.push({ route, role: role as ShotRole, path });
    }
  }
  return pages;
}
