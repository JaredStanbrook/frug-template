import { HeroStack } from "@views/components/sections/HeroStack";
import { StatRow } from "@views/components/sections/StatRow";
import { FeatureList } from "@views/components/sections/FeatureList";
import { LayerStack } from "@views/components/sections/LayerStack";
import { Faq } from "@views/components/sections/Faq";
import { CtaBand } from "@views/components/sections/CtaBand";
import { AppWindow } from "@views/components/sections/AppWindow";
import { Terminal } from "@views/components/sections/Terminal";
import { CopyCommand } from "@views/components/sections/CopyCommand";
import { button } from "@views/components/sections/button";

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
    title: "Sections to build from",
    body: "Five example sites in examples/, made from shared section components. This page is built from them.",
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

/** The repository the template gives you; the configure step edits the marked file. */
const tree: [string, boolean?][] = [
  ["my-site/"],
  ["├ worker/"],
  ["│ ├ routes/"],
  ["│ ├ views/"],
  ["│ └ schema/"],
  ["├ examples/"],
  ["├ wrangler.jsonc", true],
  ["└ frugal.json"],
];

/** The hero's picture: setting up a site, start to finish, beside its files. */
const SetupWindow = () => (
  <AppWindow title="~/my-site">
    <div class="grid md:grid-cols-[minmax(0,1fr)_15rem]">
      <Terminal
        class="md:p-6 md:text-sm md:leading-7"
        lines={[
          { kind: "cmd", text: "npm run configure -- --name my-site …" },
          { kind: "ok", text: "wrangler.jsonc: D1, KV and domain set" },
          { kind: "cmd", text: "git push" },
          { kind: "dim", text: "build: npm run build" },
          { kind: "dim", text: "deploy: migrations applied, Worker up" },
          { kind: "ok", text: "Live at my-site.example.com" },
        ]}
      />
      <pre class="hidden border-l p-6 font-mono text-xs leading-6 text-muted-foreground md:block">
        {tree.map(([name, marked]) => (
          <div class={marked ? "font-semibold text-primary" : ""}>{name}</div>
        ))}
      </pre>
    </div>
  </AppWindow>
);

/** What a guarded route looks like, beside the feature list. */
const RouteWindow = () => (
  <AppWindow title="worker/routes/notes.tsx">
    <pre class="overflow-x-auto p-5 font-mono text-xs leading-6">
      <span class="text-muted-foreground">
        {"// Signed-in users only, and only their own rows.\n"}
      </span>
      <span class="border-l-2 border-chart-2 pl-2">notes.use("*", requireUser);</span>
      {'\n\nnotes.get("/", async (c) => {\n  const user = c.var.auth.user!;\n'}
      <span class="border-l-2 border-chart-2 pl-2">
        {'  access.authorize(user, "notes", "read");'}
      </span>
      {
        '\n  const rows = await c.var.db.select().from(note)\n    .where(and(eq(note.userId, user.id), isNull(note.deletedAt)));\n  return htmxResponse(c, "Notes", <NoteList notes={rows} />);\n});'
      }
    </pre>
  </AppWindow>
);

/** A ruled line between bands, like the one under the header. */
const Rule = () => <div class="ruler h-2" aria-hidden="true"></div>;

/**
 * The template's own home page: what it costs, what you get and how to
 * start. Built from the sections in worker/views/components/sections/,
 * copied from examples/ (Millrace's framed, ruled layout). A real site
 * replaces this with its own one thing (the brief names it; see "Pages open
 * on their content" in the frugal skill).
 *
 * The frame's side rules run down into the footer's ruler: -mb-20 cancels
 * the footer's mt-20 (Layout.tsx).
 */
