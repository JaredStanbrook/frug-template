import { html } from "hono/html";
import { PropsUser } from "@server/schema/auth.schema";
import { BrandMark } from "./BrandMark";

// --- CONFIGURATION ---
/**
 * Nav links per role. A user sees the union of the lists for every role they
 * hold, de-duplicated by href. `default` is what signed-out visitors get.
 *
 * This is the main thing to edit when you add a feature area to a new site.
 */
const menuConfig: Record<string, Array<{ to: string; name: string }>> = {
  default: [],
  user: [{ to: "/notes", name: "Notes" }],
  admin: [
    { to: "/notes", name: "Notes" },
    { to: "/admin/access", name: "Access links" },
    { to: "/admin/logs", name: "System logs" },
    { to: "/admin/analytics", name: "Analytics" },
  ],
};

// --- COMPONENTS ---

/**
 * UserMenu (Desktop)
 * Classic dropdown for the top bar.
 */
const UserMenu = ({ user }: { user: PropsUser }) => html`
  <div class="relative">
    <details class="group relative">
      <summary
        class="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-content hover:bg-primary/85 transition-colors list-none marker:hidden [&::-webkit-details-marker]:hidden border border-transparent focus:border-primary ring-offset-base-200"
      >
        <span class="font-bold text-sm">${(user.email || "??").substring(0, 2).toUpperCase()}</span>
      </summary>

      <div
        class="fixed inset-0 z-40 hidden"
        onclick="this.parentNode.removeAttribute('open')"
      ></div>

      <div
        class="absolute right-0 top-full mt-2 w-56 rounded-lg border bg-base-100 p-1 text-base-content shadow-md animate-in fade-in zoom-in-95 z-50"
      >
        <div class="px-2 py-1.5 text-sm">
          <div class="flex flex-col space-y-1">
            <p class="font-medium leading-none truncate">${user.displayName || "User"}</p>
            <p class="text-xs leading-none text-base-content/70 truncate">${user.email}</p>
          </div>
        </div>
        <div class="h-px bg-base-300 my-1"></div>
        <a
          href="/profile"
          class="flex h-11 w-full items-center rounded-sm px-2 text-sm hover:bg-base-300 transition-colors no-underline"
        >
          <i data-lucide="user" class="mr-2 h-4 w-4"></i> Profile
        </a>
        <div class="h-px bg-base-300 my-1"></div>
        <button
          hx-post="/web/auth/logout"
          class="flex h-11 w-full items-center rounded-sm px-2 text-sm text-error hover:bg-error/10 transition-colors"
        >
          <i data-lucide="log-out" class="mr-2 h-4 w-4"></i> Log out
        </button>
      </div>
    </details>
  </div>
`;

// --- MAIN NAVBAR ---

interface NavBarProps {
  appName: string;
  user?: PropsUser | null;
  currentPath?: string;
}

const getMenuItems = (user: PropsUser | null | undefined) => {
  const items: { to: string; name: string }[] = [];
  const seen = new Set<string>();

  const roles = user?.roles ?? [];
  for (const role of roles) {
    for (const item of menuConfig[role] ?? []) {
      if (seen.has(item.to)) continue;
      seen.add(item.to);
      items.push(item);
    }
  }

  return items.length > 0 ? items : menuConfig.default;
};

