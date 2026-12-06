# Kiln

A made-up app builder you talk to. `/examples/kiln` under `npm run dev`.

**Layout after:** lovable.dev/pricing, captured 2026-12-06. Their home page
sits behind a bot check, so the capture is the pricing page, and Kiln's hero
reuses that page's closing idea: the prompt box on a glow.

**Taken:**

- The prompt box is the hero and the close, so the product's own input opens and ends the page.
- Pricing is the middle of the page: a Monthly/Yearly switch, then four tiers. Each tier is a raised card (name, line, price, a size picker, the button) on a flat panel holding the features. Paid tiers open with "Everything in X, and", so each list says only what is new. One filled button, on the tier to pick.
- Three small cards for students, schools and nonprofits under the tiers, then one line on audits with seals and a link.
- FAQ as title left, questions right. A dark footer band.

**Not taken:** the name, heart mark, the pink, orange and blue gradient, the typeface, plan names, prices and every word of copy. The gallery of made-up apps is Kiln's own (it follows Basalt's template grid).

**Sections:** `nav/Header`, `hero/HeroPrompt`, `gallery/CardGallery`, `pricing/PricingTiers`, `features/FeatureCards`, `testimonials/TrustRow`, `faq/Faq`, `cta/CtaPrompt`, `footer/FooterColumns`.

**Own parts (`mocks.tsx`):** `Mark` (an arch with a flame) and `AppThumb`, small app screens drawn in blocks on a tint of one `--color-chart-*` token.

**Theme:** bright warm white and ink, `--radius-field` 1rem, pill buttons, and an ember glow from the `--glow-a/b/c` tokens (amber, vermilion, plum). Archivo at 92% width, weight 650. The footer is always dark: a `.dark` box around a second `data-example="kiln"` scope picks up the theme's dark tokens in either mode.
