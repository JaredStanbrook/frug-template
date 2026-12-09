import { Blocks, Database, KeyRound, Layers, LayoutDashboard, ShieldCheck } from "lucide";
import { Icon } from "@views/components/Icon";
import { Walkthrough } from "@views/components/sections/Walkthrough";
import { CodeWindow, FileWindow } from "@views/components/sections/Mockups";
import { CopyCommand } from "@views/components/sections/CopyCommand";
import { PartsList } from "@views/components/sections/PartsList";
import { Faq } from "@views/components/sections/Faq";
import { button } from "@views/components/sections/button";

/** The template's own repository; GitHub's /generate makes a copy of it. */
const REPO = "https://github.com/JaredStanbrook/frug-template";

/** A feature's icon, drawn stroke by stroke as its item scrolls in (`draw-icon`). */
const icon = (data: unknown) => <Icon icon={data} class="draw-icon size-5" pathLength={1} />;

/** The headline, a word at a time on wider screens (`enter`, one after another). */
const HEADLINE = "Start a site on Cloudflare for nothing.";

/** A file name, command or identifier inside a sentence, set as it is typed. */
const code = (text: string) => <code class="font-mono text-[0.9em]">{text}</code>;

const parts = [
  {
    icon: icon(KeyRound),
    title: "Sign-in, already built",
    body: "Password, PIN, one-time codes and passkeys, with lockout, session limits and an audit log. One setting picks which a site offers.",
  },
  {
    icon: icon(ShieldCheck),
    title: "Roles and permissions",
    body: (
      <>
        Roles that inherit, grants for one person that expire, and route guards:{" "}
        {code("requireRole")}, {code("requirePermission")}.
      </>
    ),
  },
  {
    icon: icon(Database),
    title: "A database with types",
    body: (
      <>
        D1 and Drizzle. Tables live in {code("worker/schema/")}, migrations are generated, and
        validation comes from the same tables.
      </>
    ),
  },
  {
    icon: icon(Layers),
    title: "Pages from the server",
    body: "Hono renders on the edge and HTMX swaps parts of a page. Client code only where a page needs its own state.",
  },
  {
    icon: icon(LayoutDashboard),
    title: "An admin to start with",
    body: "Access links, system logs and analytics, behind the admin role.",
  },
  {
    icon: icon(Blocks),
    title: "Components to build from",
    body: (
      <>
        {code("npm run find")} searches HyperUI, daisyUI, Flowbite and Preline for a section, and
        the theme turns it into your brand. This page is built that way.
      </>
    ),
  },
];

/** The four steps, each with the thing it produces. */
const steps = [
  {
    title: "Copy the template",
    body: "Use this template on GitHub to make a repository of your own, with the whole app inside.",
    picture: (
      <FileWindow title="github.com/you/my-site">
        <div>my-site/</div>
        <div>├ worker/</div>
        <div class="text-base-content/70">│ ├ routes/ views/ schema/</div>
        <div>├ examples/</div>
        <div>├ docs/brief-template.md</div>
        <div>└ wrangler.jsonc</div>
      </FileWindow>
    ),
  },
  {
    title: "Write the brief",
    body: (
      <>
        Fill in {code("docs/brief-template.md")}: what the site is for, who signs in, its one thing.
        Claude builds the site from it with the frugal skill, or you build it yourself.
      </>
    ),
    action: <CopyCommand command="claude" />,
    picture: (
      <FileWindow title="docs/brief.md">
        <div class="font-semibold"># Tide times</div>
        <div class="mt-2 font-semibold">## Purpose</div>
        <div class="text-base-content/70">Tides for one bay, for the</div>
        <div class="text-base-content/70">people who fish it.</div>
        <div class="mt-2 font-semibold">## The one thing</div>
        <div class="text-base-content/70">Today's tides, first.</div>
      </FileWindow>
    ),
  },
  {
    title: "Connect your Cloudflare account",
    body: (
      <>
        One command writes your D1 database, KV namespace and domain into {code("wrangler.jsonc")}.
        The help lists every option.
      </>
    ),
    action: <CopyCommand command="npm run configure -- --help" />,
    picture: (
      // The template's own values, as they are in the file, and what configure writes over them.
      <CodeWindow
        title="wrangler.jsonc"
        lines={[
          { prefix: "-", tone: "remove", text: '"name": "frug-app",' },
          { prefix: "+", tone: "add", text: '"name": "my-site",' },
          { prefix: "", tone: "dim", text: "…" },
          { prefix: "-", tone: "remove", text: '"pattern": "frugal.stanbrook.me",' },
          { prefix: "+", tone: "add", text: '"pattern": "my-site.example.com",' },
          { prefix: "", tone: "dim", text: "…" },
          { prefix: "-", tone: "remove", text: '"database_name": "frugal-template-db",' },
          { prefix: "+", tone: "add", text: '"database_name": "my-site-db",' },
        ]}
      />
    ),
  },
  {
    title: "Push",
    body: "Cloudflare builds, migrates the database and deploys on every push to main. There is no server to look after.",
    action: <CopyCommand command="git push" />,
    picture: (
      <CodeWindow
        title="Cloudflare build log"
        lines={[
          { prefix: "$", text: "npm run build" },
          { prefix: "$", text: "npm run deploy" },
          { prefix: ">", tone: "dim", text: "migrations applied" },
          { prefix: ">", tone: "dim", text: "Worker deployed" },
          { prefix: "✓", tone: "ok", text: "Live at my-site.example.com" },
        ]}
        caret
      />
    ),
  },
];

