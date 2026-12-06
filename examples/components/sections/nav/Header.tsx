import type { Child } from "hono/jsx";

export interface NavLink {
  label: string;
  href: string;
}

/**
 * Site header: brand, links, actions. On a phone the links and actions fold
 * into a `<details>` menu, so it needs no script.
 */
export const Header = ({
  brand,
  links,
  actions,
  class: className = "",
}: {
  brand: Child;
  links: NavLink[];
  actions: Child;
  class?: string;
}) => (
  <header class={`relative z-30 ${className}`}>
    <div class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4">
      <a href="#" class="inline-flex h-11 items-center gap-2 text-lg font-semibold tracking-tight">
        {brand}
      </a>
      <nav class="hidden flex-1 items-center gap-1 md:flex" aria-label="Main">
        {links.map((link) => (
          <a
            href={link.href}
            class="inline-flex h-11 items-center px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            {link.label}
          </a>
        ))}
      </nav>
      <div class="hidden items-center gap-2 md:flex">{actions}</div>

      <details class="group md:hidden">
        <summary class="inline-flex size-11 cursor-pointer list-none items-center justify-center [&::-webkit-details-marker]:hidden">
          <i data-lucide="menu" class="size-5 group-open:hidden" aria-hidden="true"></i>
          <i data-lucide="x" class="hidden size-5 group-open:block" aria-hidden="true"></i>
          <span class="sr-only">Menu</span>
        </summary>
        <div class="absolute inset-x-0 top-16 space-y-1 border-y bg-background px-4 pt-2 pb-4 shadow-lg">
          {links.map((link) => (
            <a href={link.href} class="flex h-11 items-center text-base">
              {link.label}
            </a>
          ))}
          <div class="flex flex-wrap gap-2 pt-3">{actions}</div>
        </div>
      </details>
    </div>
  </header>
);
