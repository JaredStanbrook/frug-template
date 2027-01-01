import type { KitNavItem } from "@server/lib/kits";

export const siteNavigation: KitNavItem[] = [
  // frugal:example:start
  { href: "/notes", label: "Notes", roles: ["user", "admin"] },
  // frugal:example:end
  // Omit roles for links visible to all signed-in users.
];