/** A ruled line between bands, like the one under the header; it measures itself out. */
const Rule = () => <div data-reveal class="ruler draw-x h-2" aria-hidden="true"></div>;

/**
 * The template's own home page: four steps from a copy of the template to a
 * live site, each beside what it produces, then what is already built and
 * the usual questions. The sections are adapted from component libraries
 * (each file's first line credits its source) with `npm run find`. A real
 * site replaces this with its own one thing (the brief names it; see "Pages
 * open on their content" in the frugal skill).
 *
 * Motion (worker/index.css, "Motion"): the hero rises in as the page loads,
 * the headline a word at a time; each band below plays as it scrolls into
 * view. Under reduced motion it is all simply there.
 */
export const Home = () => (
  <>
    <section class="mx-auto max-w-6xl px-4 pt-16 pb-14 md:pt-24 md:pb-20">
      <p class="enter font-mono text-sm text-base-content/70">
        Cloudflare Workers template · MIT licence
      </p>
      {/* A phone takes the headline whole; wider screens, word by word. */}
      <h1
        class="enter mt-4 font-display text-4xl leading-tight text-balance sm:animate-none md:text-6xl"
        style="--d: 80ms"
      >
        {HEADLINE.split(" ").map((word, i, words) => (
          <>
            <span class="inline-block sm:enter" style={`--d: ${80 + i * 60}ms`}>
              {word}
            </span>
            {i < words.length - 1 ? " " : null}
          </>
        ))}
      </h1>
      <p
        class="enter mt-5 max-w-2xl text-lg leading-relaxed text-base-content/70"
        style="--d: 300ms"
      >
        Sign-in, roles, a database and an admin are already built. Four steps take your copy from
        here to a live site on Cloudflare's free plans.
      </p>
      <div class="mt-8 flex flex-wrap gap-3">
        <a
          href={`${REPO}/generate`}
          class={`${button("primary", "square")} enter group`}
          style="--d: 380ms"
        >
          Use this template
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="2"
            stroke="currentColor"
            class="-me-1 size-4 transition-transform duration-200 ease-in-out motion-safe:group-hover:translate-x-0.5"
            aria-hidden="true"
          >
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
          </svg>
        </a>
        <a href={REPO} class={`${button("outline", "square")} enter`} style="--d: 440ms">
          Read the code
        </a>
      </div>
    </section>
    <section aria-labelledby="steps" class="mx-auto max-w-6xl px-4 pb-16 md:pb-24">
      <h2 id="steps" class="sr-only">
        Four steps to a live site
      </h2>
      <Walkthrough steps={steps} />
    </section>
    <Rule />
    <PartsList
      title="What's already in it"
      lead="The parts every site needs and nobody wants to write again, wired together and tested."
      items={parts}
    />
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
          a: (
            <>
              No. It is an ordinary repository: TypeScript, Hono, Drizzle and Tailwind. The frugal
              skill in {code(".claude/")} teaches Claude the steps, so with it a brief becomes a
              site.
            </>
          ),
        },
        {
          q: "What do I change first?",
          a: (
            <>
              This page, in {code("worker/views/pages/Home.tsx")}: replace it with your site's one
              thing. The Notes example shows the whole stack. Copy its shape, then delete it.
            </>
          ),
        },
        {
          q: "Where do sections come from?",
          a: (
            <>
              {code("npm run find -- <section>")} lists candidates from HyperUI, daisyUI, Flowbite
              and Preline, with the template's own {code("examples/")} last. Pick one, and Claude
              adapts it to your theme and credits it.
            </>
          ),
        },
        {
          q: "How do template updates reach my site?",
          a: (
            <>
              {code("npm run template")} lists the releases your site has not applied, and{" "}
              {code("npm run template -- upgrade")} merges them in.
            </>
          ),
        },
      ]}
    />
  </>
);
