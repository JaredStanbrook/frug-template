// worker/core/views/components/CookieConsent.tsx
//
// The cookie banner and the preferences dialog. Both post to /cookies
// (worker/core/routes/cookies.tsx), which saves the choice and sends this block
// back re-rendered, so the banner goes once a choice is made. Without
// JavaScript the forms post normally and the visitor lands back where they
// were; "Cookie preferences" is then a link to the /cookies page.
//
// The banner sits along the bottom of the screen and covers nothing else: no
// overlay, no blocked page. The dialog opens only when asked for.

import type { FC } from "hono/jsx";
import {
  CATEGORY_INFO,
  COOKIES,
  type CookieCategory,
  type OptionalCategory,
} from "../../config/cookies.config";
import type { Consent } from "../../lib/consent";

const button =
  "inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const primary = `${button} bg-primary text-primary-content hover:bg-primary/90`;
const outline = `${button} border border-base-content/50 bg-base-200 hover:bg-base-300 hover:text-base-content`;

/** The posting attributes both forms share. */
const formAttrs = {
  method: "post" as const,
  action: "/cookies",
  "hx-post": "/cookies",
  "hx-target": "#cookie-consent",
  "hx-swap": "outerHTML",
};

/** A switch: a checkbox drawn as a sliding toggle, 44 px tall to tap. */
const Toggle = ({ name, checked, label }: { name: string; checked: boolean; label: string }) => (
  <label class="relative inline-flex h-11 shrink-0 cursor-pointer items-center">
    <input type="checkbox" name={name} value="on" checked={checked} class="peer sr-only" />
    <span class="sr-only">{label}</span>
    <span
      class="h-6 w-11 rounded-full bg-base-content/50 transition-colors peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2"
      aria-hidden="true"
    ></span>
    <span
      class="absolute left-0.5 h-5 w-5 rounded-full bg-base-200 shadow-sm transition-transform peer-checked:translate-x-5"
      aria-hidden="true"
    ></span>
  </label>
);

const CookieList = ({ category }: { category: CookieCategory }) => {
  const list = COOKIES.filter((c) => c.category === category);
  return (
    <details class="group mt-2 text-sm">
      {/* inline-flex drops the browser's disclosure arrow, so draw one. */}
      <summary class="inline-flex min-h-11 cursor-pointer items-center gap-1 font-medium text-base-content/70 hover:text-base-content">
        <i
          data-lucide="chevron-right"
          class="h-4 w-4 transition-transform group-open:rotate-90"
          aria-hidden="true"
        ></i>
        {list.length ? `${list.length} used on this site` : "None used on this site yet"}
      </summary>
      {list.length ? (
        <ul class="mt-1 space-y-2 border-l-2 border-base-content/12 pl-3">
          {list.map((c) => (
            <li>
              <code class="text-base-content">{c.name}</code>
              {c.storage === "local storage" ? " (local storage)" : ""}: {c.purpose}{" "}
              <span class="text-base-content/70">{c.duration}.</span>
            </li>
          ))}
        </ul>
      ) : null}
    </details>
  );
};

/** Every category, each with its switch, and the buttons to save. */
export const CookiePreferencesForm = ({
  offered,
  consent,
}: {
  offered: OptionalCategory[];
  consent: Consent | null;
}) => (
  <form {...formAttrs} class="space-y-1">
    <section class="border-b border-base-content/12 py-3">
      <div class="flex items-center justify-between gap-4">
        <h3 class="font-semibold">{CATEGORY_INFO.necessary.label}</h3>
        <span class="text-sm font-medium text-base-content/70">Always on</span>
      </div>
      <p class="mt-1 text-sm text-base-content/70">{CATEGORY_INFO.necessary.description}</p>
      <CookieList category="necessary" />
    </section>
    {offered.map((cat) => (
      <section class="border-b border-base-content/12 py-3">
        <div class="flex items-center justify-between gap-4">
          <h3 class="font-semibold">{CATEGORY_INFO[cat].label}</h3>
          <Toggle
            name={cat}
            checked={consent?.[cat] ?? false}
            label={`Allow ${CATEGORY_INFO[cat].label.toLowerCase()} cookies`}
          />
        </div>
        <p class="mt-1 text-sm text-base-content/70">{CATEGORY_INFO[cat].description}</p>
        <CookieList category={cat} />
      </section>
    ))}
    <div class="flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end">
      <button type="submit" name="choice" value="reject" class={outline}>
        Reject all
      </button>
      <button type="submit" name="choice" value="custom" class={outline}>
        Confirm my choices
      </button>
      <button type="submit" name="choice" value="accept" class={primary}>
        Accept all
      </button>
    </div>
  </form>
);

/**
 * The banner (until a choice is made) and the dialog behind "Cookie
 * preferences". Renders nothing when the site offers no optional category.
 */
export const CookieConsent: FC<{ offered: OptionalCategory[]; consent: Consent | null }> = ({
  offered,
  consent,
}) =>
  offered.length === 0 ? (
    <div id="cookie-consent"></div>
  ) : (
    <div id="cookie-consent">
      {consent ? null : (
        // Room at the foot of the page, so the fixed banner covers nothing
        // that cannot be scrolled clear of it.
        <div class="h-96 md:h-40" aria-hidden="true"></div>
      )}
      {consent ? null : (
        <section
          class="fixed inset-x-0 bottom-0 z-50 border-t border-base-content/12 bg-base-100 text-base-content shadow-lg"
          aria-label="Cookies"
        >
          <div class="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:gap-6">
            <div class="text-sm leading-relaxed md:flex-1">
              <h2 class="font-semibold">Our site uses cookies</h2>
              <p class="mt-1 text-base-content/70">
                Like most websites, we use cookies to make our site work the way you expect it to,
                improve your experience on our site, analyse site usage, and assist in our marketing
                efforts. By choosing “Accept all cookies”, you agree to the storing of all
                categories of cookies on your device. If you wish to accept or reject some
                categories of cookies, please click “Cookie preferences”.{" "}
                <a href="/cookies" class="underline underline-offset-4 hover:text-base-content">
                  Cookie policy
                </a>
              </p>
            </div>
            <form {...formAttrs} class="flex flex-wrap items-center gap-2">
              <a href="/cookies" data-cookie-preferences class={outline}>
                Cookie preferences
              </a>
              <button type="submit" name="choice" value="reject" class={outline}>
                Reject all
              </button>
              <button type="submit" name="choice" value="accept" class={primary}>
                Accept all cookies
              </button>
            </form>
          </div>
        </section>
      )}
      <dialog
        id="cookie-preferences"
        aria-labelledby="cookie-preferences-title"
        class="m-auto w-[min(36rem,calc(100%-2rem))] max-h-[85vh] overflow-y-auto rounded-xl border border-base-content/12 bg-base-100 p-0 text-base-content shadow-lg backdrop:bg-base-content/40"
      >
        <div class="p-5 sm:p-6">
          <div class="flex items-start justify-between gap-4">
            <h2 id="cookie-preferences-title" class="text-xl font-semibold">
              Cookie preferences
            </h2>
            <form method="dialog">
              <button
                class="-mr-2 -mt-2 inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-base-300"
                aria-label="Close"
              >
                <i data-lucide="x" class="h-5 w-5"></i>
              </button>
            </form>
          </div>
          <p class="mt-2 text-sm text-base-content/70">
            Choose which cookies this site may use. You can change this at any time from “Cookie
            preferences” at the foot of every page.
          </p>
          <CookiePreferencesForm offered={offered} consent={consent} />
        </div>
      </dialog>
    </div>
  );
