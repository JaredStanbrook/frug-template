import type { FC } from "hono/jsx";
import {
  AUTH_BUTTON,
  AUTH_INPUT,
  AuthField,
  AuthHeading,
  describePasswordPolicy,
} from "./authParts";
import type { PasswordPolicy } from "./authParts";

/** The auth pages' card, for the guest pages (routes/guest.tsx). */
const Card: FC = ({ children }) => (
  <div class="max-w-7xl px-4 mx-auto pt-14">
    <div class="container grow flex flex-col items-center justify-center py-12">
      <div class="mx-auto flex w-full flex-col justify-center gap-6 sm:w-[400px] p-8 border border-base-content/50 rounded-lg bg-base-100 text-base-content">
        {children}
      </div>
    </div>
  </div>
);

const LINK_BUTTON =
  "inline-flex h-11 w-full items-center justify-center rounded-lg border border-base-content/50 " +
  "bg-base-200 px-4 text-sm font-medium transition-colors hover:bg-base-300 " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

/**
 * A guest's link, opened. Only the button signs them in: phones open links in
 * messages by themselves, to draw a preview, and that GET must not.
 */
export const GuestLinkPage: FC<{ token: string; next: string; texting: boolean }> = ({
  token,
  next,
  texting,
}) => (
  <Card>
    <AuthHeading
      title="Welcome back"
      sub={
        texting
          ? "To check it's you, we'll text a code to your mobile."
          : "Carry on where you left off."
      }
    />
    <form method="post" action={`/m/${token}`} hx-boost="false">
      <input type="hidden" name="next" value={next} />
      <button type="submit" class={AUTH_BUTTON}>
        {texting ? "Text me a code" : "Continue"}
      </button>
    </form>
  </Card>
);

/** The code texted by the link, with a way to have another sent. */
export const GuestCodePage: FC<{
  token: string;
  next: string;
  ending: string;
  error?: string;
  notice?: string;
}> = ({ token, next, ending, error, notice }) => (
  <Card>
    <AuthHeading
      title="Enter your code"
      sub={`We've texted a 6-digit code to your mobile ending ${ending}. It works for 10 minutes.`}
    />
    {error ? (
      <p role="alert" class="rounded-lg bg-error/15 px-4 py-3 text-sm font-medium text-error">
        {error}
      </p>
    ) : null}
    {notice ? (
      <p role="status" class="rounded-lg bg-base-300 px-4 py-3 text-sm">
        {notice}
      </p>
    ) : null}
    <form method="post" action={`/m/${token}/code`} hx-boost="false" class="grid gap-4">
      <input type="hidden" name="next" value={next} />
      <AuthField id="guest-code" label="Code">
        <input
          id="guest-code"
          name="code"
          inputmode="numeric"
          autocomplete="one-time-code"
          pattern="\d{6}"
          maxlength={6}
          required
          class={`${AUTH_INPUT} text-center font-mono tracking-[0.5em] tabular-nums`}
        />
      </AuthField>
      <button type="submit" class={AUTH_BUTTON}>
        Continue
      </button>
    </form>
    <form method="post" action={`/m/${token}`} hx-boost="false">
      <input type="hidden" name="next" value={next} />
      <button type="submit" class={LINK_BUTTON}>
        Text me a new code
      </button>
    </form>
  </Card>
);

export const GuestLinkExpired: FC = () => (
  <Card>
    <AuthHeading
      title="This link has expired"
      sub="Links work for 90 days, and stop once you make an account. Sign in instead."
    />
    <a href="/login" class={LINK_BUTTON}>
      Sign in
    </a>
  </Card>
);

/**
 * "Create an account" for a signed-in guest. It makes the guest itself the
 * account (POST /m/account, auth.upgradeGuest), so their name, mobile and
 * everything they did come with them; it asks only for an email and a password.
 */
export const GuestAccount: FC<{
  name: string | null;
  phone: string | null;
  passwordPolicy?: PasswordPolicy;
  next: string;
}> = ({ name, phone, passwordPolicy, next }) => {
  const minLength = passwordPolicy?.minLength ?? 8;
  const policyHint = describePasswordPolicy(passwordPolicy);
  return (
    <Card>
      <AuthHeading
        title="Create an account"
        sub="Everything you did as a guest comes with you. Add an email and a password to sign in on any device."
      />
      <dl class="grid gap-3 rounded-lg bg-base-200 p-4 sm:grid-cols-2">
        <div class="flex flex-col gap-0.5">
          <dt class="text-xs text-base-content/70">Name</dt>
          <dd class="font-medium">{name || "Not given"}</dd>
        </div>
        <div class="flex flex-col gap-0.5">
          <dt class="text-xs text-base-content/70">Mobile</dt>
          <dd class="font-medium tabular-nums">{phone}</dd>
        </div>
      </dl>
      <form method="post" action="/m/account" hx-boost="false" class="grid gap-4">
        <input type="hidden" name="next" value={next} />
        <AuthField id="account-email" label="Email">
          <input
            id="account-email"
            name="email"
            type="email"
            autocomplete="email"
            required
            class={AUTH_INPUT}
            placeholder="you@example.com"
          />
        </AuthField>
        <AuthField id="account-password" label="Password">
          <input
            id="account-password"
            name="password"
            type="password"
            autocomplete="new-password"
            required
            minlength={minLength}
            aria-describedby={policyHint ? "account-policy" : undefined}
            class={AUTH_INPUT}
          />
          {policyHint ? (
            <p id="account-policy" class="text-xs text-base-content/70">
              {policyHint}
            </p>
          ) : null}
        </AuthField>
        <AuthField id="account-confirm" label="Confirm password">
          <input
            id="account-confirm"
            name="confirmPassword"
            type="password"
            autocomplete="new-password"
            required
            minlength={minLength}
            class={AUTH_INPUT}
          />
        </AuthField>
        <button type="submit" class={AUTH_BUTTON}>
          Create account
        </button>
      </form>
    </Card>
  );
};