export const NavBar = ({ appName, user, currentPath }: NavBarProps) => {
  const menuItems = getMenuItems(user);

  const isActive = (to: string) => {
    if (to === "/") return currentPath === to;
    return currentPath?.startsWith(to);
  };

  return html`
    <header
      class="fixed top-0 left-0 right-0 z-40 w-full bg-base-200/95 backdrop-blur supports-[backdrop-filter]:bg-base-200/75"
    >
      <!-- h-14 plus the 8px edge below: 4rem in all, which main's pt-16 clears. -->
      <div class="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <div class="flex items-center gap-6">
          <a href="/" class="mr-4 flex h-11 items-center gap-2.5 font-display text-xl leading-none">
            ${BrandMark()} ${appName}
          </a>

          <nav class="hidden lg:flex items-center gap-2">
            ${menuItems.map(
              (item) => html`
                <a
                  href="${item.to}"
                  class="inline-flex h-11 items-center border-b-2 px-2 text-sm font-medium transition-colors hover:text-primary ${
                    isActive(item.to)
                      ? "border-primary text-base-content"
                      : "border-transparent text-base-content/70"
                  }"
                >
                  ${item.name}
                </a>
              `,
            )}
          </nav>
        </div>

        <div class="flex items-center gap-4">
          <div class="hidden lg:block">
            ${
              !user
                ? html`
                    <div class="flex items-center gap-2">
                      ${
                        currentPath?.startsWith("/login")
                          ? ""
                          : html`<a
                              href="/login"
                              class="inline-flex h-11 items-center px-3 text-sm font-medium text-base-content/70 hover:text-base-content"
                              >Sign in</a
                            >`
                      }
                      ${
                        currentPath?.startsWith("/register")
                          ? ""
                          : html`<a
                              href="/register"
                              class="inline-flex h-11 items-center justify-center rounded-md border border-base-content/50 px-4 text-sm font-semibold transition-colors hover:bg-base-300"
                              >Create account</a
                            >`
                      }
                    </div>
                  `
                : UserMenu({ user })
            }
          </div>

          <button
            id="mobile-menu-toggle"
            class="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-md text-base-content hover:bg-base-300 focus:outline-none focus:ring-2 focus:ring-primary"
            aria-label="Open menu"
          >
            <i data-lucide="menu" class="h-6 w-6"></i>
          </button>
        </div>
      </div>
      <div class="ruler h-2" aria-hidden="true"></div>
    </header>

    <div
      id="mobile-menu"
      class="hidden fixed inset-0 z-[100] bg-base-200 text-base-content lg:hidden flex flex-col animate-in slide-in-from-right-10 duration-200"
    >
      <div class="flex items-center justify-between px-4 h-14 border-b">
        <span class="flex items-center gap-2.5 font-display text-xl leading-none">
          ${BrandMark()} Menu
        </span>
        <button
          id="mobile-menu-close"
          class="inline-flex size-11 items-center justify-center rounded-md hover:bg-base-300 focus:outline-none focus:ring-2 focus:ring-primary"
          aria-label="Close menu"
        >
          <i data-lucide="x" class="h-6 w-6"></i>
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-4 flex flex-col gap-6">
        <nav class="flex flex-col gap-2">
          ${menuItems.map(
            (item) => html`
              <a
                href="${item.to}"
                class="flex items-center py-3 px-4 rounded-lg text-lg font-medium transition-colors hover:bg-base-300 ${
                  isActive(item.to) ? "bg-base-300 text-base-content" : "text-base-content/70"
                }"
              >
                ${item.name}
                ${
                  isActive(item.to)
                    ? html`<i data-lucide="chevron-right" class="ml-auto h-5 w-5 opacity-50"></i>`
                    : ""
                }
              </a>
            `,
          )}
        </nav>

        <hr class="border-base-content/6" />

        <div class="mt-auto flex flex-col gap-6">
          ${
            !user
              ? html`
                  <div class="grid grid-cols-2 gap-4">
                    <a
                      href="/login"
                      class="inline-flex items-center justify-center rounded-md h-12 border border-base-content/50 bg-base-200 px-4 py-2 text-base font-medium hover:bg-base-300 hover:text-base-content"
                    >
                      Sign in
                    </a>
                    <a
                      href="/register"
                      class="inline-flex items-center justify-center rounded-md h-12 bg-primary px-4 py-2 text-base font-semibold text-primary-content hover:bg-primary/90"
                    >
                      Create account
                    </a>
                  </div>
                `
              : html`
                  <div class="rounded-xl border bg-base-100 text-base-content shadow-sm">
                    <div class="p-4 flex items-center gap-3 border-b">
                      <div
                        class="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-content font-bold"
                      >
                        ${(user.email || "??").substring(0, 2).toUpperCase()}
                      </div>
                      <div class="flex flex-col min-w-0">
                        <span class="font-medium truncate">${user.displayName || "User"}</span>
                        <span class="text-xs text-base-content/70 truncate">${user.email}</span>
                      </div>
                    </div>
                    <div class="p-2 grid grid-cols-2 gap-2">
                      <a
                        href="/profile"
                        class="flex h-11 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium hover:bg-base-300 transition-colors"
                      >
                        <i data-lucide="user" class="h-4 w-4"></i> Profile
                      </a>
                      <button
                        hx-post="/web/auth/logout"
                        class="flex h-11 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium text-error hover:bg-error/10 transition-colors"
                      >
                        <i data-lucide="log-out" class="h-4 w-4"></i> Log out
                      </button>
                    </div>
                  </div>
                `
          }
        </div>
      </div>
    </div>

    <script>
      (function () {
        const toggleBtn = document.getElementById("mobile-menu-toggle");
        const closeBtn = document.getElementById("mobile-menu-close");
        const menu = document.getElementById("mobile-menu");

        function openMenu() {
          menu.classList.remove("hidden");
          document.body.style.overflow = "hidden"; // Prevent background scroll
        }

        function closeMenu() {
          menu.classList.add("hidden");
          document.body.style.overflow = "";
        }

        if (toggleBtn) toggleBtn.addEventListener("click", openMenu);
        if (closeBtn) closeBtn.addEventListener("click", closeMenu);
      })();
    </script>
  `;
};
