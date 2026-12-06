import { KestrelPage } from "./kestrel/page";
import { HalyardPage } from "./halyard/page";
import { MillracePage } from "./millrace/page";
import { KilnPage } from "./kiln/page";
import { BasaltPage } from "./basalt/page";

export interface ExampleSite {
  /** Its folder under examples/sites/ and its URL: /examples/<slug>. */
  slug: string;
  name: string;
  /** What the made-up company does, in a few words. */
  kind: string;
  /** The real site whose layout it follows. Never its brand or copy. */
  reference: string;
  /** The section components it uses, by tag. */
  sections: string[];
  /** The page, rendered alone (no template header or footer). */
  page: () => string | Promise<string>;
}

export const sites: ExampleSite[] = [
  {
    slug: "kestrel",
    name: "Kestrel",
    kind: "An AI code editor",
    reference: "https://cursor.com",
    sections: [
      "nav/Header",
      "hero/HeroStack",
      "testimonials/LogoRow",
      "features/FeatureRow",
      "testimonials/QuoteGrid",
      "features/FeatureCards",
      "blog/PostList",
      "cta/CtaCenter",
      "footer/FooterColumns",
    ],
    page: KestrelPage,
  },
  {
    slug: "halyard",
    name: "Halyard",
    kind: "A hosting platform for agents and apps",
    reference: "https://vercel.com",
    sections: [
      "nav/Header",
      "hero/HeroSplit",
      "testimonials/LogoRow",
      "features/FeatureTriptych",
      "stats/StatRow",
      "cta/CtaBand",
      "footer/FooterColumns",
    ],
    page: HalyardPage,
  },
  {
    slug: "millrace",
    name: "Millrace",
    kind: "A platform that runs coding agents as a pipeline",
    reference: "https://www.warp.dev",
    sections: [
      "nav/Announcement",
      "nav/Header",
      "hero/HeroStack",
      "testimonials/LogoRow",
      "features/FeatureList",
      "stats/MetricCards",
      "features/LayerStack",
      "features/FeatureCards",
      "faq/Faq",
      "cta/CtaBand",
      "footer/FooterColumns",
    ],
    page: MillracePage,
  },
  {
    slug: "kiln",
    name: "Kiln",
    kind: "An app builder you talk to",
    reference: "https://lovable.dev/pricing",
    sections: [
      "nav/Header",
      "hero/HeroPrompt",
      "gallery/CardGallery",
      "pricing/PricingTiers",
      "features/FeatureCards",
      "testimonials/TrustRow",
      "faq/Faq",
      "cta/CtaPrompt",
      "footer/FooterColumns",
    ],
    page: KilnPage,
  },
  {
    slug: "basalt",
    name: "Basalt",
    kind: "A backend platform built on a SQL database",
    reference: "https://supabase.com",
    sections: [
      "nav/Announcement",
      "nav/Header",
      "hero/HeroColumns",
      "features/BentoGrid",
      "testimonials/LogoRow",
      "features/Tabs",
      "gallery/CardGallery",
      "testimonials/StorySpotlight",
      "testimonials/QuoteWall",
      "cta/CtaBand",
      "cta/CtaCenter",
      "testimonials/TrustRow",
      "footer/FooterColumns",
    ],
    page: BasaltPage,
  },
];
