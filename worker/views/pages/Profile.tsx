import type { FC } from "hono/jsx";
import type { SafeUser } from "../../schema/auth.schema";
import { type AuthConfig } from "@server/config/auth.config";
import { StatusBadge } from "../lib/utils";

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
  verified: "bg-success text-success-foreground border-transparent",
  unverified: "bg-warning text-warning-foreground border-transparent",
  admin: "bg-primary text-primary-foreground border-transparent",
  user: "bg-secondary text-secondary-foreground border-transparent",
  default: "bg-muted text-muted-foreground border-border",
};
export interface ProfileProps {
  user: SafeUser;
  config: AuthConfig;
}

export const ProfilePage: FC<ProfileProps> = (props) => {
  const methods = Array.from(props.config?.methods || []);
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
      <dt class="text-sm text-muted-foreground">{label}</dt>
      <dd class="min-w-0">{children}</dd>
    </div>
  );

  // The home page's layout: each section's name on the left, its content on
  // the right, a rule between sections.
  const Row = ({ title, children }: { title: string; children: any }) => (
    <section class="grid gap-x-10 gap-y-5 border-t py-8 md:grid-cols-[11rem_1fr] md:py-10">
      <h2 class="font-display text-2xl leading-none">{title}</h2>
      <div class="min-w-0">{children}</div>
    </section>
  );

  // No top padding for the header here: Layout already offsets <main> for the
  // fixed NavBar, and adding it again stacks the two.
  return (
    <div class="mx-auto max-w-6xl px-4 py-10">
      <header class="space-y-2 pb-8">
        <h1 class="text-4xl">Profile</h1>
        <p class="text-muted-foreground">Your details, how you sign in, and leaving.</p>
      </header>

      <Row title="Details">
        {/* `min-w-0` on each fact is load-bearing. A grid item defaults to
            `min-width: auto`, so it refuses to shrink below its content's
            min-content width — and a 36-character user id or a long email
            has no break opportunity at all. Without it the items stayed full
            width and pushed the page into a horizontal scroll on a phone,
            with `truncate` unable to do anything about it. */}
        <dl class="grid gap-x-10 gap-y-6 sm:grid-cols-2">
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
                class="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-primary"
              >
                Confirm your email
              </a>
            )}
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

      {(methods.includes("totp") || methods.includes("password")) && (
        <Row title="Sign-in">
          <div class="divide-y">
            {methods.includes("totp") && (
              <div class="flex flex-col gap-4 pb-6 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                <div class="space-y-1">
                  <h3 class="flex items-center gap-2 font-semibold">
                    Authenticator app
                    {props.user.totpEnabled && StatusBadge("on", { on: styles.verified })}
                  </h3>
                  <p class="text-muted-foreground">
                    A six-digit code from an app like Google Authenticator or Authy, after your
                    password.
                  </p>
                </div>
                <totp-setup-button
                  enabled={props.user.totpEnabled ? true : undefined}
                ></totp-setup-button>
              </div>
            )}
            {methods.includes("password") && (
              <div class="flex flex-col gap-4 py-6 last:pb-0 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
                <div class="space-y-1">
                  <h3 class="font-semibold">Password</h3>
                  <p class="text-muted-foreground">Change the password you sign in with.</p>
                </div>
                {/* Interactive Lit Component */}
                <profile-password-modal></profile-password-modal>
              </div>
            )}
          </div>
        </Row>
      )}

      <Row title="Delete account">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p class="max-w-[60ch] text-muted-foreground">
            Removes your account and everything in it. This cannot be undone.
          </p>
          {/* Interactive Lit Component */}
          <profile-delete-modal></profile-delete-modal>
        </div>
      </Row>
    </div>
  );
};
