# <App name>

<!--
Fill this in and hand it to your AI coding agent. Delete any section that does
not apply. Anything you leave blank, the agent will ask about — or assume, and tell
you what it assumed.

If you would rather be interviewed than write this cold, docs/brief-prompt.md
has a prompt to paste into any chat assistant that produces this for you.

This is the only document you write. The agent saves it as design/brief.md and
writes PRODUCT.md from it (the design side: users, screens, feel), which
the design skill builds the look from. To change something later, change this and ask
the agent to update PRODUCT.md to match.
-->

## Purpose

What the app does, in one sentence. Who uses it. What they do today instead.

## The one thing

The single most important content on the site: what a visitor came for (a
shop's collection, a team's fixtures, your list of jobs). The first page
opens on it, with no heading, blurb and button in front of it.

## Users and roles

Every kind of person with an account, with a short lowercase name for each
(these become roles in code).

| Role    | Who they are | What they can do | What they cannot do |
| ------- | ------------ | ---------------- | ------------------- |
| `admin` |              |                  |                     |
| `user`  |              |                  |                     |

How do people get accounts? (open sign-up / invite-only / an admin creates them)

Are you only running this, or also one of the people in it? If anything gets
divided, totalled, counted or ranked, name everyone included. "Split between
my three roommates" and "split between my three roommates and me" produce
different schemas, and the second is easy to leave unsaid because it is
obvious from where you are standing.

## Data model

The main objects. For each, list the fields, say who owns it, and name its
relationships.

### <Object>

- field — what it holds
- field — what it holds

Owned by: <role or object>
Relates to: <object> (one-to-many / many-to-one)

## Key actions

The handful of things that matter most, one line each.

- A <role> <does something> so that <outcome>.

## Screens

| Screen           | Shows | Actions available |
| ---------------- | ----- | ----------------- |
| Home (signed in) |       |                   |
|                  |       |                   |

Where should a user land immediately after signing in?

## Public access

Anything a signed-out visitor can see. Write "nothing" if the whole app is
behind sign-in.

## Files

Do users upload anything? What kind, and roughly how large? Who may download
it? Write "none" if not.

## Look and feel

Three adjectives.

Reference sites, one to three: the URL, and what specifically to take from it
(the way the list is laid out, the footer, how dense it is). Not to copy its
colours or words.

- <url> — <what to take>

Existing brand, if any: an old site, a logo file, colours that are fixed.

Density: spacious / balanced / dense
Default theme: light / dark / follow the system

## Out of scope

What this version deliberately does not do.

## Open questions

Anything you are unsure about. Leave it here rather than guessing.
