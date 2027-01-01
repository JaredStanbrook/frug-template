# Texting

Auth can send texts through Twilio. Nothing is sent until it is set up, and
nothing that needs a text is offered until then (except in local
development, below).

## Setting it up

1. In Twilio, buy a number that can send SMS to your users' country.
2. In `wrangler.jsonc` `vars`, set `TWILIO_ACCOUNT_SID` (it starts with
   `AC`) and `TWILIO_FROM` (the number, as `+61400000000`).
3. Set the auth token as a Secret: `npx wrangler secret put TWILIO_AUTH_TOKEN`.
   Never put it in `vars` or a Build variable.
4. If your users type numbers with a leading 0, set `SMS_COUNTRY_CODE` to your
   dial code ("61" makes `0412 345 678` into `+61412345678`). Without it,
   only numbers typed with a `+` can be texted.

Locally (`ORIGIN` on localhost) with Twilio unset, each text is printed to the
terminal instead, so you can type the code. In production a text that cannot
be sent is logged by its reason, never by its body: the codes and links in
texts are as good as a password.

## What it does

- **Confirming a mobile.** The profile shows the mobile number, with
  "Text me a code" until it is confirmed. Changing the number unconfirms it.
  Only one active account can have a number confirmed at a time.
- **Signing in by text.** Add `sms` to `AUTH_METHODS` and the sign-in page
  gets a Text tab: the person types their mobile, gets a six-digit code, and
  types it in. Only confirmed numbers get a code, and the form answers the
  same for any number, so it does not show whose number is whose. A wrong
  code counts toward the account lockout like a wrong password. An account
  with an authenticator app or a security key is then asked for that as well
  (`docs/sign-in.md`). With `sms` on but no
  Twilio, the tab is hidden and the API refuses, rather than promising a code
  that never comes.
- **Text-message codes as extra security.** With `sms` in
  `AUTH_SECOND_FACTORS`, an account with a confirmed mobile can turn on a
  texted code after it signs in (`docs/sign-in.md`). Never after signing in
  by text: one phone is not two factors.
- **Guests** (`GUESTS_ENABLED`, `docs/guests.md`). A guest's link texts a
  code to their mobile, and only that code signs them in, so a forwarded link
  is not enough without the phone. Someone signing up with a guest's number
  is texted that guest's link, at most once every ten minutes. Your code can
  text a guest their link with `textGuestLink()`.

## The codes

Six digits, stored hashed in `verification_codes`, valid five minutes, one use.
One is sent a minute at most, per person and purpose, so nobody can flood a
phone. After five wrong tries the code is dropped and a new one is needed.
See `worker/core/services/otp.service.ts`. Emailed sign-in codes work the same way.

A texted code proves the phone, which is one factor. Signing in by text does
not count as two factors for MCP consent, even with an authenticator code.

## Sending your own texts

`sendText(c.env, { to, body })` from `worker/core/services/sms.service.ts`. It
returns `false` rather than throwing when a text could not be sent.
