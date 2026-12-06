import { ExampleRoot } from "../../components/ui/ExampleRoot";
import { button } from "../../components/ui/button";
import { Wordmark } from "../../components/ui/Wordmark";
import { Announcement } from "../../components/sections/nav/Announcement";
import { Header } from "../../components/sections/nav/Header";
import { HeroColumns } from "../../components/sections/hero/HeroColumns";
import { BentoGrid } from "../../components/sections/features/BentoGrid";
import { LogoRow } from "../../components/sections/testimonials/LogoRow";
import { Tabs } from "../../components/sections/features/Tabs";
import { CardGallery } from "../../components/sections/gallery/CardGallery";
import { StorySpotlight } from "../../components/sections/testimonials/StorySpotlight";
import { QuoteWall } from "../../components/sections/testimonials/QuoteWall";
import { CtaBand } from "../../components/sections/cta/CtaBand";
import { CtaCenter } from "../../components/sections/cta/CtaCenter";
import { TrustRow } from "../../components/sections/testimonials/TrustRow";
import { FooterColumns } from "../../components/sections/footer/FooterColumns";
import { css } from "./theme";
import {
  ApiMock,
  AuthMock,
  CodePanel,
  ColumnsMock,
  FunctionsMock,
  Mark,
  RealtimeMock,
  RulesMock,
  SqlMock,
  StorageMock,
  TablesMock,
  TemplateMock,
  VectorMock,
} from "./mocks";

const read = (client: string[], query: string[]) => [...client, "", ...query];

/**
 * Basalt: a backend platform built on a SQL database. Reference: supabase.com
 * (see README.md). Even and calm: two-tone headings, a bento of products, one
 * console with tabs, then proof in three forms (stories, a wall, open source).
 */
