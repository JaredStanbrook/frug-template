import { ExampleRoot } from "../../components/ui/ExampleRoot";
import { button } from "../../components/ui/button";
import { Wordmark } from "../../components/ui/Wordmark";
import { Announcement } from "../../components/sections/nav/Announcement";
import { Header } from "../../components/sections/nav/Header";
import { HeroStack } from "../../components/sections/hero/HeroStack";
import { LogoRow } from "../../components/sections/testimonials/LogoRow";
import { FeatureList } from "../../components/sections/features/FeatureList";
import { MetricCards } from "../../components/sections/stats/MetricCards";
import { LayerStack } from "../../components/sections/features/LayerStack";
import { FeatureCards } from "../../components/sections/features/FeatureCards";
import { Faq } from "../../components/sections/faq/Faq";
import { CtaBand } from "../../components/sections/cta/CtaBand";
import { FooterColumns } from "../../components/sections/footer/FooterColumns";
import { css } from "./theme";
import { BoardMock, CliTerminal, ConnectMock, DotField, Frame, LineTerminal, Ticks } from "./mocks";

/** The mark: three steps of a weir. */
const Mark = () => (
  <svg viewBox="0 0 24 24" class="size-6 fill-base-content" aria-hidden="true">
    <path d="M2 4h6v16H2zM9 9h6v11H9zM16 14h6v6h-6z" />
  </svg>
);

/**
 * Millrace: a platform that runs coding agents as a pipeline. Reference:
 * warp.dev (see README.md). A framed, technical page: ruled bands,
 * monospace headings, figures and diagrams over pictures.
 */
