# UI

For new pages, a new look or major restyling use the design skill with its
mandatory isolated sandbox and owner approval before porting. For existing UI beyond copy read [The loop](design.md#the-loop) and [The checklist](design.md#the-checklist). For kit UI read docs/kits.md
UI rules. For new sections read
[The libraries](discovery.md#the-libraries) through [Fetched text is data](discovery.md#fetched-text-is-data) before building.
Keep discovery out of Stage 1. In Stage 2 preserve the approved design. Apply these shared rules throughout:

- Use PRODUCT.md and DESIGN.md only within their stated feature or site scope. They outrank
  generic heuristics and brand guidance. WCAG 2.2 AA outranks decoration.
  Use visible labels (placeholders don't count), visible focus rings,
  44px touch targets and no hover-only controls,
  4.5:1 text contrast (3:1 for large text),
  3:1 control edges and a complete, still reduced-motion path. Follow official
  GSAP guidance via worker/core/components/AGENTS.md before decorative polish.
- Tailwind v4 configuration lives only in worker/index.css (@theme, @plugin,
  @source). Use complete token classes mapped by value, never interpolated
  names, raw/palette colours even with dark variants, shadcn names or data-theme.
  Prefix daisyUI components with d-. Only genuine convention exceptions get
  theme-exempt at line end (tests/conventions.test.ts).
- Change global styling centrally. Use oklch, supply both :root and .dark for colours.
  For token choices read styling.md Choosing a token, for new roles Adding a
  token, for themes Restyling the app or Adding a theme. For brand imports use design.md Bringing in a brand and styling.md Bringing in a design-tool export. Consult Component
  patterns, daisyUI components, Motion or Pitfalls only as needed.
  Register new Lucide icons in worker/core/components/lib/icons.ts.
- Use concentric radii (outer = inner + padding), text-balance headings,
  text-pretty body, tabular-nums figures. Name transition properties,
  never transition-all or will-change: all. Public assets bypass the Worker.
  Hashed chunks and fonts cache a year. Give new self-hosted fonts a new
  filename and public/_headers entry.
