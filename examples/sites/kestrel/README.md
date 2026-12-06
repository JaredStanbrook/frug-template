# Kestrel

A made-up AI code editor. `/examples/kestrel` under `npm run dev`.

**Layout after:** cursor.com, captured 2026-12-06.

**Taken:**

- The product is the hero: a short left-aligned headline, two pill buttons, then the editor in a window over a painted field.
- One feature per band. Each band is a panel with the heading as one sentence in two tones (the claim in ink, the detail greyed) beside a large window. The sides alternate.
- The install command with a copy button sits inside a feature's text.
- Plain quotes in a 3×2 grid, three "what's new" cards, a 4-column changelog, then "Try it now." centred.

**Not taken:** the name, logo and customer logos, the paintings and screenshots, the font, and every word of copy.

**Sections:** `nav/Header`, `hero/HeroStack`, `testimonials/LogoRow`, `features/FeatureRow`, `testimonials/QuoteGrid`, `features/FeatureCards`, `blog/PostList`, `cta/CtaCenter`, `footer/FooterColumns`.

**Own parts (`mocks.tsx`):** `PaintField` (three radial gradients from the `--paint-*` tokens), and the editor, hand-off, runs, chat-plus-terminal, model, SDK and review pictures.

**Theme:** warm paper and ink. Archivo at normal width, weight 400. `--radius-field` 0.75rem, pill buttons.