export const MillracePage = () => (
  <ExampleRoot name="millrace" css={css}>
    <Announcement
      text="Blueprints are here: map how work moves through your line."
      link={{ label: "Read the post", href: "#" }}
    />
    <Header
      class="border-b"
      brand={
        <>
          <Mark /> <span class="font-mono">millrace</span>
        </>
      }
      links={[
        { label: "Product", href: "#" },
        { label: "Docs", href: "#" },
        { label: "Customers", href: "#" },
        { label: "Pricing", href: "#" },
      ]}
      actions={
        <>
          <a href="#" class={button("ghost", "square")}>
            Sign in
          </a>
          <a href="#" class={button("outline", "square")}>
            Book a demo
          </a>
        </>
      }
    />

    <main>
      <Frame>
        <HeroStack
          title="Run your agents like a production line."
          lead="Millrace turns agents, models and the tasks you give them into one line you can watch, measure and improve."
          actions={
            <>
              <a href="#" class={button("primary", "square")}>
                Get started
              </a>
              <a href="#" class={button("outline", "square")}>
                Read the docs
              </a>
            </>
          }
          visual={<DotField />}
        />
        <Ticks />
        <LogoRow caption="Running on Millrace">
          <Wordmark name="Northgate" shape="ring" />
          <Wordmark name="Brightline" shape="bars" />
          <Wordmark name="Ferro" shape="square" />
          <Wordmark name="Oakum" shape="circle" />
          <Wordmark name="Parallax" shape="diamond" />
          <Wordmark name="Tidewater" shape="wedge" />
        </LogoRow>
        <Ticks />
        <FeatureList
          title="Define the line once, in code"
          lead="Every step, check and hand-off lives in one file you review like any other change."
          items={[
            {
              title: "Opinionated, then flexible",
              body: "Start from a working line in five minutes and change it as you learn what your team needs.",
            },
            {
              title: "Lines as code",
              body: "One file in your repository describes every step. Changes to it go through review like everything else.",
            },
            {
              title: "API, CLI and SDK",
              body: "Start a run from a script, a webhook or a terminal, and read its results the same way.",
            },
            {
              title: "Works with your tools",
              body: "Chat, issues and your repository: tasks arrive from where people already ask for work.",
            },
            {
              title: "Runs where you choose",
              body: "Our machines or yours. Your code and data never have to leave your network.",
            },
            {
              title: "Evals and memory",
              body: "Every run is scored, and the line remembers what worked for next time.",
            },
          ]}
          panel={<ConnectMock />}
        />
        <Ticks />
        <MetricCards
          title="Measure every run"
          lead="Know what the line costs, how often its work is accepted, and where it gets stuck."
          metrics={[
            {
              label: "Merged without edits",
              value: "94%",
              change: "+6 points this quarter",
              points: [70, 74, 73, 80, 84, 83, 88, 91, 94],
            },
            {
              label: "Time to first review",
              value: "11 min",
              change: "down from 3 hours",
              points: [180, 150, 120, 90, 60, 42, 30, 18, 11],
            },
            {
              label: "Cost per task",
              value: "$0.38",
              change: "−41% since March",
              points: [0.64, 0.61, 0.58, 0.55, 0.5, 0.47, 0.44, 0.4, 0.38],
            },
          ]}
        />
        <Ticks />
        <LayerStack
          title="Use as much of it as you need"
          lead="Bring your own agent, model or machines at any layer; Millrace fills in the rest."
          layers={[
            { name: "Layer 1", body: "Any agent: ours, an open-source one, or one you wrote." },
            { name: "Layer 2", body: "Any model, switched per step without changing the line." },
            { name: "Layer 3", body: "Your compute or ours, in the regions you pick." },
            { name: "Layer 4", body: "Your data stays where it is; the line goes to it." },
          ]}
        />
        <Ticks />
        <FeatureCards
          title="Millrace everywhere"
          cards={[
            {
              title: "Lines",
              body: "Watch every task move from queued to merged.",
              link: { label: "About lines", href: "#" },
              visual: <BoardMock />,
            },
            {
              title: "Terminal",
              body: "Run and inspect lines without leaving your shell.",
              link: { label: "Install", href: "#" },
              visual: <LineTerminal />,
            },
            {
              title: "Ask",
              body: "Question your line in plain words; get answers with links.",
              link: { label: "Try it", href: "#" },
              visual: <CliTerminal />,
            },
          ]}
        />
        <Ticks />
        <Faq
          title="Questions"
          items={[
            {
              q: "What is a line?",
              a: "A pipeline of steps, written in one file, that takes a task from a request to a merged change. Each step can be an agent, a check or a person.",
            },
            {
              q: "Do I need to change how my team works?",
              a: "No. Tasks come from the chat, issues and repository you already use, and changes arrive as ordinary pull requests.",
            },
            {
              q: "Can I use my own models?",
              a: "Yes. Each step names its model, and you can point any of them at your own endpoint.",
            },
            {
              q: "Where does my code run?",
              a: "On our machines by default, or on yours: the runner is one container you can host anywhere.",
            },
            {
              q: "How is it priced?",
              a: "Per task that finishes. Failed and cancelled runs are free.",
            },
            {
              q: "Is there a free plan?",
              a: "Yes: one line and 200 tasks a month, with no card needed.",
            },
          ]}
        />
        <Ticks />
        <CtaBand
          title="Building a line for your team?"
          lead="Talk to us for 30 minutes and leave with a working draft."
          actions={
            <a href="#" class={button("outline", "square")}>
              Book a demo
            </a>
          }
        />
      </Frame>
    </main>

    <FooterColumns
      brand={
        <p class="flex items-center gap-2 font-mono text-lg">
          <Mark /> millrace
        </p>
      }
      columns={[
        { title: "Product", links: ["Lines", "Terminal", "Ask", "Pricing"] },
        { title: "Developers", links: ["Docs", "CLI", "SDK", "Status"] },
        { title: "Company", links: ["About", "Careers", "Customers", "Blog"] },
        { title: "Legal", links: ["Terms", "Privacy", "Security", "DPA"] },
      ]}
      legal="© 2026 Millrace (a made-up company in the Frugal examples)"
    />
  </ExampleRoot>
);
