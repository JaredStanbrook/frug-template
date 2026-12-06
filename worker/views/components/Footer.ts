// Adapted from HyperUI marketing/footers #5 (MIT) https://hyperui.dev/components/marketing/footers
// Adapted from HyperUI marketing/footers #6 (MIT) https://hyperui.dev/components/marketing/footers
import { html, raw } from "hono/html";
import type { PropsUser } from "@server/schema/auth.schema";
import { BrandMark } from "./BrandMark";
import { ThemeSwitch } from "./ThemeSwitch";
import { getMenuItems } from "./NavBar";

interface FooterProps {
  appName: string;
  tagline?: string;
  user?: PropsUser | null;
  /** True when the site offers optional cookies: the link then reopens the choice. */
  cookieChoice?: boolean;
}

const link =
  "inline-flex min-h-11 items-center text-sm text-base-content/70 underline-offset-4 transition-colors " +
  "hover:text-base-content hover:underline focus-visible:outline-2 " +
  "focus-visible:outline-offset-2 focus-visible:outline-primary";

const column = (id: string, title: string, items: unknown) => html`
  <nav aria-labelledby="footer-${id}">
    <h2 id="footer-${id}" class="text-sm font-semibold">${title}</h2>
    <ul class="mt-2">
      ${items}
    </ul>
  </nav>
`;

/**
 * The site footer: the brand beside columns of links (HyperUI's company-info
 * footer), then a slim bar with the copyright, the theme switch and a way
 * back to the top (HyperUI's slim footer).
 *
 * The Pages column is the nav's own links (`menuConfig` in NavBar.tsx) after
 * Home, so the two never disagree. Add a column here for anything the nav
 * does not carry (a contact address, a status page, the source).
 */
export const Footer = ({ appName, tagline, user, cookieChoice }: FooterProps) => html`
  <footer class="mt-20">
    <div class="ruler h-2" aria-hidden="true"></div>
    <div class="mx-auto max-w-6xl px-4 pt-12 pb-8">
      <div class="grid gap-10 lg:grid-cols-3">
        <div class="space-y-3">
          <a
            href="/"
            class="inline-flex items-center gap-2.5 rounded-lg font-display text-xl leading-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            ${BrandMark({ class: "h-6 w-6" })} ${appName}
          </a>
          ${tagline ? html`<p class="max-w-xs text-sm text-base-content/70">${tagline}</p>` : ""}
        </div>
        <div class="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-2">
          ${column(
            "pages",
            "Pages",
            [{ to: "/", name: "Home" }, ...getMenuItems(user)].map(
              (item) => html`<li><a href="${item.to}" class="${link}">${item.name}</a></li>`,
            ),
          )}
          ${column(
            "account",
            "Account",
            user
              ? html`<li><a href="/profile" class="${link}">Profile</a></li>
                  <li>
                    <button hx-post="/web/auth/logout" class="${link}">Log out</button>
                  </li>`
              : html`<li><a href="/login" class="${link}">Sign in</a></li>
                  <li><a href="/register" class="${link}">Create account</a></li>`,
          )}
          ${column(
            "legal",
            "Legal",
            html`<li>
              <a
                href="/cookies"
                ${cookieChoice ? raw("data-cookie-preferences") : ""}
                class="${link}"
                >${cookieChoice ? "Cookie preferences" : "Cookies"}</a
              >
            </li>`,
          )}
        </div>
      </div>
    </div>
    <div class="border-t">
      <div
        class="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
      >
        <p class="text-sm text-base-content/70">&copy; ${new Date().getFullYear()} ${appName}</p>
        <div class="flex items-center justify-between gap-6 sm:justify-end">
          ${ThemeSwitch()}
          <a href="#top" class="${link} gap-1 font-medium text-base-content">
            Back to top
            <svg
              aria-hidden="true"
              xmlns="http://www.w3.org/2000/svg"
              class="size-5"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fill-rule="evenodd"
                d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z"
                clip-rule="evenodd"
              />
            </svg>
          </a>
        </div>
      </div>
    </div>
  </footer>
`;