export const BasaltPage = () => (
  <ExampleRoot name="basalt" css={css}>
    <Announcement
      text="Ship Week: five releases in five days."
      link={{ label: "See what shipped", href: "#" }}
    />
    <Header
      class="border-b"
      brand={
        <>
          <Mark /> basalt
        </>
      }
      links={[
        { label: "Product", href: "#" },
        { label: "Developers", href: "#" },
        { label: "Solutions", href: "#" },
        { label: "Pricing", href: "#" },
        { label: "Docs", href: "#" },
        { label: "Blog", href: "#" },
      ]}
      actions={
        <>
          <a href="#" class={button("outline", "square")}>
            Sign in
          </a>
          <a href="#" class={button("secondary", "square")}>
            Start a project
          </a>
        </>
      }
    />

    <main>
      <HeroColumns
        title="Start on a Saturday."
        accent="Still standing at scale."
        lead="Every Basalt project is a full SQL database, with sign-in, file storage, live updates, server functions and vector search around it. Use the parts you need."
        actions={
          <>
            <a href="#" class={button("primary", "square")}>
              Start a project
            </a>
            <a href="#" class={button("outline", "square")}>
              Book a demo
            </a>
          </>
        }
      />

      <BentoGrid
        cards={[
          {
            title: "Database",
            icon: "database",
            body: (
              <>
                Every project is <strong>a complete SQL database</strong>, the kind you can take
                with you if you leave.
              </>
            ),
            points: ["Yours to export at any time", "Access rules on every row", "Extensions"],
            visual: <ColumnsMock />,
          },
          {
            title: "Sign-in",
            icon: "key-round",
            body: (
              <>
                <strong>Add accounts and logins</strong>, and decide who sees which rows.
              </>
            ),
            visual: <AuthMock />,
          },
          {
            title: "Functions",
            icon: "zap",
            body: (
              <>
                Run your own code <strong>near your users, with no servers to look after</strong>.
              </>
            ),
            visual: <FunctionsMock />,
          },
          {
            title: "Storage",
            icon: "layers",
            body: (
              <>
                <strong>Store and serve files</strong> of any size, from avatars to video.
              </>
            ),
            visual: <StorageMock />,
          },
          {
            title: "Live updates",
            icon: "user",
            body: (
              <>
                <strong>Build things people use together</strong>, with changes sent as they happen.
              </>
            ),
            visual: <RealtimeMock />,
          },
          {
            title: "Vectors",
            icon: "sparkles",
            body: (
              <>
                Keep embeddings beside your data and <strong>search by meaning</strong>.
              </>
            ),
            visual: <VectorMock />,
          },
          {
            title: "Data API",
            icon: "link",
            body: (
              <>
                <strong>A REST API for every table</strong>, ready the moment you make it.
              </>
            ),
            visual: <ApiMock />,
          },
        ]}
        after={
          <>
            <strong>Take one part or all of them.</strong> Each is good alone, and together they
            share one login, one bill and one database.
          </>
        }
      />

      <LogoRow caption="Running on Basalt at teams that ship every week">
        <Wordmark name="Fernway" shape="wedge" />
        <Wordmark name="Oxbow" shape="ring" />
        <Wordmark name="Tidewell" shape="circle" />
        <Wordmark name="Quarry" shape="square" />
        <Wordmark name="Moorland" shape="bars" />
        <Wordmark name="Graft" shape="diamond" />
      </LogoRow>

      <Tabs
        name="console"
        title="Run your app from one console"
        muted="without switching between five tools"
        tabs={[
          { label: "Tables", panel: <TablesMock /> },
          { label: "SQL", panel: <SqlMock /> },
          { label: "Access rules", panel: <RulesMock /> },
        ]}
      />

      <Tabs
        name="framework"
        layout="side"
        title="Works with what you already write"
        muted="Five lines to your first query."
        tabs={[
          {
            label: "React",
            panel: (
              <CodePanel
                lines={read(
                  [
                    'import { createClient } from "@basalt/client";',
                    "",
                    "const db = createClient(url, key);",
                  ],
                  [
                    "export function Rooms() {",
                    '  const rooms = useQuery(() => db.from("rooms").select("*"));',
                    "  return <RoomList rooms={rooms} />;",
                    "}",
                  ],
                )}
              />
            ),
          },
          {
            label: "Svelte",
            panel: (
              <CodePanel
                lines={read(
                  [
                    "<script>",
                    '  import { createClient } from "@basalt/client";',
                    "  const db = createClient(url, key);",
                  ],
                  [
                    '  const rooms = db.from("rooms").select("*");',
                    "</script>",
                    "",
                    "{#await rooms then list}<RoomList {list} />{/await}",
                  ],
                )}
              />
            ),
          },
          {
            label: "Vue",
            panel: (
              <CodePanel
                lines={read(
                  [
                    "<script setup>",
                    'import { createClient } from "@basalt/client";',
                    "const db = createClient(url, key);",
                  ],
                  ['const { data: rooms } = await db.from("rooms").select("*");', "</script>"],
                )}
              />
            ),
          },
          {
            label: "Swift",
            panel: (
              <CodePanel
                lines={read(
                  ["import Basalt", "", "let db = BasaltClient(url: url, key: key)"],
                  ["let rooms: [Room] = try await db", '  .from("rooms").select().execute().value'],
                )}
              />
            ),
          },
          {
            label: "Python",
            panel: (
              <CodePanel
                lines={read(
                  ["from basalt import create_client", "", "db = create_client(url, key)"],
                  ['rooms = db.table("rooms").select("*").execute()'],
                )}
              />
            ),
          },
        ]}
      />

      <CardGallery
        title="Start from a working app"
        muted="with templates you can deploy today"
        more={{ label: "All templates", href: "#" }}
        columns={4}
        items={[
          {
            title: "Paid memberships",
            meta: "Next.js · Payments",
            body: "Sign-up, plans and a members-only area, with billing already wired in.",
            visual: <TemplateMock variant="plans" />,
            wide: true,
          },
          {
            title: "Team inbox",
            meta: "SvelteKit · Live updates",
            body: "A shared inbox with assignments and presence, updated as people work.",
            visual: <TemplateMock variant="inbox" />,
            wide: true,
          },
          {
            title: "Photo sharing",
            meta: "Expo",
            body: "Albums, uploads and comments, on a phone.",
          },
          {
            title: "Docs search",
            meta: "Python · Vectors",
            body: "Ask questions of your own documents.",
          },
          { title: "Job board", meta: "Remix", body: "Listings, applications and an admin view." },
          {
            title: "Waitlist",
            meta: "Astro",
            body: "Collect sign-ups and invite people in batches.",
          },
        ]}
      />

      <StorySpotlight
        muted="How growing teams"
        title="build on Basalt"
        more={{ label: "More customer stories", href: "#" }}
        story={{
          mark: (
            <span class="inline-flex items-center gap-2 text-lg font-semibold">
              <svg viewBox="0 0 16 16" class="size-4 fill-current" aria-hidden="true">
                <path d="M1 15 8 1l7 14Z" />
              </svg>
              Fernway
            </span>
          ),
          summary: "Bookings for 4,000 guesthouses, on one Basalt project.",
          quote:
            "We left three services in a month. The database was one we already knew, and everything else was already next to it.",
          person: "Ines Okafor, head of engineering, Fernway",
          href: "#",
        }}
        others={[
          {
            mark: <Wordmark name="Oxbow" shape="ring" />,
            result: "Cut their hosting bill by 60% in the first quarter.",
            href: "#",
          },
          {
            mark: <Wordmark name="Tidewell" shape="circle" />,
            result: "From prototype to 200,000 users without a rewrite.",
            href: "#",
          },
          {
            mark: <Wordmark name="Quarry" shape="square" />,
            result: "Shipped live editing for their whole product in a week.",
            href: "#",
          },
        ]}
      />

      <QuoteWall
        title="In their words"
        lead="What people say after their first week on Basalt."
        action={
          <a href="#" class={button("outline", "square")}>
            Join the forum
          </a>
        }
        posts={[
          {
            handle: "@mara_builds",
            text: "Moved my side project over on Sunday. Sign-in and uploads took an afternoon, not a week.",
          },
          {
            handle: "@devonwrites",
            text: "The table editor is the first admin panel I didn't have to build myself.",
          },
          {
            handle: "@k_achter",
            text: "Access rules in the database instead of in five places in my API. Why didn't we always do this?",
          },
          { handle: "@lumen_ops", text: "Our bill went down and the pager went quiet." },
          {
            handle: "@priya_dev",
            text: "Vector search next to the rest of my data means one less service to look after.",
          },
          { handle: "@tomasz_k", text: "Live cursors in our planning app in about forty lines." },
          {
            handle: "@hollowtree",
            text: "The docs are short, the examples run, and the errors tell you what to do. Rare.",
          },
          {
            handle: "@ri_dev",
            text: "Ran the whole thing on a client's own servers for their data rules. Same tools.",
          },
          {
            handle: "@felix_b",
            text: "Exported the database to test a migration locally. It's just SQL, and I love that.",
          },
          {
            handle: "@anouk_ui",
            text: "Built the first version in a weekend, as it says on the box.",
          },
          { handle: "@sami_codes", text: "Basalt is good." },
          { handle: "@jun_makes", text: "Still waiting for the catch." },
        ]}
      />

      <CtaBand
        title="Open source from the first commit"
        lead="Basalt is built in the open, and you can run all of it yourself."
        actions={
          <a href="#" class={button("outline", "square")}>
            Read the source
          </a>
        }
      />

      <CtaCenter
        title={
          <>
            Your first table is a minute away. <span class="text-primary">Free to start.</span>
          </>
        }
        action={
          <>
            <a href="#" class={button("outline", "square")}>
              Start a project
            </a>
            <a href="#" class={button("ghost", "square")}>
              Book a demo
            </a>
          </>
        }
      />

      <TrustRow
        title="Your data, kept safe and audited."
        seals={["SOC 2", "HIPAA", "ISO 27001"]}
        action={
          <a href="#" class={button("outline", "square")}>
            Security at Basalt
          </a>
        }
      />
    </main>

    <FooterColumns
      brand={
        <div class="space-y-6">
          <p class="flex items-center gap-2 text-lg font-semibold">
            <Mark /> basalt
          </p>
          <form action="#" class="space-y-2">
            <label for="basalt-news" class="block text-sm">
              Product news, once a month
            </label>
            <input
              id="basalt-news"
              type="email"
              name="email"
              autocomplete="email"
              placeholder="you@example.com"
              class="h-11 w-full rounded-md border border-base-content/50 bg-base-200 px-3 text-sm"
            />
            <button type="submit" class={`${button("outline", "square")} w-full`}>
              Subscribe
            </button>
          </form>
        </div>
      }
      columns={[
        { title: "Product", links: ["Database", "Sign-in", "Functions", "Storage", "Vectors"] },
        { title: "Developers", links: ["Docs", "Guides", "API reference", "Changelog", "Status"] },
        { title: "Solutions", links: ["Startups", "Agencies", "Enterprise", "AI apps"] },
        { title: "Resources", links: ["Blog", "Customers", "Templates", "Events"] },
        { title: "Company", links: ["About", "Careers", "Security", "Contact"] },
      ]}
      legal="© 2026 Basalt (a made-up company in the Frugal examples)"
    />
  </ExampleRoot>
);
