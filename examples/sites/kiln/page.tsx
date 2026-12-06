import { ExampleRoot } from "../../components/ui/ExampleRoot";
import { button } from "../../components/ui/button";
import { Header } from "../../components/sections/nav/Header";
import { HeroPrompt } from "../../components/sections/hero/HeroPrompt";
import { CardGallery } from "../../components/sections/gallery/CardGallery";
import { PricingTiers } from "../../components/sections/pricing/PricingTiers";
import { FeatureCards } from "../../components/sections/features/FeatureCards";
import { TrustRow } from "../../components/sections/testimonials/TrustRow";
import { Faq } from "../../components/sections/faq/Faq";
import { CtaPrompt } from "../../components/sections/cta/CtaPrompt";
import { FooterColumns } from "../../components/sections/footer/FooterColumns";
import { css } from "./theme";
import { AppThumb, Mark } from "./mocks";

const sizes = ["150 builds a month", "300 builds a month", "600 builds a month"];

/**
 * Kiln: an app builder you talk to. Reference: lovable.dev/pricing (see
 * README.md). The prompt box is the hero and the close, pricing is the middle
 * of the page, and the footer is a dark band.
 */
export const KilnPage = () => (
  <ExampleRoot name="kiln" css={css}>
    <Header
      brand={
        <>
          <Mark /> Kiln
        </>
      }
      links={[
        { label: "Product", href: "#" },
        { label: "Gallery", href: "#" },
        { label: "Learn", href: "#" },
        { label: "Pricing", href: "#" },
        { label: "Security", href: "#" },
      ]}
      actions={
        <>
          <a href="#" class={button("outline")}>
            Log in
          </a>
          <a href="#" class={button("secondary")}>
            Get started
          </a>
        </>
      }
    />

    <main>
      <HeroPrompt
        title={
          <>
            Say what you want.
            <br /> Kiln makes it.
          </>
        }
        lead="Describe an app in plain words. Kiln writes it, runs it and puts it online, and you keep shaping it by talking to it."
        prompt={{
          label: "Describe the app you want",
          placeholder: "Ask Kiln for a booking page for my pottery class…",
        }}
        suggestions={["A habit tracker", "A client portal", "A shared recipe box", "An RSVP page"]}
      />

      <CardGallery
        title="Made with Kiln this week"
        muted="by people who had never written code"
        more={{ label: "See the gallery", href: "#" }}
        items={[
          {
            title: "Glaze Notes",
            meta: "By a studio potter",
            body: "Firing logs and glaze recipes, with photos from every load.",
            visual: <AppThumb layout="list" tone={1} />,
          },
          {
            title: "Corner Shelf",
            meta: "By a bookshop owner",
            body: "Stock, holds and a weekly letter for a two-person shop.",
            visual: <AppThumb layout="grid" tone={2} />,
          },
          {
            title: "Shift Swap",
            meta: "By a ward nurse",
            body: "Trade shifts with colleagues without a group chat.",
            visual: <AppThumb layout="calendar" tone={3} />,
          },
          {
            title: "Plot 14",
            meta: "By a community garden",
            body: "Who waters what, and when the hose is free.",
            visual: <AppThumb layout="board" tone={4} />,
          },
          {
            title: "Tally",
            meta: "By a running club",
            body: "Weekly distance, a leaderboard and nothing else.",
            visual: <AppThumb layout="chart" tone={5} />,
          },
          {
            title: "Intake",
            meta: "By a physio clinic",
            body: "A first-visit form that books the appointment too.",
            visual: <AppThumb layout="form" tone={1} />,
          },
        ]}
      />

      <PricingTiers
        title="Start free. Pay when it's real."
        lead="Every plan builds, hosts and keeps your apps. Paid plans add builds, people and control."
        yearlyNote="2 months off"
        tiers={[
          {
            name: "Starter",
            blurb: "Try Kiln and keep what you make.",
            price: { monthly: "$0", yearly: "$0" },
            action: (
              <a href="#" class={button("outline")}>
                Start free
              </a>
            ),
            features: [
              "Up to 5 live apps",
              "A kiln.app address for each",
              "Invite people to edit",
              "Help from the community",
            ],
          },
          {
            name: "Maker",
            blurb: "For one person making things for real.",
            price: { monthly: "$24", yearly: "$20" },
            unit: "/ month",
            options: sizes,
            action: (
              <a href="#" class={button("primary")}>
                Get Maker
              </a>
            ),
            intro: "Everything in Starter, and",
            features: [
              "Your own domains",
              "Unused builds roll over",
              "Private apps",
              "No Kiln badge",
              "Help by email",
            ],
          },
          {
            name: "Studio",
            blurb: "For a team building together.",
            price: { monthly: "$48", yearly: "$40" },
            unit: "/ month",
            options: sizes,
            action: (
              <a href="#" class={button("outline")}>
                Get Studio
              </a>
            ),
            intro: "Everything in Maker, and",
            features: [
              "A shared workspace",
              "Roles and permissions",
              "Single sign-on",
              "Shared design kits",
              "Faster help",
            ],
          },
          {
            name: "Company",
            blurb: "For organisations with rules to follow.",
            price: { monthly: "Let's talk", yearly: "Let's talk" },
            action: (
              <a href="#" class={button("outline")}>
                Book a call
              </a>
            ),
            intro: "Everything in Studio, and",
            features: [
              "Volume pricing",
              "Audit logs",
              "Directory sync",
              "Data kept in your region",
              "A named contact",
              "A signed service level",
            ],
          },
        ]}
      />

      <FeatureCards
        title="Half price for learning and giving"
        cards={[
          {
            title: "Students",
            body: "Show you're enrolled and pay half for Maker while you study.",
            link: { label: "Check if you qualify", href: "#" },
          },
          {
            title: "Schools",
            body: "Class workspaces, teacher controls and one invoice a year.",
            link: { label: "Talk to us", href: "#" },
          },
          {
            title: "Nonprofits",
            body: "A Studio workspace at half price for registered charities.",
            link: { label: "Apply", href: "#" },
          },
        ]}
      />

      <TrustRow
        title="Checked every year by outside auditors."
        seals={["SOC 2", "ISO 27001", "GDPR"]}
        action={
          <a href="#" class={button("outline")}>
            Visit the trust center
          </a>
        }
      />

      <Faq
        title="Questions, answered"
        items={[
          {
            q: "What is Kiln?",
            a: "A tool that makes web apps from a description. You say what you want, Kiln writes and runs the code, and you change it by asking.",
          },
          {
            q: "What counts as a build?",
            a: "One request that changes your app: a new page, a fix, a different colour. Small requests and large ones both count as one.",
          },
          {
            q: "Do unused builds carry over?",
            a: "On Maker and above they roll over for one month. Starter builds reset each day.",
          },
          {
            q: "What happens to my apps if I stop paying?",
            a: "They stay online at their kiln.app address, and you can export the code whenever you like.",
          },
          {
            q: "Can I get a refund?",
            a: "Yes, within 14 days of starting a paid plan, if you have used less than a quarter of its builds.",
          },
          { q: "Who owns what I make?", a: "You do: the code, the words and the data." },
          {
            q: "Do you charge per person?",
            a: "Studio includes five people. Each extra person costs the same as a Maker plan.",
          },
        ]}
      />

      <CtaPrompt
        title="What will you make first?"
        prompt={{
          label: "Describe your first app",
          placeholder: "Ask Kiln for a sign-up page for my…",
        }}
      />
    </main>

    {/* The footer is always a dark band: `.dark` around a second scope of the
        same site picks up the theme's dark tokens, whatever mode the page is in. */}
    <div class="dark">
      <div data-example="kiln" class="bg-background text-foreground">
        <FooterColumns
          brand={
            <p class="flex items-center gap-2 text-lg font-semibold">
              <Mark /> Kiln
            </p>
          }
          columns={[
            {
              title: "Product",
              links: ["Pricing", "Gallery", "Templates", "Changelog", "Status"],
            },
            {
              title: "Use it for",
              links: ["Internal tools", "Client portals", "Prototypes", "Websites"],
            },
            { title: "Learn", links: ["Guides", "Videos", "Docs", "Blog"] },
            { title: "Community", links: ["Forum", "Partners", "Events", "Code of conduct"] },
            { title: "Company", links: ["About", "Careers", "Press", "Security", "Contact"] },
          ]}
          legal="© 2026 Kiln (a made-up company in the Frugal examples)"
        />
      </div>
    </div>
  </ExampleRoot>
);
