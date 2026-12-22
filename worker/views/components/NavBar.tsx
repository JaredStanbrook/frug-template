// Adapted from HyperUI marketing/headers #4 (MIT) https://hyperui.dev/components/marketing/headers
// Adapted from daisyUI navbar #1 (MIT) https://daisyui.com/components/navbar/
// Adapted from daisyUI dropdown #1 (MIT) https://daisyui.com/components/dropdown/
import { html } from "hono/html";
import { PropsUser } from "@server/schema/auth.schema";
import { button } from "./button";
import { notesExample } from "@server/notes-example";
import type { KitNavItem } from "@server/lib/kits";
import { kits } from "@server/kits";

// --- CONFIGURATION ---
/**
 * Nav links per role. A user sees the union of the lists for every role they
 * hold, de-duplicated by href. `default` is what signed-out visitors get.
 *
 * This is the main thing to edit when you add a feature area to a new site.
 */
type MenuLink = { to: string; name: string; admin?: boolean };

const menuConfig: Record<string, MenuLink[]> = {
  default: [],
  user: [{ to: "/notes", name: "Notes" }],
  admin: [
    { to: "/notes", name: "Notes" },
    { to: "/admin/access", name: "Access links", admin: true },
    { to: "/admin/logs", name: "System logs", admin: true },
    { to: "/admin/analytics", name: "Analytics", admin: true },
  ],
};

/** The links a user sees: the nav's, and the footer's Pages column. */
export const getMenuItems = (
  user: PropsUser | null | undefined,
  accessGateEnabled = false,
  kitNavigation: KitNavItem[] = [],
) => {
  const items: MenuLink[] = [];
  const seen = new Set<string>();

  const roles = user?.roles ?? [];
  for (const role of roles) {
    for (const item of menuConfig[role] ?? []) {
      if (!accessGateEnabled && item.to === "/admin/access") continue;
      if (!notesExample.enabled && item.to === "/notes") continue;
      if (seen.has(item.to)) continue;
      seen.add(item.to);
      items.push(item);
    }
  }

  // Installed starter kits' links (kit.json "nav"): every signed-in user's
  // unless the item names roles; "default" in its roles shows it signed out.
  for (const item of [...kits.nav, ...kitNavigation]) {
    const show = item.roles
      ? item.roles.some((r) => roles.includes(r) || (r === "default" && !user))
      : !!user;
    if (!show || (item.admin && !roles.includes("admin")) || seen.has(item.href)) continue;
    seen.add(item.href);
    items.push({ to: item.href, name: item.label, admin: item.admin });
  }

  return items.length > 0 ? items : menuConfig.default;
};

// --- ICONS (inline, so they draw before any script runs) ---

const svg = (d: string, cls = "size-5") => html`
  <svg
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    stroke-width="1.5"
    stroke="currentColor"
    class="${cls} shrink-0"
    aria-hidden="true"
  >
    <path stroke-linecap="round" stroke-linejoin="round" d="${d}" />
  </svg>
`;
// The toggle shows one or the other from its own aria-expanded.
const menuIcon = svg(
  "M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5",
  "size-6 group-aria-expanded:hidden",
);
const closeIcon = svg("M6 18 18 6M6 6l12 12", "hidden size-6 group-aria-expanded:block");
const userIcon = svg(
  "M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.501 20.118a7.5 7.5 0 0 1 14.998 0A17.933 17.933 0 0 1 12 21.75c-2.676 0-5.216-.584-7.499-1.632Z",
  "size-4",
);
const logoutIcon = svg("M9 15 3 9m0 0 6-6M3 9h12a6 6 0 0 1 0 12h-3", "size-4");

// --- PARTS ---

/** Two letters for the account button. */
const initials = (user: PropsUser) =>
  (user.displayName || user.email || "??")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

/**
 * daisyUI's menu, with every row at least 44px tall and the current page
 * marked by a quiet fill and bold text rather than daisyUI's ink fill.
 */
