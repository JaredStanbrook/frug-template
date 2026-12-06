import { html, raw } from "hono/html";
import type { FC, Child } from "hono/jsx";
import { type PropsUser } from "@server/schema/auth.schema";
import type { AppConfig } from "@server/config/app.config";
import { jsonLdScript, type ResolvedMeta } from "@server/lib/seo";
import { NavBar } from "./components/NavBar";
import { ThemeSwitch } from "./components/ThemeSwitch";
import { BrandMark } from "./components/Guilloche";
import { CookieConsent } from "./components/CookieConsent";
import type { OptionalCategory } from "@server/config/cookies.config";
import { CONSENT_SCRIPT, type Consent } from "@server/lib/consent";

interface LayoutProps {
  meta: ResolvedMeta;
  children?: Child;
  app: AppConfig;
  user?: PropsUser | null;
  currentPath?: string;
  headExtra?: Child;
  /** The optional cookie categories the site offers, and the visitor's choice. */
  cookies?: { offered: OptionalCategory[]; consent: Consent | null };
  /**
   * Appended to the stylesheet URL so each deploy gets a new one. Its file
   * name is fixed (`static/main.css`), so without it the stylesheet could not
   * be cached for long; with it, `public/_headers` caches it for a year and a
   * deploy still reaches every browser at once. See lib/asset-version.ts.
   *
   * Not appended to `client.js`: the lazily loaded chunks import shared code
   * back from `/static/client.js` by that exact URL, and a browser treats
   * `client.js?v=…` as a different module — so it would run the bundle twice,
   * and the second run fails to re-register its custom elements.
   */
  assetVersion: string;
}

export const Layout: FC<LayoutProps> = (props) => {
  const isProd = import.meta.env ? import.meta.env.PROD : true;

  return html`
    <!DOCTYPE html>
    <html lang="${props.meta.locale}">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${props.meta.title}</title>
        ${
          props.meta.description
            ? html`<meta name="description" content="${props.meta.description}" />`
            : ""
        }

        <!-- Points every variant of this page (trailing slash, ?q=…, utm tags)
             at one address, so a crawler ranks one page instead of splitting
             its signals across near-duplicates. -->
        <link rel="canonical" href="${props.meta.canonical}" />
        ${props.meta.noindex ? html`<meta name="robots" content="noindex, follow" />` : ""}

        <!-- Link previews. Without these a shared URL renders as a bare link. -->
        <meta property="og:type" content="${props.meta.type}" />
        <meta property="og:title" content="${props.meta.title}" />
        <meta property="og:url" content="${props.meta.canonical}" />
        <meta property="og:site_name" content="${props.meta.siteName}" />
        <meta property="og:locale" content="${props.meta.locale.replace("-", "_")}" />
        ${
          props.meta.description
            ? html`<meta property="og:description" content="${props.meta.description}" />`
            : ""
        }
        ${
          props.meta.image
            ? html`<meta property="og:image" content="${props.meta.image}" />
                <meta property="og:image:alt" content="${props.meta.siteName}" />
                <meta name="twitter:card" content="summary_large_image" />`
            : html`<meta name="twitter:card" content="summary" />`
        }
        <meta name="twitter:title" content="${props.meta.title}" />
        ${
          props.meta.description
            ? html`<meta name="twitter:description" content="${props.meta.description}" />`
            : ""
        }
        ${props.meta.jsonLd.map(
          (data) =>
            html`<script type="application/ld+json">
              ${raw(jsonLdScript(data))}
            </script>`,
        )}

        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <!-- The one font file (every weight and width). Without a preload the
             browser only discovers it after parsing the stylesheet, and the
             headline visibly swaps. crossorigin is required even same-origin. -->
        <link
          rel="preload"
          href="/fonts/archivo-variable.woff2"
          as="font"
          type="font/woff2"
          crossorigin
        />
        ${
          isProd
            ? html`<link rel="stylesheet" href="/static/main.css?v=${props.assetVersion}" />`
            : html`<link rel="stylesheet" href="/worker/index.css" />`
        }
        <script
          type="module"
          src="${isProd ? "/static/client.js" : "/worker/components/main.ts"}"
        ></script>
        <!-- Before any other script: cookieConsent.allows() (worker/lib/consent.ts). -->
        <script>
          ${raw(CONSENT_SCRIPT)};
        </script>
        ${props.headExtra}
      </head>
      <body class="bg-background text-foreground antialiased min-h-screen font-sans flex flex-col">
        <theme-provider defaultTheme="system"></theme-provider>

        ${
          props.meta.standalone
            ? ""
            : props.meta.bare
              ? html`<header>
                  <div
                    class="mx-auto flex h-14 max-w-6xl items-center gap-2.5 px-4 font-display text-xl leading-none"
                  >
                    ${BrandMark()} ${props.app.name}
                  </div>
                  <div class="guilloche-edge h-2" aria-hidden="true"></div>
                </header>`
              : NavBar({
                  appName: props.app.name,
                  user: props.user,
                  currentPath: props.currentPath,
                })
        }

        <!-- pt-16 clears the FIXED NavBar (4rem with its edge). Without it the top of every
             page renders underneath the bar. A bare page has no NavBar, so it
             needs no offset. -->
        <main
          hx-boost="true"
          id="main-content"
          class="relative flex-grow w-full ${props.meta.bare || props.meta.standalone ? "" : "pt-16"}"
        >
          ${props.children}
        </main>
        <div id="modal-container"></div>

        <app-toaster></app-toaster>
        ${
          props.meta.bare || props.meta.standalone
            ? ""
            : html`<footer class="mt-20 overflow-hidden">
                <div class="guilloche-edge h-2" aria-hidden="true"></div>
                <div
                  class="mx-auto flex max-w-6xl flex-col gap-4 px-4 pt-8 pb-6 md:flex-row md:items-center md:justify-between"
                >
                  <div class="space-y-1">
                    <p class="font-display text-xl leading-none">${props.app.name}</p>
                    <p class="text-sm text-muted-foreground">
                      ${props.app.tagline || props.app.name}
                    </p>
                  </div>
                  <div class="flex items-center gap-4">
                    <a
                      href="/cookies"
                      ${props.cookies?.offered.length ? raw("data-cookie-preferences") : ""}
                      class="inline-flex min-h-11 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                      >${props.cookies?.offered.length ? "Cookie preferences" : "Cookies"}</a
                    >
                    ${ThemeSwitch()}
                  </div>
                </div>
                <!-- The site's name engraved across the foot of the page, cut
                     by its edge. Decoration only: the name is said above. -->
                <p
                  aria-hidden="true"
                  class="font-display mx-auto -mb-[0.24em] max-w-6xl select-none whitespace-nowrap px-4 text-[min(24vw,17rem)] leading-none text-transparent [-webkit-text-stroke:1px_var(--engrave)]"
                >
                  ${props.app.name}
                </p>
              </footer>`
        }
        ${
          props.meta.bare || props.meta.standalone || !props.cookies
            ? ""
            : CookieConsent(props.cookies)
        }
      </body>
    </html>
  `;
};
