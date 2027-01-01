# Sign-in and extra security

Two settings in `wrangler.jsonc`, kept apart on purpose, and shown apart on
the profile ("Sign-in methods", "Additional security").

## Sign-in methods: `AUTH_METHODS`

Each one signs a person in on its own.

| Method     | What it is                                               | Needs                 |
| ---------- | -------------------------------------------------------- | --------------------- |
| `password` | Email and password                                       |                       |
| `passkey`  | Face, fingerprint or screen lock (WebAuthn)              | `KV`, `RP_ID`, ORIGIN |
| `email`    | A six-digit code emailed to the account's address        | Email (`docs/deploy`) |
| `sms`      | A six-digit code texted to a confirmed mobile            | Twilio (`texting.md`) |
| `pin`      | Email and a 4–6 digit PIN, for kiosks and shared devices |                       |

The default is `password,passkey,email`. A method whose service is not set up
(no email, no Twilio) is hidden on the sign-in page, and its API refuses.
Accounts sign in with their email address; usernames are not a way to sign in.

## Additional security: `AUTH_SECOND_FACTORS`

Asked after signing in, once an account has turned it on.

| Factor         | What it is                                         |
| -------------- | -------------------------------------------------- |
| `totp`         | A code from an authenticator app                   |
| `sms`          | A code texted to the confirmed mobile              |
| `security_key` | A USB or NFC key (FIDO2), touched after signing in |

The default is `totp,sms,security_key`. Taking one out stops new accounts
turning it on; accounts that already rely on it keep being asked for it, so a
config change never quietly weakens an account.

- A sign-in that needs the step answers 403 with `requireSecondFactor` and
  the `factors` it can take, and holds the sign-in server-side for five minutes, named by an
  httpOnly `mfa_pending` cookie. `POST /api/auth/2fa/verify` finishes it.
  (`requireTotp` is still in the answer for clients written before 4.0.0.)
- A texted code is never asked after signing in by text: one phone is not two
  factors. It never counts as one of the two factors for MCP consent either.
- A verified passkey already proves two things (the device and the person's
  face, fingerprint or PIN), so it is not asked for more.

## Trusted devices: `TRUSTED_DEVICE_DAYS`

The second step offers "Don't ask again on this device for 30 days". The
device is a random id in an httpOnly `device_id` cookie, stored hashed in
`user_devices`. The profile lists trusted devices and forgets them; changing
or resetting the password forgets them all. `"0"` turns trusted devices off.

## New-device emails

Every session notes its device. When an account that has signed in before
signs in from a device it has not seen, the owner is emailed the browser,
system and country, with a link to the profile.

## Confirming it's you before changing sign-in settings

Adding or removing a passkey, security key, password or authenticator app,
turning text codes on or off, changing the mobile number, and deleting the
account all need a sign-in from the last five minutes (`REAUTH_WINDOW`). After
that, the API answers 403 with `requireReauth` and the `methods` this account
may use; the profile's `withReauth()` (`worker/core/components/lib/utils.ts`) shows a
"Confirm it's you" dialog and then repeats the change. `POST /api/auth/reauth`
takes the proof; guard your own routes with `requireRecentAuth`
(`worker/core/middleware/guard.middleware.ts`).

An account with a password, passkey, security key or authenticator app must
confirm with one of those. An emailed or texted code is accepted only from an
account that has nothing stronger, so someone holding the phone or inbox
cannot get round the rest. A wrong answer counts toward the lockout. Changing
the password already asks for the current one, so it is not asked twice.

## Recovery

"Forgot password?" starts from the email, or from the mobile where texts can
be sent (`/forgot-password?via=phone`). Whichever it starts from, every
confirmed way to reach the account is checked before the password changes:

- **Email only:** the emailed link.
- **Email and a confirmed mobile:** the emailed link and a texted code. From
  the email, the reset page asks for the code; from the mobile, the code comes
  first and the link is then emailed.
- **A confirmed mobile, and a site that can't send email:** the texted code.

A reset signs out every device, forgets trusted devices, ends MCP grants and
tells the owner by email and text. It changes the password only: an
authenticator app or security key is still asked for at the next sign-in, so
recovery never gets round extra security. Someone who has lost the phone and
the inbox, or their authenticator, needs the site's owner.

## Codes

Emailed and texted codes are six digits, stored hashed, valid five minutes and
used once. One is sent a minute at most, per person and purpose, and five
wrong tries drop it (`worker/core/services/otp.service.ts`). Every wrong code or
password counts toward the account lockout, and the sign-in endpoints are
rate limited per address.