const menuClass =
  "d-menu w-full p-0 [--d-menu-active-bg:var(--color-base-300)] [--d-menu-active-fg:var(--color-base-content)] " +
  "[&_li>*]:min-h-11 [&_li>*]:content-center [&_[aria-current]]:font-semibold";

const menuSection = (
  heading: string,
  links: MenuLink[],
  current: (to: string) => ReturnType<typeof html> | "",
) => html`
  <section aria-label="${heading}">
    <h2 class="px-3 py-2 text-sm font-semibold">${heading}</h2>
    <ul class="${menuClass} text-base">
      ${links.map((item) => html`<li><a href="${item.to}" ${current(item.to)}>${item.name}</a></li>`)}
    </ul>
  </section>
`;

/**
 * Name and email, then Profile and Log out. Shared by the dropdown (`text-sm`)
 * and the phone panel (`text-base`, to match its links).
 */
const accountItems = (user: PropsUser, size = "text-sm") => html`
  <div class="px-3 py-2 ${size}">
    <p class="truncate font-medium">${user.displayName || "Your account"}</p>
    <p class="truncate text-base-content/70">${user.email ?? "Guest"}</p>
  </div>
  <ul class="${menuClass} ${size} border-t pt-1">
    <li>
      <a href="/profile">${userIcon} Profile</a>
    </li>
    <li>
      <button hx-post="/web/auth/logout">${logoutIcon} Log out</button>
    </li>
  </ul>
`;

// --- MAIN NAVBAR ---

interface NavBarProps {
  appName: string;
  user?: PropsUser | null;
  currentPath?: string;
  accessGateEnabled?: boolean;
  kitNavigation?: KitNavItem[];
}

/**
 * The top bar: the brand and the links on the left, account on the right.
 * Both menus are native popovers (HyperUI's mobile menu, daisyUI's dropdown):
 * they open from a button with no script, and Escape or a click outside
 * closes them. Where the browser cannot anchor a popover to its button yet,
 * daisyUI opens the account menu in the middle of the screen instead.
 */
