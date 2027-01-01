# htmx 4 contract

Use the locked htmx version and read the installed
[guidance](../node_modules/htmx.org/dist/skills/htmx-guidance.md) or
[debugging](../node_modules/htmx.org/dist/skills/htmx-debugging.md) skill.
The bundled example shows the pattern in its
[Notes views](https://github.com/JaredStanbrook/frug-template/blob/main/worker/features/notes/views/NoteComponents.tsx),
[Notes routes](https://github.com/JaredStanbrook/frug-template/blob/main/worker/features/notes/routes.tsx)
and [browser tests](https://github.com/JaredStanbrook/frug-template/blob/main/tests/demo.test.ts).
Open the matching local files when the example is installed.

- Start with native links and forms and shared Hono views. Use real `href`,
  `action` and `method` attributes. Use JavaScript for browser-only state and
  lifecycle work. Bundle htmx through [the client entry](components/main.ts).
- Give each fragment a stable target. Match the expected `HX-Target`
  (`tag#id`) or use `HX-Request-Type: partial` for a generic fragment.
  Vary cacheable responses by the headers they inspect. Direct navigation,
  boost and Back/Forward need full pages. Attribute inheritance is explicit
  with `:inherited`. Keep pushed URLs directly navigable.
- Preserve submitted values and attach field errors to their inputs. Opt a
  specific source into an intentional HTML error swap with `hx-status:422`
  or `hx-status:409`. Generic HTTP errors keep the current view and show a
  toast. Use one loading state per interaction and coordinate overlapping
  requests. Use an out-of-band update for a separate persistent status
  region when the main target changes.
- Keep search focus in place. Move focus into a new editor or error summary,
  then restore it to the row action or a useful fallback. Announce result
  counts and changes in a persistent live region. Check empty results too.
- Keep [same-origin write checks](middleware/browser-write.middleware.ts)
  and route guards on the normal path. Scope reads and writes in SQL by
  owner and soft-delete state. Use escaped interpolation for user content.
  Treat htmx headers as representation hints only.
- Check route responses and run the browser tests with the built client and
  `FRUG_BROWSER_TEST=1` using the screenshot runner's Playwright setup.
  Exercise the real swaps, keyboard focus, history, error states and native
  submissions. The screenshot runner checks page renders with axe.
