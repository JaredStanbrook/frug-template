// worker/core/services/access.service.ts
import { HTTPException } from "hono/http-exception";
import type { SafeUser } from "../schema/auth.schema";

/**
 * Access checks use the registered permission strings
 * `${resource}.${action}` and `${resource}.${action}.any`.
 */
// Site features and starter kits pass their own name (e.g. "crm"),
// checked against `<kit>.<action>` permissions the same way.
type Resource =
  | "access"
  // Starter kits supply their own resource names.
  | (string & {});
type Action = "read" | "create" | "update" | "delete";

export class AccessControl {
  /**
   * Universal Permission Check
   * * Logic Flow:
   * 1. Admin Bypass
   * 2. Check "Global" Permission (e.g., blogs.update.any) -> Allow if present
   * 3. Check "Standard" Permission (e.g., blogs.update)
   * -> If missing: Deny
   * -> If present: Enforce Ownership (User ID must match Resource Owner ID)
   */
  public authorize(
    user: Pick<SafeUser, "id" | "roles" | "permissions">,
    resource: Resource,
    action: Action,
    resourceOwnerId?: string,
  ) {
    if (user.roles.includes("admin")) return true;

    const globalPermission = `${resource}.${action}.any`;
    if (user.permissions.includes(globalPermission)) {
      return true; // Access granted regardless of ownership
    }

    const standardPermission = `${resource}.${action}`;
    if (!user.permissions.includes(standardPermission)) {
      throw new HTTPException(403, {
        message: `Missing permission: ${standardPermission}`,
      });
    }

    if (resourceOwnerId) {
      if (user.id !== resourceOwnerId) {
        throw new HTTPException(403, {
          message: "You do not have permission to modify this resource.",
        });
      }
    }

    return true;
  }
}

/** Admin permission is site-wide, but an owner's records still need an SQL predicate. */
export function adminId(actor: Pick<SafeUser, "id" | "roles"> | null | undefined) {
  if (!actor?.id || !actor.roles?.includes("admin"))
    throw new HTTPException(403, { message: "Admin required." });
  return actor.id;
}
