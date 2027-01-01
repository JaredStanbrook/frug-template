// Adapted from HyperUI marketing/footers #5 (MIT) https://hyperui.dev/components/marketing/footers
// Adapted from HyperUI marketing/footers #6 (MIT) https://hyperui.dev/components/marketing/footers
import { html, raw } from "hono/html";
import type { PropsUser } from "@server/schema/auth.schema";
import { ThemeSwitch } from "./ThemeSwitch";
import type { KitNavItem } from "@server/lib/kits";
import { getMenuItems } from "./NavBar";

interface FooterProps {
  appName: string;
  tagline?: string;
  user?: PropsUser | null;
  accessGateEnabled?: boolean;
  kitNavigation?: KitNavItem[];
  /** True when the site offers optional cookies: the link then reopens the choice. */
  cookieChoice?: boolean;
}

const link =
  "inline-flex min-h-11 cursor-pointer items-center rounded-lg text-sm text-base-content/70 " +
  "underline-offset-4 transition-colors hover:text-base-content hover:underline " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const column = (title: string, items: unknown) => html`
  <div>
    <h2 class="text-sm font-semibold">${title}</h2>
    <ul class="mt-1">
      ${items}
    </ul>
  </div>
`;

const chevronUp = html`<svg
  xmlns="http://www.w3.org/2000/svg"
  fill="none"
  viewBox="0 0 24 24"
  stroke-width="1.5"
  stroke="currentColor"
  class="size-4 transition-transform duration-200 ease-in-out motion-safe:group-hover:-translate-y-0.5"
  aria-hidden="true"
>
  <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 15.75 7.5-7.5 7.5 7.5" />
</svg>`;

/**
 * The site footer: the brand beside columns of links (HyperUI's company-info
 * footer), then a slim bar with the copyright, the cookie link, the theme
 * switch and a way back to the top (HyperUI's slim footer).
 *
 * The Pages column is the nav's own links (`menuConfig` in NavBar.tsx), so the
 * two never disagree, and it is left out when the nav has none. Add a column
 * here for anything the nav does not carry (a contact address, a status page,
 * the source); columns size to their content and wrap on a phone.
 */
export const Footer = ({
  appName,
  tagline,
  user,
  cookieChoice,
  accessGateEnabled,
  kitNavigation,
}: FooterProps) => {
  const items = getMenuItems(user, accessGateEnabled, kitNavigation);
  const pages = items.filter((item) => !item.admin);
  const adminLinks = items.filter((item) => item.admin);

  return html`
    <footer class="mt-10 border-t">
      <div class="mx-auto max-w-6xl px-4 pt-10 pb-8">
        <div class="grid gap-8 lg:grid-cols-3">
          <div class="space-y-1">
            <a
              href="/"
              class="inline-flex min-h-11 items-center rounded-lg font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              ${appName}
            </a>
            ${tagline ? html`<p class="max-w-xs text-sm text-base-content/70">${tagline}</p>` : ""}
          </div>
          <nav
            aria-label="Footer"
            class="flex flex-col flex-wrap gap-x-16 gap-y-8 sm:flex-row lg:col-span-2 lg:justify-end"
          >
            ${
              pages.length
                ? column(
                    "Pages",
                    pages.map(
                      (item) =>
                        html`<li><a href="${item.to}" class="${link}">${item.name}</a></li>`,
                    ),
                  )
                : ""
            }
            ${
              adminLinks.length
                ? column(
                    "Administration",
                    adminLinks.map(
                      (item) =>
                        html`<li><a href="${item.to}" class="${link}">${item.name}</a></li>`,
                    ),
                  )
                : ""
            }
            ${column(
              "Account",
              user
                ? html`<li><a href="/profile" class="${link}">Profile</a></li>
                    <li>
                      <button hx-post="/web/auth/logout" class="${link}">Log out</button>
                    </li>`
                : html`<li><a href="/login" class="${link}">Sign in</a></li>
                    <li><a href="/register" class="${link}">Create account</a></li>`,
            )}
          </nav>
        </div>
      </div>
      <div class="border-t">
        <div
          class="mx-auto flex max-w-6xl flex-col px-4 py-2 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex items-center gap-x-6">
            <p class="text-sm text-base-content/70">
              &copy; ${new Date().getFullYear()} ${appName}
            </p>
            <a href="/cookies" ${cookieChoice ? raw("data-cookie-preferences") : ""} class="${link}"
              >${cookieChoice ? "Cookie preferences" : "Cookies"}</a
            >
          </div>
          <div class="-ml-3.5 flex items-center justify-between gap-6 sm:ml-0 sm:justify-end">
            ${ThemeSwitch()}
            <a href="#top" class="${link} group gap-1">Back to top ${chevronUp}</a>
          </div>
        </div>
      </div>
    </footer>
  `;
};