export const Home = () => (
  <div class="mx-auto -mb-20 max-w-6xl border-x">
    <HeroStack
      title={
        <>
          Start a website that <span class="text-primary">costs nothing</span> to host.
        </>
      }
      lead="A Cloudflare Workers template with sign-in, roles, a database and an admin already built. Write a brief, and Claude turns it into your site."
      actions={
        <>
          <a href={`${REPO}/generate`} class={button("primary", "square")}>
            Use this template
          </a>
          <a href={REPO} class={button("outline", "square")}>
            Read the code
          </a>
        </>
      }
      visual={<SetupWindow />}
    />
    <Rule />
    <StatRow
      stats={[
        { value: "$0", label: "a month to start, on Cloudflare's free plans" },
        { value: "1", label: "Worker for the pages, the API and the admin" },
        { value: "0", label: "servers to look after" },
      ]}
    />
    <Rule />
    <FeatureList
      title="What you get"
      lead="The parts every site needs and nobody wants to write again, wired together and tested."
      items={parts}
      panel={
        // Code does not fit a phone; the list beside it already says what it shows.
        <div class="hidden md:block">
          <RouteWindow />
        </div>
      }
    />
    <Rule />
    <LayerStack
      title="One Worker, top to bottom"
      lead="Every layer runs in the same Worker, so there is one thing to deploy and one bill, which starts at nothing."
      layers={[
        {
          name: "Your pages",
          body: "Hono renders JSX on the server, and HTMX swaps the parts that change.",
        },
        {
          name: "Islands",
          body: "Lit elements only where a page needs its own state: passkeys, the theme, dialogs.",
        },
        {
          name: "Sign-in and roles",
          body: "Sessions you can revoke, and roles read from the database on every request.",
        },
        {
          name: "D1 and KV",
          body: "SQL tables through Drizzle, migrated on every deploy. KV holds passkey challenges.",
        },
        {
          name: "Cloudflare Workers",
          body: "One Worker serves it all, on Cloudflare's network, on the free plan to start.",
        },
      ]}
    />
    <Rule />
    <section class="mx-auto max-w-6xl px-4 py-16 md:py-24">
      <h2 class="font-display text-3xl md:text-4xl">Start a site</h2>
      <ol class="mt-10 divide-y border-y">
        {steps.map((step, i) => (
          <li class="grid grid-cols-[2.5rem_1fr] gap-x-4 gap-y-3 py-6 sm:grid-cols-[3rem_1fr_minmax(0,20rem)]">
            <span class="font-mono text-sm leading-6 text-primary">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div class="space-y-1">
              <h3 class="font-semibold">{step.title}</h3>
              <p class="leading-relaxed text-muted-foreground">{step.body}</p>
            </div>
            {step.command ? (
              <CopyCommand
                class="col-start-2 sm:col-start-3 sm:self-center"
                command={step.command}
              />
            ) : i === 0 ? (
              <a
                href={`${REPO}/generate`}
                class={`${button("outline", "square")} col-start-2 justify-self-start sm:col-start-3 sm:self-center sm:justify-self-end`}
              >
                Use this template
              </a>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
    <Rule />
    <Faq
      title="Questions"
      items={[
        {
          q: "What does it cost to run?",
          a: "Nothing to start. Workers, D1 and KV each have a free plan, and a small site fits inside them. You pay Cloudflare only once you outgrow them.",
        },
        {
          q: "Do I need Claude to use it?",
          a: "No. It is an ordinary repository: TypeScript, Hono, Drizzle and Tailwind. The frugal skill in .claude/ teaches Claude the steps, so with it a brief becomes a site.",
        },
        {
          q: "What do I change first?",
          a: "This page, in worker/views/pages/Home.tsx: replace it with your site's one thing. The Notes example shows the whole stack. Copy its shape, then delete it.",
        },
        {
          q: "Where do marketing sections come from?",
          a: "examples/ holds five whole sites made from shared section components. Open /examples under npm run dev, then copy what fits into worker/views/components/sections/.",
        },
        {
          q: "How do template updates reach my site?",
          a: "npm run template lists the releases your site has not applied, and npm run template -- upgrade merges them in.",
        },
      ]}
    />
    <Rule />
    <CtaBand
      title="Start your site"
      lead="Copy the template, write the brief, push."
      actions={
        <>
          <a href={`${REPO}/generate`} class={button("primary", "square")}>
            Use this template
          </a>
          <a href={REPO} class={button("outline", "square")}>
            Read the code
          </a>
        </>
      }
    />
  </div>
);
