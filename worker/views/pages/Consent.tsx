import type { FC } from "hono/jsx";
import type { ConsentDescription } from "@cloudflare/workers-oauth-provider";
import { button } from "@views/components/button";

/** One scope as the consent page lists it. */
export type ScopeChoice = { scope: string; write: boolean; label: string };

const card = "mx-auto max-w-lg px-4 py-16";

/**
 * The OAuth consent page for an MCP client. Every string from the client
 * (name, URIs) is rendered through JSX, which escapes it. Forms opt out of
 * hx-boost: the approval ends in a redirect to the client's own URI, which an
 * XHR must not follow.
 */
export const ConsentPage: FC<{
  consent: ConsentDescription;
  scopes: ScopeChoice[];
  handle: string;
  resourceHost: string;
  email: string | null;
}> = ({ consent, scopes, handle, resourceHost, email }) => (
  <div class={card}>
    <h1 class="text-3xl text-balance">Connect {consent.clientName}?</h1>
    <p class="mt-3 text-pretty text-base-content/70">
      {consent.clientDomain ? (
        <>
          Verified domain <strong class="text-base-content">{consent.clientDomain}</strong>.{" "}
        </>
      ) : (
        "This app named itself; the name is not verified. "
      )}
      It will act as <strong class="text-base-content">{email ?? "you"}</strong> on{" "}
      <strong class="text-base-content">{resourceHost}</strong>.
    </p>
    <p class="mt-2 text-sm text-base-content/70">
      Sends you back to <strong class="text-base-content">{consent.redirectHost}</strong>
      {consent.redirectIsLoopback
        ? " — an app on this device. Any local program could be listening there."
        : "."}
    </p>

    <form method="post" action="/authorize" hx-boost="false" class="mt-8">
      <input type="hidden" name="handle" value={handle} />
      <fieldset class="rounded-lg border p-4">
        <legend class="px-1 text-sm font-medium">It asks to</legend>
        {scopes.length === 0 ? (
          <p class="text-sm text-base-content/70">See who you are. Nothing else.</p>
        ) : (
          <ul class="space-y-3">
            {scopes.map((s) => (
              <li>
                <label class="flex min-h-11 items-center gap-3">
                  <input
                    type="checkbox"
                    name="scope"
                    value={s.scope}
                    checked={!s.write}
                    class="d-checkbox"
                  />
                  <span>
                    {s.label}{" "}
                    <span
                      class={`ml-1 rounded px-1.5 py-0.5 text-xs font-medium ${
                        s.write
                          ? "bg-warning text-warning-content"
                          : "bg-base-300 text-base-content/70"
                      }`}
                    >
                      {s.write ? "Change" : "Read"}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </fieldset>
      <p class="mt-3 text-sm text-base-content/70">
        Changes are off unless you tick them. The app can ask again later.
      </p>
      <div class="mt-8 flex flex-wrap gap-3">
        <button type="submit" name="decision" value="approve" class={button("primary", "square")}>
          Allow
        </button>
        <button type="submit" name="decision" value="deny" class={button("outline", "square")}>
          Deny
        </button>
      </div>
    </form>
  </div>
);

/** The session was not signed in with two factors: sign in again with them. */
export const TwoFactorRequiredPage: FC<{ next: string; canStepUp: boolean }> = ({
  next,
  canStepUp,
}) => (
  <div class={card}>
    <h1 class="text-3xl text-balance">Sign in with two factors</h1>
    <p class="mt-3 text-pretty text-base-content/70">
      Connecting an app needs a sign-in with a passkey, or with a password and a code from your
      authenticator app.
    </p>
    {canStepUp ? (
      <form method="post" action="/authorize/reauth" hx-boost="false" class="mt-8">
        <input type="hidden" name="next" value={next} />
        <button type="submit" class={button("primary", "square")}>
          Sign in again
        </button>
      </form>
    ) : (
      <p class="mt-8">
        Add a passkey or turn on an authenticator app in your{" "}
        <a href="/profile" class="underline">
          profile
        </a>{" "}
        first.
      </p>
    )}
  </div>
);

/** A malformed or unknown authorization request. Says why, sends nowhere. */
export const AuthorizeErrorPage: FC<{ message: string }> = ({ message }) => (
  <div class={card}>
    <h1 class="text-3xl text-balance">This connection request can't be used</h1>
    <p class="mt-3 text-pretty text-base-content/70">{message}</p>
  </div>
);
