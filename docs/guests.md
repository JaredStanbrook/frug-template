# Guests

Off by default. Set `GUESTS_ENABLED` to `"true"` in `wrangler.jsonc` to let
people use the site with only a name and a mobile number: a booking or a
checkout that should not demand an account first. It stays off whatever the
var says when `SINGLE_ACCOUNT` or `REQUIRE_EMAIL_VERIFICATION` is on (a guest
has no email to confirm).

## What a guest is

A `users` row with a display name and a mobile number, no email, and nothing
to sign in with. It gets the default role, so it can reach whatever a new
account can. The nav and the profile show it as "Guest"; admin logs show its
name.

## Making one

The template has no guest form of its own; your feature's form calls the
auth service:

```ts
import { guestLink } from "@server/services/guest.service";

const { user, signedIn } = await c.var.auth.createGuest({ displayName, phoneNumber });
const link = await guestLink(c.var.db, c.var.app.origin, user.id, "/bookings");
// Send `link` to them: a text, a receipt email, or show it once on the page.
```

- A new number makes a guest and signs them in for this browser.
- A number that already has a guest returns that guest with `signedIn: false`.
  Attach the new work to `user.id`, but show them nothing of the old: anyone can
  type a number. Their way back in is their link.
- A number that belongs to an account is refused ("Sign in to carry on").
- Rate-limit your form per IP: each new number makes a row.

## The link

`/m/<token>`: 128 bits, stored hashed, valid 90 days, any number of uses, and
only while the row is still a guest. Opening it shows a Continue button;
only the POST signs in, so a link preview gets no session. The POST must be
same-site, the page sends `Referrer-Policy: same-origin` and `no-store`, the
path is rate-limited per IP, and tokens are redacted from request logs and
analytics. The link opens through `ACCESS_GATE`, like an emailed link.

Without texts set up, holding the link is enough to sign in. With Twilio set
up (`docs/texting.md`), pressing Continue texts a code to the guest's mobile
and only that code signs them in. `textGuestLink()` texts a guest their link.

## Guest to account

A signed-in guest who opens `/register` gets their own "Create an account":
it asks only for an email and a password and adds them to the same row, so
everything they did comes with them, and their links stop working. It needs
the `password` method. A normal sign-up with a guest's mobile number is
refused, so nobody ends up with a guest and an account side by side; with
texts set up, that number is texted the guest's link.
