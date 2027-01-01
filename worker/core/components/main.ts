import "../../index.css";
import { siteIslands } from "../../site/client";

// HTMX first: it wires itself up on DOMContentLoaded, and this module is
// deferred, so importing it here still runs before that fires. Bundled rather
// than loaded from a CDN so the app has no third-party runtime dependency and
// works offline and behind a strict CSP.
import "htmx.org";

import { renderIcons } from "./lib/icons";
// Scroll reveals and page transitions; inert under reduced motion.
import "./lib/motion";
// GSAP timelines registered with registerAnimation(): started and reverted
// around HTMX swaps. GSAP loads only on a page that has a match.
import "./lib/animations";

import "./ui/AppToaster";
import "./ui/ThemeProvider";
import "./ui/ThemeToggle";
import "./ui/NavUserMenu";
// First-party analytics: idle until the visitor allows performance cookies.
import "./analytics";

/**
 * Components only some pages use — sign-in, registration, the profile —
 * loaded when one of their elements is actually on the page.
 *
 * They pull in the QR-code library and the WebAuthn client, roughly a third
 * of the bundle, and every public visitor would otherwise download and parse
 * them on every page for nothing. Checked again after each HTMX swap, since a
 * fragment can bring one in; the element upgrades itself the moment its
 * module defines it.
 *
 * Site islands are registered separately in worker/site/client.ts.
 */
const ISLANDS: Record<string, () => Promise<unknown>> = {
  ...siteIslands,
  "auth-login": () => import("./auth/AuthLogin"),
  "auth-register": () => import("./auth/AuthRegister"),
  "totp-setup-button": () => import("./auth/TotpSetupButton"),
  "profile-editable-name": () => import("./ui/ProfileIslands"),
  "profile-password-modal": () => import("./ui/ProfileIslands"),
  "profile-passkey-button": () => import("./ui/ProfileIslands"),
  "profile-phone-verify": () => import("./ui/ProfileIslands"),
  "profile-sms-2fa": () => import("./ui/ProfileIslands"),
  "profile-remove-button": () => import("./ui/ProfileIslands"),
  "profile-delete-modal": () => import("./ui/ProfileIslands"),
};

const loadIslands = (root: ParentNode = document) => {
  for (const [tag, load] of Object.entries(ISLANDS)) {
    if (!customElements.get(tag) && root.querySelector(tag)) {
      load().catch((err) => console.error(`[islands] could not load <${tag}>:`, err));
    }
  }
};

/**
 * A form inside an island is sent by the island's own handler. Until the
 * island's module arrives (the sign-in islands are a large chunk) there is no
 * handler, and the browser would send the form itself: a full page POST that
 * lands back where it started, with what was typed lost. So hold the submit,
 * load the island, and send the same form again once its handler is there.
 * Capture phase on document, so it runs before HTMX's boost on the form.
 */
document.addEventListener(
  "submit",
  (event) => {
    const form = event.target as HTMLFormElement;
    const island = form.closest?.(Object.keys(ISLANDS).join(","));
    if (!island || customElements.get(island.localName)) return;
    event.preventDefault();
    event.stopPropagation();
    const submitter = (event as SubmitEvent).submitter;
    loadIslands();
    customElements.whenDefined(island.localName).then(() =>
      // After the upgrade, which is where the island attaches its handlers.
      setTimeout(() => {
        if (!form.isConnected) return;
        form.requestSubmit(submitter && submitter.closest("form") === form ? submitter : null);
      }),
    );
  },
  true,
);

declare global {
  interface Window {
    /**
     * Exposed for the inline scripts the server renders — `NavBar.tsx` toggles
     * theme icons and needs to re-render them, and it cannot import from this
     * bundle. Deliberately the only global this file adds.
     */
    renderIcons?: typeof renderIcons;
  }
}

window.renderIcons = renderIcons;

// Render icons for markup HTMX just swapped in.
document.addEventListener("htmx:after:swap", () => {
  renderIcons();
  loadIslands();
});

// And for the server-rendered page itself.
document.addEventListener("DOMContentLoaded", () => {
  renderIcons();
  loadIslands();
});

const showRequestError = () => {
  window.dispatchEvent(
    new CustomEvent("toast", {
      detail: {
        message: "Something went wrong",
        description: "Please try again or contact support if the problem persists.",
        type: "error",
        duration: 5000,
      },
    }),
  );
};

document.addEventListener("htmx:before:swap", (event) => {
  const { ctx } = event.detail;
  // htmx has resolved hx-status by now, so an intentional error fragment
  // can render without also showing a generic error toast.
  if (ctx.swap !== "none" || !ctx.response || ctx.response.status < 400) return;
  event.preventDefault();
  const trigger = ctx.response.headers.get("HX-Trigger");
  if (trigger?.startsWith("{")) {
    try {
      if (JSON.parse(trigger).toast) return;
    } catch {
      // Fall back to the generic toast if the response header is malformed.
    }
  }
  showRequestError();
});

document.addEventListener("htmx:error", ({ detail }) => {
  if (detail.ctx) showRequestError();
});

document.addEventListener("click", (event) => {
  // 1. Find all details elements that are currently open. A disclosure that
  //    holds content rather than a menu (a list of people, past sessions)
  //    carries data-stay-open and is left as the reader set it.
  const openDetails = document.querySelectorAll("details[open]:not([data-stay-open])");
  const target = event.target as Node;

  openDetails.forEach((details) => {
    // 2. Check if the click happened INSIDE the current details element
    const isClickInside = details.contains(target);

    // 3. If the click was OUTSIDE, remove the open attribute to close it
    if (!isClickInside) {
      details.removeAttribute("open");
    }
  });
});

/**
 * Lazily load per-page Web Components here so the shared bundle stays small:
 *
 *   const initPageModules = () => {
 *     import("./ui/YourFilters");
 *   };
 *   document.addEventListener("DOMContentLoaded", initPageModules);
 */
