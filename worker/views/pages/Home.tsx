import { Rosette } from "@views/components/Guilloche";

/** The template's own repository; GitHub's /generate makes a copy of it. */
const REPO = "https://github.com/JaredStanbrook/frug-template";

const parts = [
  {
    title: "Sign-in, already built",
    body: "Password, PIN, one-time codes and passkeys, with lockout, session limits and an audit log. One setting picks which a site offers.",
  },
  {
    title: "Roles and permissions",
    body: "Roles that inherit, grants for one person that expire, and route guards: requireRole, requirePermission.",
  },
  {
    title: "A database with types",
    body: "D1 and Drizzle. Tables live in worker/schema/, migrations are generated, and validation comes from the same tables.",
  },
  {
    title: "Pages from the server",
    body: "Hono renders on the edge and HTMX swaps parts of a page. Client code only where a page needs its own state.",
  },
  {
    title: "An admin to start with",
    body: "Access links, system logs and analytics, behind the admin role.",
  },
  {
    title: "Light and dark",
    body: "One set of theme tokens drives both, and visitors choose in the footer.",
  },
];

const steps = [
  {
    title: "Copy the template",
    body: "Use this template on GitHub to make a repository of your own.",
  },
  {
    title: "Write the brief",
    body: "Fill in docs/brief-template.md, or let Claude ask you the questions. Claude builds the site from it with the frugal skill.",
  },
  {
    title: "Connect your Cloudflare account",
    body: "Your D1 database, KV namespace and domain go into wrangler.jsonc.",
    command: "npm run configure -- --help",
  },
  {
    title: "Push",
    body: "Cloudflare builds, migrates and deploys every push to main.",
    command: "git push",
  },
];

/** A section: its name in the left column, its content on the right. */
const Row = ({ title, children }: { title: string; children: any }) => (
  <section class="grid gap-x-10 gap-y-5 border-t py-10 md:grid-cols-[11rem_1fr] md:py-14">
    <h2 class="font-display text-2xl leading-none">{title}</h2>
    <div class="min-w-0">{children}</div>
  </section>
);

/**
 * The template's own home page: what it costs, what you get and how to
 * start. A real site replaces this with its own one thing (the brief names
 * it; see "Pages open on their content" in the frugal skill).
 */
export const Home = () => {
  return (
    <div class="mx-auto max-w-6xl px-4">
      <section class="grid items-center gap-10 pt-10 pb-14 md:grid-cols-[1.2fr_1fr] md:pt-16 md:pb-20">
        <div class="space-y-6">
          <h1 class="max-w-[14ch] text-5xl leading-[0.95] md:text-7xl">
            Start a website that costs nothing to host.
          </h1>
          <p class="max-w-[60ch] text-lg leading-relaxed text-muted-foreground">
            A Cloudflare Workers template with sign-in, roles, a database and an admin already
            built. Write a brief, and Claude turns it into your site.
          </p>
          <div class="flex flex-wrap gap-3">
            <a
              href={`${REPO}/generate`}
              class="inline-flex h-11 items-center rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Use this template
            </a>
            <a
              href={REPO}
              class="inline-flex h-11 items-center rounded-md border border-input px-5 text-sm font-semibold transition-colors hover:bg-accent"
            >
              Read the code
            </a>
          </div>
        </div>

        {/* The note's denomination: the price, in the rosette's field. */}
        <figure class="mx-auto w-full max-w-sm">
          <div class="relative">
            {Rosette({ class: "w-full text-primary/45" })}
            <p class="absolute inset-0 flex items-center justify-center font-display text-6xl leading-none text-primary sm:text-7xl">
              $0
            </p>
          </div>
          <figcaption class="mx-auto mt-4 max-w-[34ch] text-center text-sm text-muted-foreground">
            a month to start: Workers, D1 and KV each have a free plan.
          </figcaption>
        </figure>
      </section>

      <Row title="What you get">
        <dl class="grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {parts.map((part) => (
            <div class="space-y-1.5">
              <dt class="font-semibold">{part.title}</dt>
              <dd class="leading-relaxed text-muted-foreground">{part.body}</dd>
            </div>
          ))}
        </dl>
      </Row>

      <Row title="Start a site">
        <ol class="divide-y">
          {steps.map((step, i) => (
            <li class="grid grid-cols-[2.5rem_1fr] gap-x-4 gap-y-3 py-5 first:pt-0 last:pb-0 sm:grid-cols-[2.5rem_1fr_auto] sm:items-center">
              <span class="font-display text-2xl leading-none text-primary">{i + 1}</span>
              <div class="space-y-1">
                <h3 class="font-semibold">{step.title}</h3>
                <p class="leading-relaxed text-muted-foreground">{step.body}</p>
              </div>
              {step.command ? (
                <div class="col-start-2 flex min-w-0 items-center rounded-md border bg-card sm:col-start-3">
                  <code class="min-w-0 flex-1 overflow-x-auto py-3 pr-4 pl-3 font-mono text-sm whitespace-nowrap">
                    {step.command}
                  </code>
                  <button
                    type="button"
                    data-copy={step.command}
                    class="inline-flex h-11 shrink-0 items-center border-l px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Copy
                  </button>
                </div>
              ) : i === 0 ? (
                <a
                  href={`${REPO}/generate`}
                  class="col-start-2 inline-flex h-11 items-center justify-self-start rounded-md border border-input px-4 text-sm font-semibold transition-colors hover:bg-accent sm:col-start-3"
                >
                  Use this template
                </a>
              ) : null}
            </li>
          ))}
        </ol>
      </Row>

      <Row title="Make it yours">
        <p class="max-w-[65ch] leading-relaxed text-muted-foreground">
          This page lives in{" "}
          <code class="font-mono text-sm text-foreground">worker/views/pages/Home.tsx</code>.
          Replace it with your site's one thing. The Notes example shows the whole stack: copy its
          shape, then delete it.
        </p>
      </Row>

      {/* Copy buttons: one listener, however often a boosted navigation
          brings this page back. */}
      <script
        dangerouslySetInnerHTML={{
          __html: `if (!window.__copyButtons) {
  window.__copyButtons = true;
  document.addEventListener("click", (e) => {
    const button = e.target.closest("[data-copy]");
    if (!button) return;
    navigator.clipboard.writeText(button.dataset.copy).then(() => {
      button.textContent = "Copied";
      setTimeout(() => (button.textContent = "Copy"), 1500);
    });
  });
}`,
        }}
      />
    </div>
  );
};
