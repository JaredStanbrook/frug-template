import type { FC } from "hono/jsx";
import type { SafeUser } from "../../schema/auth.schema";
import { type AuthConfig } from "@server/config/auth.config";
import { StatusBadge } from "../lib/utils";
import type { ConnectedApp } from "@server/mcp/oauth";
import { button } from "../components/button";

/**
 * Status swatches, in theme tokens rather than the raw Tailwind palette.
 *
 * `bg-emerald-100 text-emerald-800` looks right in light mode and renders dark
 * text on a dark field the moment the theme flips — the palette has no dark
 * counterpart. Every colour here is a token, so both modes follow the theme.
 *
 * Add a swatch per role in ROLES_AVAILABLE; unlisted roles fall back to
 * `default`.
 */
const styles: Record<string, string> = {
  verified: "bg-success text-success-content border-transparent",
  unverified: "bg-warning text-warning-content border-transparent",
  admin: "bg-primary text-primary-content border-transparent",
  user: "bg-secondary text-secondary-content border-transparent",
  default: "bg-base-300 text-base-content/70 border-base-content/12",
};
export interface ProfileProps {
  sections?: ({ title: string; content: import("hono/jsx").Child } | null | undefined)[];
  user: SafeUser;
  config: AuthConfig;
  /** MCP clients holding a grant on this account. */
  apps?: ConnectedApp[];
  /**
   * How this account signs in now (Auth.signInMethods). However it was made,
   * it can add the other ways that are turned on: a passkey beside a
   * password, a first password beside a passkey.
   */
  signIn?: { password: boolean; passkeys: number };
  /** Texts can be sent here (Twilio, or local development): offer to confirm the mobile. */
  texting?: boolean;
  locale?: string;
  smsCallingCode?: string;
  /** Email can be sent here: emailed sign-in codes work. */
  emailing?: boolean;
  /** Security keys for the second step (Auth.securityKeys). */
  securityKeys?: { id: string; createdAt: string; lastUsedAt: string | null }[];
  /** Devices that skip the second step (Auth.trustedDevices). */
  trustedDevices?: {
    id: string;
    device: string;
    browser: string;
    os: string;
    trustedUntil: string;
    current: boolean;
  }[];
}

