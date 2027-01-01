import type { Vars } from "@server/types";

export function sitePermissions(env: Vars) {
  const available = (env.PERMISSIONS_AVAILABLE || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const roles: Record<string, string[]> = {};
  // frugal:example:start
  if (env.NOTES_USER_PERMISSIONS) {
    roles.user = env.NOTES_USER_PERMISSIONS.split(",");
    available.push(...roles.user);
  }
  // frugal:example:end
  return { available, roles };
}
