# Millrace

A made-up platform that runs coding agents as a pipeline. `/examples/millrace` under `npm run dev`.

**Layout after:** warp.dev, captured 2026-12-06.

**Taken:**

- An announcement bar above the header.
- A framed page: hairlines down both sides of the content, and a ruler of ticks between bands.
- Monospace headings over a sans body.
- A hero with a dot field across the full width.
- Feature rows that open one at a time beside a large panel.
- Metric cards with small charts, stacked layer bars, three cards, FAQ rows and a closing band.

**Not taken:** their ultramarine and lime, the name and logo, the customer logos and case-study photos, their product terms and the copy. The signal colour here is orange, used only for graphics.

**Sections:** `nav/Announcement`, `nav/Header`, `hero/HeroStack`, `testimonials/LogoRow`, `features/FeatureList`, `stats/MetricCards`, `features/LayerStack`, `features/FeatureCards`, `faq/Faq`, `cta/CtaBand`, `footer/FooterColumns`.

**Own parts (`mocks.tsx`):**

- `Frame` and `Ticks`: the ruled page.
- `DotField`: a fixed pattern, so every render matches.
- The connect, board and terminal pictures.

**Theme:** cool paper and ink, with signal orange in `--color-chart-1`. Headings use the system mono stack. `--radius-field` 0.25rem, square buttons.