export const ProfilePage: FC<ProfileProps> = (props) => {
  const methods = Array.from(props.config?.methods || []);
  const factors = props.config?.secondFactors ?? new Set<string>();
  const securityKeys = props.securityKeys ?? [];
  const trustedDevices = props.trustedDevices ?? [];
  // Without signIn (an older caller), assume a password and no passkeys: the
  // page then offers what it always did.
  const hasPassword = props.signIn?.password ?? true;
  const passkeys = props.signIn?.passkeys ?? 0;
  // Helper for dates
  const formatDate = (dateString?: string) => {
    if (!dateString) return "Never";
    return new Date(dateString).toLocaleDateString("en-AU", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // One account fact: its name above, its value below.
  const Fact = ({ label, children }: { label: string; children: any }) => (
    <div class="min-w-0 space-y-1">
      <dt class="text-sm text-base-content/70">{label}</dt>
      <dd class="min-w-0">{children}</dd>
    </div>
  );

  // The home page's layout: each section's name on the left, its content on
  // the right, a rule between sections.
  const Row = ({ title, children }: { title: string; children: any }) => (
    <section class="grid gap-x-10 gap-y-5 border-t py-8 md:grid-cols-[11rem_1fr] md:py-10">
      <h2 class="text-xl font-semibold">{title}</h2>
      <div class="min-w-0">{children}</div>
    </section>
  );

  // One way of signing in or confirming: what it is on the left, its control
  // (if any) on the right.
  const Method = ({
    title,
    on,
    children,
  }: {
    title: string;
    on?: boolean | null;
    children: any;
  }) => {
    const [about, control] = Array.isArray(children) ? children : [children];
    return (
      <div class="flex flex-col gap-4 py-6 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
        <div class="min-w-0 space-y-1">
          <h3 class="flex items-center gap-2 font-semibold">
            {title}
            {on && StatusBadge("on", { on: styles.verified })}
          </h3>
          {about}
        </div>
        {control}
      </div>
    );
  };

  // No top padding for the header here: Layout already offsets <main> for the
  // fixed NavBar, and adding it again stacks the two.
  return (
    <div class="mx-auto max-w-6xl px-4 py-10">
      <header class="space-y-2 pb-8">
        <h1 class="text-4xl">Profile</h1>
        <p class="text-base-content/70">
          Your details, how you sign in, extra security, and leaving.
        </p>
      </header>

      <Row title="Details">
        {/* `min-w-0` on each fact is load-bearing. A grid item defaults to
            `min-width: auto`, so it refuses to shrink below its content's
            min-content width — and a 36-character user id or a long email
            has no break opportunity at all. Without it the items stayed full
            width and pushed the page into a horizontal scroll on a phone,
            with `truncate` unable to do anything about it. */}
        <dl class="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {props.user.email ? (
            <Fact label="Email">
              <div class="flex min-w-0 items-center gap-2">
                <span class="truncate">{props.user.email}</span>
                {props.user.emailVerified
                  ? StatusBadge("verified", styles)
                  : StatusBadge("unverified", styles)}
              </div>
              {!props.user.emailVerified && (
                <a
                  href="/verify-email"
                  class="inline-flex min-h-11 items-center text-sm text-base-content/70 underline underline-offset-4 hover:text-primary"
                >
                  Confirm your email
                </a>
              )}
            </Fact>
          ) : (
            // A guest (GUESTS_ENABLED): a name and a mobile, no email yet.
            <Fact label="Account">
              <p>Guest</p>
              <a
                href="/register"
                class="inline-flex min-h-11 items-center text-sm text-base-content/70 underline underline-offset-4 hover:text-primary"
              >
                Create an account
              </a>
            </Fact>
          )}

          <Fact label="Mobile">
            <profile-editable-name
              field="phoneNumber"
              label="Mobile number"
              locale={props.locale}
              calling-code={props.smsCallingCode}
              value={props.user.phoneNumber || ""}
            ></profile-editable-name>
            {props.user.phoneNumber &&
              (props.user.phoneVerified ? (
                <div class="pt-1">{StatusBadge("verified", styles)}</div>
              ) : props.texting ? (
                <div class="space-y-2 pt-1">
                  {StatusBadge("unverified", styles)}
                  <profile-phone-verify></profile-phone-verify>
                </div>
              ) : null)}
          </Fact>

          <Fact label="Display name">
            <profile-editable-name value={props.user.displayName || ""}></profile-editable-name>
          </Fact>

          <Fact label="Roles">
            <div class="flex flex-wrap gap-2 pt-0.5">
              {(Array.isArray(props.user.roles) ? props.user.roles : [props.user.roles]).map(
                (role: string) => StatusBadge(role, styles),
              )}
            </div>
          </Fact>

          <Fact label="User ID">
            <div class="truncate font-mono text-sm select-all">{props.user.id}</div>
          </Fact>

          <Fact label="Joined">{formatDate(props.user.createdAt)}</Fact>

          <Fact label="Last sign-in">
            {props.user.lastLoginAt ? formatDate(props.user.lastLoginAt) : "Never"}
          </Fact>
        </dl>
      </Row>

      {props.sections?.map(
        (section) => section && <Row title={section.title}>{section.content}</Row>,
      )}

      {/* Two categories, kept apart: the ways to sign in, then what is asked
          after. A guest has nothing to sign in with until they make an account. */}
      {props.user.email && (
        <Row title="Sign-in methods">
          <div class="divide-y">
            {methods.includes("password") && (
              <Method title="Password">
                <p class="text-base-content/70">
                  {hasPassword
                    ? "Change the password you sign in with."
                    : "None yet: you sign in another way. Set one to sign in with your email and a password."}
                </p>
                <profile-password-modal
                  has-password={hasPassword ? true : undefined}
                ></profile-password-modal>
              </Method>
            )}
            {methods.includes("passkey") && (
              <Method title="Passkeys">
                <p class="text-base-content/70">
                  {passkeys
                    ? `${passkeys} saved. Add one for each device you use.`
                    : "Sign in with your face, fingerprint or screen lock."}
                </p>
                <profile-passkey-button></profile-passkey-button>
              </Method>
            )}
            {methods.includes("email") && props.emailing && (
              <Method title="Email code">
                <p class="text-base-content/70">
                  Sign in with a code we email to {props.user.email}. Nothing to set up.
                </p>
              </Method>
            )}
            {methods.includes("sms") && props.texting && (
              <Method title="Text message code">
                <p class="text-base-content/70">
                  {props.user.phoneVerified
                    ? "Sign in with a code we text to your mobile."
                    : "Confirm your mobile above to sign in with a texted code."}
                </p>
              </Method>
            )}
          </div>
        </Row>
      )}

      {props.user.email && factors.size > 0 && (
        <Row title="Additional security">
          <div class="divide-y">
            {factors.has("totp") && (
              <Method title="Authenticator app" on={props.user.totpEnabled}>
                <p class="text-base-content/70">
                  A six-digit code from an app like Google Authenticator or Authy, after you sign
                  in.
                </p>
                <totp-setup-button
                  enabled={props.user.totpEnabled ? true : undefined}
                ></totp-setup-button>
              </Method>
            )}
            {factors.has("sms") && props.texting && (
              <Method title="Text message codes" on={props.user.sms2faEnabled}>
                <p class="text-base-content/70">
                  {props.user.phoneVerified
                    ? "A code texted to your mobile after you sign in."
                    : "Confirm your mobile above to get a texted code after you sign in."}
                </p>
                {props.user.phoneVerified && (
                  <profile-sms-2fa
                    enabled={props.user.sms2faEnabled ? true : undefined}
                  ></profile-sms-2fa>
                )}
              </Method>
            )}
            {factors.has("security_key") && (
              <Method title="Security keys" on={securityKeys.length > 0}>
                <div class="space-y-3">
                  <p class="text-base-content/70">A USB or NFC key you touch after you sign in.</p>
                  {securityKeys.length > 0 && (
                    <ul class="space-y-2">
                      {securityKeys.map((key, i) => (
                        <li class="flex flex-wrap items-center justify-between gap-3">
                          <span class="text-sm">
                            Key {i + 1} · added {formatDate(key.createdAt)}
                          </span>
                          <profile-remove-button
                            url={`/api/auth/security-keys/${key.id}`}
                            confirm="Remove this security key?"
                            done="Security key removed"
                          ></profile-remove-button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <profile-passkey-button kind="security_key"></profile-passkey-button>
              </Method>
            )}
            {trustedDevices.length > 0 && (
              <Method title="Trusted devices">
                <div class="space-y-3">
                  <p class="text-base-content/70">
                    These skip the extra step until the date shown.
                  </p>
                  <ul class="space-y-2">
                    {trustedDevices.map((d) => (
                      <li class="flex flex-wrap items-center justify-between gap-3">
                        <span class="text-sm">
                          {d.browser} on {d.os}
                          {d.current ? " (this device)" : ""} · until {formatDate(d.trustedUntil)}
                        </span>
                        <profile-remove-button
                          url={`/api/auth/devices/trusted/${d.id}`}
                          label="Forget"
                          done="Device forgotten"
                        ></profile-remove-button>
                      </li>
                    ))}
                  </ul>
                </div>
                <profile-remove-button
                  url="/api/auth/devices/trusted"
                  label="Forget all"
                  done="Devices forgotten"
                ></profile-remove-button>
              </Method>
            )}
          </div>
        </Row>
      )}

      <Row title="Connected apps">
        {props.apps?.length ? (
          <ul id="connected-apps" class="divide-y">
            {props.apps.map((app) => (
              <li
                id={`app-${app.grantId}`}
                class="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div class="min-w-0 space-y-1">
                  <h3 class="truncate font-semibold">{app.name}</h3>
                  <p class="text-sm text-pretty text-base-content/70">
                    {app.scopes.join(", ") || "No scopes"} · connected {formatDate(app.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  class={`${button("outline", "square")} shrink-0 self-start sm:self-auto`}
                  hx-post={`/profile/apps/${app.grantId}/revoke`}
                  hx-target={`#app-${app.grantId}`}
                  hx-swap="outerHTML"
                  hx-confirm={`Disconnect ${app.name}? It loses access at once.`}
                >
                  Disconnect
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p class="max-w-[60ch] text-base-content/70">
            No apps are connected. An AI client you connect over MCP shows up here, and you can
            disconnect it at any time.
          </p>
        )}
      </Row>

      <Row title="Delete account">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p class="max-w-[60ch] text-base-content/70">
            Removes your account and everything in it. This cannot be undone.
          </p>
          {/* Interactive Lit Component */}
          <profile-delete-modal></profile-delete-modal>
        </div>
      </Row>
    </div>
  );
};