export const NavBar = ({
  appName,
  user,
  currentPath,
  accessGateEnabled,
  kitNavigation,
}: NavBarProps) => {
  const menuItems = getMenuItems(user, accessGateEnabled, kitNavigation);
  const adminLinks = menuItems.filter((item) => item.admin);
  const pages = menuItems.filter((item) => !item.admin);
  const compact = menuItems.length > 5 || adminLinks.length > 0;
  const mobileOnly = compact ? "" : "lg:hidden";

  const isActive = (to: string) => {
    if (to === "/") return currentPath === to;
    return currentPath?.startsWith(to) ?? false;
  };
  const current = (to: string) => (isActive(to) ? html`aria-current="page"` : "");
  const onAuthPage = (path: string) => currentPath?.startsWith(path) ?? false;

  return html`
    <header class="fixed inset-x-0 top-0 z-40 border-b bg-base-200">
      <!-- h-16 (4rem), which main's pt-16 clears. -->
      <div class="d-navbar mx-auto h-16 min-h-16 max-w-6xl gap-4 px-4 py-0">
        <div class="d-navbar-start w-auto flex-1 gap-8">
          <a
            href="/"
            class="flex h-11 items-center rounded-lg font-semibold focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            ${appName}
          </a>
          ${
            menuItems.length && !compact
              ? html`<nav aria-label="Main" class="hidden lg:block">
                  <ul class="flex items-center gap-1">
                    ${menuItems.map(
                      (item) => html`
                        <li>
                          <a
                            href="${item.to}"
                            ${current(item.to)}
                            class="inline-flex h-11 items-center rounded-lg px-3 text-sm font-medium text-base-content/70 transition-colors hover:bg-base-300 hover:text-base-content focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none aria-[current=page]:bg-base-300 aria-[current=page]:font-semibold aria-[current=page]:text-base-content"
                            >${item.name}</a
                          >
                        </li>
                      `,
                    )}
                  </ul>
                </nav>`
              : ""
          }
        </div>

        <div class="d-navbar-end w-auto gap-2">
          ${
            user
              ? compact
                ? ""
                : html`
                    <button
                      type="button"
                      popovertarget="account-menu"
                      aria-expanded="false"
                      style="anchor-name: --account-menu"
                      class="-mr-1 hidden size-11 items-center justify-center rounded-lg transition-colors hover:bg-base-300 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none lg:inline-flex"
                    >
                      <span class="sr-only">Account menu</span>
                      <span
                        class="flex size-9 items-center justify-center rounded-lg border bg-base-100 text-xs font-semibold"
                        aria-hidden="true"
                        >${initials(user)}</span
                      >
                    </button>
                    <div
                      id="account-menu"
                      popover
                      style="position-anchor: --account-menu"
                      class="d-dropdown d-dropdown-end w-64 rounded-lg border bg-base-100 p-1 shadow-md supports-[position-area:bottom]:mt-3.5"
                    >
                      ${accountItems(user)}
                    </div>
                  `
              : html`
                  <div class="hidden items-center gap-2 lg:flex">
                    ${
                      onAuthPage("/login")
                        ? ""
                        : html`<a href="/login" class="${button("ghost", "square")}">Sign in</a>`
                    }
                    ${
                      onAuthPage("/register")
                        ? ""
                        : html`<a href="/register" class="${button("outline", "square")}"
                            >Create account</a
                          >`
                    }
                  </div>
                `
          }

          <button
            type="button"
            id="mobile-menu-toggle"
            popovertarget="mobile-menu"
            aria-expanded="false"
            aria-controls="mobile-menu"
            class="group -mr-3 inline-flex size-11 items-center justify-center rounded-lg transition-colors hover:bg-base-300 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${mobileOnly}"
          >
            <span class="sr-only">Menu</span>
            ${menuIcon} ${closeIcon}
          </button>
        </div>
      </div>
      <nav
        id="mobile-menu"
        popover
        aria-label="${compact ? "Main" : "Mobile"}"
        class="inset-x-0 top-16 bottom-auto m-0 max-h-[calc(100dvh-4rem)] w-full border-0 border-b bg-base-200 p-4 text-base-content shadow-md transition-[opacity,translate,display,overlay] transition-discrete duration-150 not-open:-translate-y-1 not-open:opacity-0 starting:open:-translate-y-1 starting:open:opacity-0 motion-reduce:transition-none ${mobileOnly}"
      >
        <div class="mx-auto max-w-6xl">
          <div class="grid gap-4 ${adminLinks.length && pages.length ? "sm:grid-cols-2" : ""}">
            ${pages.length ? menuSection("Pages", pages, current) : ""}
            ${adminLinks.length ? menuSection("Administration", adminLinks, current) : ""}
          </div>
          ${
          user
            ? html`<div class="${menuItems.length ? "mt-4 border-t pt-2" : ""}">
                ${accountItems(user, "text-base")}
              </div>`
            : html`<div class="${menuItems.length ? "mt-4 border-t pt-4" : ""} flex gap-2">
                ${
                  onAuthPage("/login")
                    ? ""
                    : html`<a href="/login" class="${button("ghost", "square")} flex-1">Sign in</a>`
                }
                ${
                  onAuthPage("/register")
                    ? ""
                    : html`<a href="/register" class="${button("outline", "square")} flex-1"
                        >Create account</a
                      >`
                }
              </div>`
        }
        </div>
      </nav>

      <script>
        // A popover's button does not report whether it is open; this keeps
        // aria-expanded in step (HyperUI's script, for both menus).
        document.querySelectorAll("header [popovertarget]").forEach((button) => {
          const menu = document.getElementById(button.getAttribute("popovertarget"));
          menu?.addEventListener("toggle", (e) =>
            button.setAttribute("aria-expanded", String(e.newState === "open")),
          );
        });
      </script>
    </header>
  `;
};
