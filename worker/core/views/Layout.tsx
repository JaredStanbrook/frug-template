import { html, raw } from "hono/html";
import type { FC, Child } from "hono/jsx";
import { type PropsUser } from "@server/schema/auth.schema";
import type { AppConfig } from "@server/config/app.config";
import { jsonLdScript, type ResolvedMeta } from "@server/lib/seo";
import { NavBar } from "./components/NavBar";
import { Footer } from "./components/Footer";
import { CookieConsent } from "./components/CookieConsent";
import type { OptionalCategory } from "@server/config/cookies.config";
import { CONSENT_SCRIPT, type Consent } from "@server/lib/consent";
import { MOTION_SCRIPT } from "@server/lib/motion";
import { THEME_SCRIPT } from "@server/lib/theme";

import type { KitNavItem } from "@server/lib/kits";

interface LayoutProps {
  meta: ResolvedMeta;
  children?: Child;
  app: AppConfig;
  user?: PropsUser | null;
  currentPath?: string;
  accountHome?: string;
  kitNavigation?: KitNavItem[];
  accessGateEnabled?: boolean;
  /** Set on a starter kit's pages: styles its bare HTML (worker/index.css). */
  kit?: string;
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
        <!-- Before the stylesheet and first paint: light or dark (worker/core/lib/theme.ts). -->
        <script>
          ${raw(THEME_SCRIPT)};
        </script>
        ${
          isProd
            ? html`<link rel="stylesheet" href="/static/main.css?v=${props.assetVersion}" />`
            : html`<link rel="stylesheet" href="/worker/index.css" />`
        }
        <!-- Generic HTTP error responses should leave the current view in place. -->
        <meta name="htmx-config" content='{"noSwap":[204,304,"4xx","5xx"]}' />
        <script
          type="module"
          src="${isProd ? "/static/client.js" : "/worker/core/components/main.ts"}"
        ></script>
        <!-- Before any other script: cookieConsent.allows() (worker/core/lib/consent.ts). -->
        <script>
          ${raw(CONSENT_SCRIPT)};
        </script>
        <!-- Before first paint: whether this visit gets motion (worker/core/lib/motion.ts). -->
        <script>
          ${raw(MOTION_SCRIPT)};
        </script>
        ${props.headExtra}
      </head>
      <body
        id="top"
        class="bg-base-200 text-base-content antialiased min-h-screen font-sans flex flex-col"
      >
        <theme-provider defaultTheme="system"></theme-provider>

        ${
          props.meta.standalone
            ? ""
            : props.meta.bare
              ? html`<header class="border-b">
                  <div class="mx-auto flex h-16 max-w-6xl items-center px-4 font-semibold">
                    ${
                      props.accountHome
                        ? html`<a href="${props.accountHome}">${props.app.name}</a>`
                        : props.app.name
                    }
                  </div>
                </header>`
              : NavBar({
                  appName: props.app.name,
                  user: props.user,
                  currentPath: props.currentPath,
                  accessGateEnabled: props.accessGateEnabled,
                  kitNavigation: props.kitNavigation,
                })
        }

        <!-- pt-16 clears the FIXED NavBar (4rem with its edge). Without it the top of every
             page renders underneath the bar. A bare page has no NavBar, so it
             needs no offset. -->
        <main
          hx-boost:inherited="${props.accountHome ? "false" : "true"}"
          id="main-content"
          ${props.kit ? html`data-kit="${props.kit}"` : ""}
          class="relative flex-grow w-full ${props.meta.bare || props.meta.standalone ? "" : "pt-16"}"
        >
          ${props.children}
        </main>
        ${
          props.meta.bare || props.meta.standalone
            ? ""
            : Footer({
                appName: props.app.name,
                tagline: props.app.tagline,
                user: props.user,
                cookieChoice: !!props.cookies?.offered.length,
                accessGateEnabled: props.accessGateEnabled,
                kitNavigation: props.kitNavigation,
              })
        }
        ${
          props.meta.bare || props.meta.standalone || !props.cookies
            ? ""
            : CookieConsent(props.cookies)
        }
        <!-- After the footer, not between it and <main>: in a column with a gap,
             these empty elements would each add one above the footer. -->
        <div id="modal-container"></div>
        <app-toaster></app-toaster>
      </body>
    </html>
  `;
};
