# Basalt

A made-up backend platform built on a SQL database. `/examples/basalt` under
`npm run dev`.

**Layout after:** supabase.com, captured 2026-12-06.

**Taken:**

- A split hero: a two-line headline on the left with the second line in the accent, the lead on the right, two small buttons.
- A bento of products, four across, the first card spanning two columns with a short list. Each card is one sentence with the key words at full strength and the rest muted, over a line drawing. A two-tone line closes it.
- Two-tone section headings throughout (one strong line, one muted).
- One console window with pill tabs for three views, then a code sample with framework tabs beside its heading.
- A templates grid (two wide cards with pictures, four plain), one large customer story beside shorter ones, a fading wall of posts, an open-source band, a centred close, a security line and a footer with a newsletter field.

**Not taken:** the name, bolt mark, green, typeface, the elephant, product names and every word of copy. The customers and posts are made up, and the story card is Basalt's own accent rather than a gradient.

**Sections:** `nav/Announcement`, `nav/Header`, `hero/HeroColumns`, `features/BentoGrid`, `testimonials/LogoRow`, `features/Tabs` (twice), `gallery/CardGallery`, `testimonials/StorySpotlight`, `testimonials/QuoteWall`, `cta/CtaBand`, `cta/CtaCenter`, `testimonials/TrustRow`, `footer/FooterColumns`.

**Own parts (`mocks.tsx`):** `Mark` (three stepped columns), the seven bento drawings, the tables, SQL and access-rules views in an `AppWindow`, `CodePanel` and `TemplateMock`.

**Theme:** cool white and graphite with one teal accent (`--color-primary`), used for the hero's second line, the main button and the drawings. Archivo at normal width, weight 500. `--radius` 0.5rem, square buttons.
