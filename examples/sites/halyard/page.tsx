import { ExampleRoot } from "../../components/ui/ExampleRoot";
import { button } from "../../components/ui/button";
import { Wordmark } from "../../components/ui/Wordmark";
import { Header } from "../../components/sections/nav/Header";
import { HeroSplit } from "../../components/sections/hero/HeroSplit";
import { LogoRow } from "../../components/sections/testimonials/LogoRow";
import { FeatureTriptych } from "../../components/sections/features/FeatureTriptych";
import { StatRow } from "../../components/sections/stats/StatRow";
import { CtaBand } from "../../components/sections/cta/CtaBand";
import { FooterColumns } from "../../components/sections/footer/FooterColumns";
import { css } from "./theme";
import { BrowserMock, ChatMock, DeployMock, Sail } from "./mocks";

/**
 * Halyard: a hosting platform for agents and apps. Reference: vercel.com
 * (see README.md). Monochrome and spacious: one huge claim, then bands that
 * each pair the product with a customer's result.
 */
export const HalyardPage = () => (
  <ExampleRoot name="halyard" css={css}>
    <Header
      class="border-b"
      brand={
        <>
          <Sail class="size-5" /> Halyard
        </>
      }
      links={[
        { label: "Products", href: "#" },
        { label: "Solutions", href: "#" },
        { label: "Docs", href: "#" },
        { label: "Enterprise", href: "#" },
        { label: "Pricing", href: "#" },
      ]}
      actions={
        <>
          <a href="#" class={button("ghost", "square")}>
            Log in
          </a>
          <a href="#" class={button("outline", "square")}>
            Sign up
          </a>
        </>
      }
    />

    <main>
      <HeroSplit
        title="Infrastructure for agents"
        actions={
          <>
            <a href="#" class={button("primary", "square")}>
              Deploy now
            </a>
            <a href="#" class={button("secondary", "square")}>
              Read the docs
            </a>
          </>
        }
        mark={<Sail class="w-40 md:w-56" />}
        entries={[
          { label: "For coding agents", href: "#" },
          { label: "For apps and their agents", href: "#" },
          { label: "For jobs that run on their own", href: "#" },
        ]}
      />

      <LogoRow>
        <Wordmark name="Northgate" shape="ring" />
        <Wordmark name="Brightline" shape="bars" />
        <Wordmark name="Ferro" shape="square" />
        <Wordmark name="Oakum" shape="circle" />
        <Wordmark name="Parallax" shape="diamond" />
        <Wordmark name="Tidewater" shape="wedge" />
      </LogoRow>

      <FeatureTriptych
        title="Run agents on machines built for them"
        visual={<ChatMock />}
        outcome={
          <>
            Northgate{" "}
            <span class="text-muted-foreground">
              runs four million agent conversations a day on Halyard.
            </span>
          </>
        }
        features={[
          { label: "Workflows that survive restarts", href: "#" },
          { label: "Sandboxed machines", href: "#" },
          { label: "One gateway for every model", href: "#" },
          { label: "Compute that scales to zero", href: "#" },
        ]}
      />

      <FeatureTriptych
        flip
        title="Ship apps that grow from zero to millions"
        visual={<BrowserMock />}
        outcome={
          <>
            Brightline{" "}
            <span class="text-muted-foreground">
              serves 90 million visits a month from Halyard's network.
            </span>
          </>
        }
        features={[
          { label: "A global network", href: "#" },
          { label: "A preview for every branch", href: "#" },
          { label: "Functions without servers", href: "#" },
          { label: "A firewall in front of it all", href: "#" },
        ]}
      />

      <StatRow
        stats={[
          { value: "99.99%", label: "uptime over the last year" },
          { value: "120", label: "regions, chosen per request" },
          { value: "40 s", label: "median time from push to live" },
        ]}
      />

      <FeatureTriptych
        title="Every push is a preview"
        visual={<DeployMock />}
        outcome={
          <>
            Ferro{" "}
            <span class="text-muted-foreground">
              reviews every change on a live link before it reaches a customer.
            </span>
          </>
        }
        features={[
          { label: "Preview links", href: "#" },
          { label: "Comments on the page", href: "#" },
          { label: "Instant rollback", href: "#" },
          { label: "Logs and traces", href: "#" },
        ]}
      />

      <CtaBand
        title="Deploy your first agent in minutes."
        lead="Start free. Pay only when it runs."
        actions={
          <>
            <a href="#" class={button("primary", "square")}>
              Start deploying
            </a>
            <a href="#" class={button("outline", "square")}>
              Talk to sales
            </a>
          </>
        }
      />
    </main>

    <FooterColumns
      brand={
        <p class="flex items-center gap-2 text-lg font-semibold">
          <Sail class="size-5" /> Halyard
        </p>
      }
      columns={[
        { title: "Products", links: ["Agents", "Hosting", "Functions", "Storage"] },
        { title: "Resources", links: ["Docs", "Guides", "Templates", "Changelog"] },
        { title: "Company", links: ["About", "Careers", "Customers", "Blog"] },
        { title: "Legal", links: ["Terms", "Privacy", "Security", "Status"] },
      ]}
      legal="© 2026 Halyard (a made-up company in the Frugal examples)"
    />
  </ExampleRoot>
);
