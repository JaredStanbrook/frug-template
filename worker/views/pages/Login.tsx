import type { FC } from "hono/jsx";
import { withNext } from "@server/lib/next-path";
import {
  AUTH_BUTTON,
  AUTH_INPUT,
  AUTH_TAB,
  AuthError,
  AuthField,
  AuthHeading,
  AuthNote,
  gridColsFor,
} from "./authParts";

export interface LoginProps {
  methods: string[];
  csrfToken?: string;
  /** Hide the sign-up link when nobody could use it (SINGLE_ACCOUNT). */
  registrationOpen?: boolean;
  /** Offer "Forgot password?" only where a reset link can be sent. */
  passwordReset?: boolean;
  /** Where to return after signing in; carried to the sign-up link too. */
  next?: string;
  /** Days "don't ask again on this device" lasts at the second step; 0 hides it. */
  trustedDeviceDays?: number;
}

const CHOICE =
  "inline-flex h-11 w-full items-center gap-3 rounded-lg border border-base-content/50 bg-base-200 " +
  "px-4 text-sm font-medium hover:bg-base-300 focus-visible:outline-none focus-visible:ring-2 " +
  "focus-visible:ring-primary";

export const Login: FC<LoginProps> = (props) => {
  const {
    methods,
    csrfToken,
    registrationOpen = true,
    passwordReset = true,
    next = "/",
    trustedDeviceDays = 0,
  } = props;

  const hasPassword = methods.includes("password");
  const hasPin = methods.includes("pin");
  const hasPasskey = methods.includes("passkey");
  const hasSms = methods.includes("sms");
  const hasEmail = methods.includes("email");

  // Count the tabs that actually render, not the enabled methods. Not every
  // method is a tab — `totp` is a second step after one of these, never a
  // choice on this screen — so a config of "password,passkey,totp" draws two
  // tabs. Sizing the grid by `methods.length` left a third empty column, and
  // "password,totp" drew a one-tab strip.
  const tabCount = [hasPassword, hasPin, hasPasskey, hasEmail, hasSms].filter(Boolean).length;
  const multipleAuthMethods = tabCount > 1;

  const defaultTab = hasPassword
    ? "password"
    : hasPasskey
      ? "passkey"
      : hasEmail
        ? "email"
        : hasPin
          ? "pin"
          : "sms";

  return (
    <div class="max-w-7xl px-4 mx-auto pt-14">
      <div class="container grow flex flex-col items-center justify-center py-12">
        <auth-login
          class="mx-auto flex w-full flex-col justify-center gap-6 sm:w-[400px] p-8 border border-base-content/50 rounded-lg bg-base-100 text-base-content"
          default-tab={defaultTab}
          csrf-token={csrfToken || ""}
          hx-disable="true"
        >
          <AuthHeading title="Sign in" sub="Welcome back." />

          <AuthError id="login-error" />

          {/* Tab triggers */}
          {multipleAuthMethods && (
            <div
              class={`grid w-full ${gridColsFor(tabCount)} rounded-lg border border-base-content/50 bg-base-100 p-1`}
              slot="tabs"
            >
              {hasPassword && (
                <button type="button" data-tab="password" class={AUTH_TAB}>
                  Password
                </button>
              )}
              {hasPin && (
                <button type="button" data-tab="pin" class={AUTH_TAB}>
                  PIN
                </button>
              )}
              {hasPasskey && (
                <button type="button" data-tab="passkey" class={AUTH_TAB}>
                  Passkey
                </button>
              )}
              {hasEmail && (
                <button type="button" data-tab="email" class={AUTH_TAB}>
                  Email
                </button>
              )}
              {hasSms && (
                <button type="button" data-tab="sms" class={AUTH_TAB}>
                  Text
                </button>
              )}
            </div>
          )}

          {/* Password tab content */}
          {hasPassword && (
            <div data-content="password" class="space-y-4">
              <form id="login-form" method="post" class="grid gap-4">
                {csrfToken && <input type="hidden" name="_csrf" value={csrfToken} />}

                <AuthField id="email" label="Email">
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    class={AUTH_INPUT}
                    placeholder="you@example.com"
                  />
                </AuthField>

                <AuthField
                  id="password"
                  label="Password"
                  extra={
                    passwordReset && (
                      <a
                        href="/forgot-password"
                        class="-my-3 inline-flex min-h-11 items-center text-sm text-base-content/70 underline-offset-4 hover:text-primary hover:underline"
                      >
                        Forgot password?
                      </a>
                    )
                  }
                >
                  <input
                    id="password"
                    name="password"
                    type="password"
                    required
                    class={AUTH_INPUT}
                    placeholder="••••••••"
                  />
                </AuthField>

                <button class={AUTH_BUTTON}>Sign in</button>
              </form>
            </div>
          )}

          {/* PIN tab content */}
          {hasPin && (
            <div data-content="pin" class="space-y-4 hidden">
              <form id="pin-login-form" method="post" class="grid gap-4">
                {csrfToken && <input type="hidden" name="_csrf" value={csrfToken} />}

                <AuthField id="pin-email" label="Email">
                  <input
                    id="pin-email"
                    name="email"
                    type="email"
                    required
                    class={AUTH_INPUT}
                    placeholder="you@example.com"
                  />
                </AuthField>

                <AuthField id="pin" label="PIN">
                  <input
                    id="pin"
                    name="pin"
                    type="password"
                    required
                    inputmode="numeric"
                    pattern="\d{4,6}"
                    maxlength={6}
                    class={AUTH_INPUT}
                    placeholder="••••"
                  />
                </AuthField>

                <button type="submit" class={AUTH_BUTTON}>
                  Sign in
                </button>
              </form>
            </div>
          )}

          {/* Passkey tab content */}
          {hasPasskey && (
            <div data-content="passkey" class="space-y-4 hidden">
              <AuthNote icon="key-round">Use your passkey to sign in securely.</AuthNote>

              <form id="passkey-login-form" method="post" class="grid gap-4">
                {csrfToken && <input type="hidden" name="_csrf" value={csrfToken} />}

                <AuthField id="pk-email" label="Email">
                  <input
                    id="pk-email"
                    name="email"
                    type="email"
                    required
                    class={AUTH_INPUT}
                    placeholder="you@example.com"
                  />
                </AuthField>

                <button type="submit" class={AUTH_BUTTON}>
                  Sign in with a passkey
                </button>
              </form>
            </div>
          )}
          {/* Email tab: the address first; the code field appears once it is sent. */}
          {hasEmail && (
            <div data-content="email" class="space-y-4 hidden">
              <AuthNote icon="mail">
                We'll email you a code to sign in with. No password needed.
              </AuthNote>

              <form id="email-code-form" method="post" class="grid gap-4">
                {csrfToken && <input type="hidden" name="_csrf" value={csrfToken} />}

                <AuthField id="ec-email" label="Email">
                  <input
                    id="ec-email"
                    name="email"
                    type="email"
                    autocomplete="email"
                    required
                    class={AUTH_INPUT}
                    placeholder="you@example.com"
                  />
                </AuthField>

                <div data-code class="hidden">
                  <AuthField id="ec-code" label="Code">
                    <input
                      id="ec-code"
                      name="code"
                      inputmode="numeric"
                      autocomplete="one-time-code"
                      pattern="\d{6}"
                      maxlength={6}
                      class={AUTH_INPUT}
                    />
                  </AuthField>
                </div>

                <button type="submit" class={AUTH_BUTTON}>
                  Email me a code
                </button>
              </form>
            </div>
          )}

          {/* Text tab: the number first; the code field appears once it is sent. */}
          {hasSms && (
            <div data-content="sms" class="space-y-4 hidden">
              <AuthNote icon="message-square">
                We'll text a code to the mobile number you've confirmed on your profile.
              </AuthNote>

              <form id="sms-login-form" method="post" class="grid gap-4">
                {csrfToken && <input type="hidden" name="_csrf" value={csrfToken} />}

                <AuthField id="sms-phone" label="Mobile number">
                  <input
                    id="sms-phone"
                    name="phone"
                    type="tel"
                    autocomplete="tel"
                    required
                    class={AUTH_INPUT}
                    placeholder="0412 345 678"
                  />
                </AuthField>

                <div data-code class="hidden">
                  <AuthField id="sms-code" label="Code">
                    <input
                      id="sms-code"
                      name="code"
                      inputmode="numeric"
                      autocomplete="one-time-code"
                      pattern="\d{6}"
                      maxlength={6}
                      class={AUTH_INPUT}
                    />
                  </AuthField>
                </div>

                <button type="submit" class={AUTH_BUTTON}>
                  Text me a code
                </button>
              </form>
            </div>
          )}
          {/* The second step, when the account has extra security on. The
              island shows the ways this account can take (`data-factor`). */}
          <div data-second-step class="hidden space-y-4">
            <p class="text-sm text-base-content/70 text-pretty">
              This account has extra security on. Confirm it's you to finish signing in.
            </p>
            <div class="grid gap-2" data-factor-choices>
              <button type="button" data-factor="totp" class={CHOICE} hidden>
                <i data-lucide="smartphone" class="h-4 w-4" aria-hidden="true"></i>
                Use my authenticator app
              </button>
              <button type="button" data-factor="sms" class={CHOICE} hidden>
                <i data-lucide="message-square" class="h-4 w-4" aria-hidden="true"></i>
                Text me a code
              </button>
              <button type="button" data-factor="security_key" class={CHOICE} hidden>
                <i data-lucide="key-round" class="h-4 w-4" aria-hidden="true"></i>
                Use my security key
              </button>
            </div>
            <form id="second-step-form" method="post" class="grid gap-4 hidden">
              <AuthField id="second-step-code" label="Code">
                <input
                  id="second-step-code"
                  name="code"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  pattern="\d{6}"
                  maxlength={6}
                  required
                  class={AUTH_INPUT}
                />
              </AuthField>
              <button type="submit" class={AUTH_BUTTON}>
                Confirm
              </button>
            </form>
            {trustedDeviceDays > 0 && (
              <label class="flex min-h-11 items-center gap-3 text-sm">
                <input id="trust-device" type="checkbox" class="d-checkbox d-checkbox-sm" />
                Don't ask again on this device for {trustedDeviceDays} days
              </label>
            )}
          </div>
        </auth-login>

        {registrationOpen ? (
          <p class="px-8 mt-6 text-center text-sm text-base-content/70">
            Don't have an account?{" "}
            <a
              href={withNext("/register", next)}
              class="inline-flex min-h-11 items-center font-medium underline underline-offset-4 hover:text-primary"
            >
              Create an account
            </a>
          </p>
        ) : null}
      </div>
    </div>
  );
};
