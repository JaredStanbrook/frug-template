# Server views

Use the root copy or UI rules. Pure functions of props only, no database
or browser APIs. Give HTMX targets stable IDs. Prefer server fragments.
Use Lit only for state the server cannot hold. Use one h1 without skipped
heading levels. Set public title and description in c.render and list public
pages in STATIC_ROUTES (worker/routes/seo.ts).

## Pages open on their content

Ask for the brief's “one thing” before building home if missing.
Start home and every main page directly under navigation with that content,
optionally a short descriptive title. No preceding hero, slogan, sales copy,
redundant CTA or intro. Use nav for sections and categories instead of
extra browse controls. Keep JSX fragments small.
