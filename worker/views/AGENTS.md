# Server-rendered UI (`worker/views/`)

Applies under `worker/views/`, on top of the root `AGENTS.md` (which holds
the Tailwind token, accessibility and craft standards for all UI) and
`worker/AGENTS.md`. Full detail: the frugal skill's `references/frontend.md`
and `references/styling.md`.

- Views run on the server: pure functions of props, no database, no browser
  APIs. Every fragment HTMX targets has a stable `id`.
- Prefer a server-rendered HTMX fragment to client state. Reach for a Lit
  island (`worker/components/`) only for state the server cannot hold.
- One `<h1>` per page, no skipped heading levels.
- Every page opens on its content: a short title, then the thing itself. No
  hero in front of it (frugal skill, "Pages open on their content").
- A public page sets `title` and `description` in `c.render` and is listed in
  `STATIC_ROUTES` (`worker/routes/seo.ts`).
