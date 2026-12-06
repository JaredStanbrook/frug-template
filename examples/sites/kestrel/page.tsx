import { ExampleRoot } from "../../components/ui/ExampleRoot";
import { button } from "../../components/ui/button";
import { CopyCommand } from "../../components/ui/CopyCommand";
import { Wordmark } from "../../components/ui/Wordmark";
import { Header } from "../../components/sections/nav/Header";
import { HeroStack } from "../../components/sections/hero/HeroStack";
import { LogoRow } from "../../components/sections/testimonials/LogoRow";
import { FeatureRow } from "../../components/sections/features/FeatureRow";
import { QuoteGrid } from "../../components/sections/testimonials/QuoteGrid";
import { FeatureCards } from "../../components/sections/features/FeatureCards";
import { PostList } from "../../components/sections/blog/PostList";
import { CtaCenter } from "../../components/sections/cta/CtaCenter";
import { FooterColumns } from "../../components/sections/footer/FooterColumns";
import { css } from "./theme";
import {
  EditorMock,
  HandoffMock,
  ModelsMock,
  PaintField,
  ReviewMock,
  RunsMock,
  SdkMock,
  ToolsMock,
} from "./mocks";

/** The mark: a wing in a rounded square. */
const Mark = () => (
  <svg viewBox="0 0 24 24" class="size-6" aria-hidden="true">
    <rect width="24" height="24" rx="6" class="fill-primary" />
    <path
      d="M5 15c4-1 7-4 9-9 1 4 0 8-3 10 3 0 5-1 8-3-2 4-6 6-11 6-1 0-2-2-3-4Z"
      class="fill-primary-foreground"
    />
  </svg>
);

/**
 * Kestrel: an AI code editor. Reference: cursor.com (see README.md). The
 * product is the hero: a short headline, then the editor itself, then one
 * feature per painted band.
 */
export const KestrelPage = () => (
  <ExampleRoot name="kestrel" css={css}>
    <Header
      brand={
        <>
          <Mark /> Kestrel
        </>
      }
      links={[
        { label: "Product", href: "#" },
        { label: "Agents", href: "#" },
        { label: "Enterprise", href: "#" },
        { label: "Pricing", href: "#" },
        { label: "Changelog", href: "#" },
      ]}
      actions={
        <>
          <a href="#" class={button("ghost")}>
            Sign in
          </a>
          {/* One filled button per page: the hero's. */}
          <a href="#" class={button("secondary")}>
            Download
          </a>
        </>
      }
    />

    <main>
      <HeroStack
        title="The editor where agents do the busywork."
        actions={
          <>
            <a href="#" class={button("primary")}>
              Download for macOS
            </a>
            <a href="#" class={button("secondary")}>
              Book a demo
            </a>
          </>
        }
        visual={
          <PaintField>
            <EditorMock />
          </PaintField>
        }
      />

      <LogoRow caption="Used every day by teams at">
        <Wordmark name="Northgate" shape="ring" />
        <Wordmark name="Brightline" shape="bars" />
        <Wordmark name="Ferro" shape="square" />
        <Wordmark name="Oakum" shape="circle" />
        <Wordmark name="Parallax" shape="diamond" />
        <Wordmark name="Tidewater" shape="wedge" />
      </LogoRow>

      <div class="py-10">
        <FeatureRow
          title="Agents turn a sentence into a change."
          detail="Say what you want, answer its questions, and review the plan before any code is written."
          visual={
            <PaintField>
              <HandoffMock />
            </PaintField>
          }
        >
          <a
            href="#"
            class="inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline"
          >
            How agents work
          </a>
        </FeatureRow>
        <FeatureRow
          flip
          title="Work goes on while you do something else."
          detail="Agents run side by side on their own machines and come back with a diff, tests and a recording."
          visual={
            <PaintField>
              <RunsMock />
            </PaintField>
          }
        />
        <FeatureRow
          title="In every tool you already use."
          detail="Kestrel runs in your terminal, answers in team chat and reviews pull requests."
          visual={
            <PaintField>
              <ToolsMock />
            </PaintField>
          }
        >
          <CopyCommand command="curl -fsSL https://kestrel.example/install.sh | sh" />
        </FeatureRow>
      </div>

      <QuoteGrid
        title="How teams describe it"
        quotes={[
          {
            quote:
              "We stopped writing tickets for small fixes. Someone describes it in chat and the pull request is there before lunch.",
            name: "Dana Okafor",
            role: "Engineering lead, Northgate",
          },
          {
            quote:
              "The plan step is the part I trust. I can see what it will touch before it touches anything.",
            name: "Leo Brandt",
            role: "Staff engineer, Ferro",
          },
          {
            quote:
              "Our onboarding went from two weeks to three days. New people ask the editor before they ask a person.",
            name: "Mei Lin",
            role: "CTO, Parallax",
          },
          {
            quote:
              "Four agents running at once on a Friday afternoon cleared a quarter's worth of upgrade chores.",
            name: "Sam Reyes",
            role: "Platform engineer, Oakum",
          },
          {
            quote:
              "It reads the codebase the way a senior engineer does: the tests first, then the code.",
            name: "Ana Petrova",
            role: "Founder, Tidewater",
          },
          {
            quote: "Reviews are faster because every change arrives with the reason it was made.",
            name: "Tom Iwu",
            role: "Engineering manager, Brightline",
          },
        ]}
      />

      <FeatureCards
        title="Yours to shape"
        cards={[
          {
            title: "Pick the model for the job",
            body: "Fast for edits, deep for plans, or your own endpoint.",
            link: { label: "Models", href: "#" },
            visual: <ModelsMock />,
          },
          {
            title: "Build your own agents",
            body: "The same agents, from code: start one from a script or a webhook.",
            link: { label: "SDK docs", href: "#" },
            visual: <SdkMock />,
          },
          {
            title: "Review in the browser",
            body: "Every agent's work lands as a pull request, with its plan attached.",
            link: { label: "Code review", href: "#" },
            visual: <ReviewMock />,
          },
        ]}
      />

      <PostList
        title="Changelog"
        posts={[
          { date: "2026-12-02", tag: "3.4", title: "Agents can ask before they act", href: "#" },
          { date: "2026-11-18", tag: "3.3", title: "Recordings of every agent run", href: "#" },
          { date: "2026-11-04", tag: "3.2", title: "Bring your own model endpoint", href: "#" },
          { date: "2026-10-21", tag: "3.1", title: "Pull request review in chat", href: "#" },
        ]}
        more={{ label: "See the whole changelog", href: "#" }}
      />

      <CtaCenter
        title="Try Kestrel now."
        action={
          <a href="#" class={button("primary")}>
            Download for macOS
          </a>
        }
      />
    </main>

    <FooterColumns
      brand={
        <p class="flex items-center gap-2 text-lg font-semibold">
          <Mark /> Kestrel
        </p>
      }
      columns={[
        { title: "Product", links: ["Editor", "Agents", "Pricing", "Download"] },
        { title: "Resources", links: ["Docs", "Changelog", "Blog", "Forum"] },
        { title: "Company", links: ["About", "Careers", "Customers", "Contact"] },
        { title: "Legal", links: ["Terms", "Privacy", "Security", "Status"] },
      ]}
      legal="© 2026 Kestrel (a made-up company in the Frugal examples)"
    />
  </ExampleRoot>
);
