import type { Child } from "hono/jsx";
import { ThemeSwitch } from "@views/components/ThemeSwitch";

/**
 * Brand, then columns of links, then a legal line with the template's theme
 * switch. Link columns wrap to two across on a phone.
 */
export const FooterColumns = ({
  brand,
  columns,
  legal,
}: {
  brand: Child;
  columns: { title: string; links: string[] }[];
  legal: string;
}) => (
  <footer class="mt-16 border-t">
    <div class="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-[1.2fr_repeat(4,1fr)]">
      <div class="col-span-full md:col-span-1">{brand}</div>
      <div class="col-span-full grid grid-cols-2 gap-8 sm:grid-cols-4 md:col-span-4">
        {columns.map((col) => (
          <div>
            <h2 class="text-sm font-medium">{col.title}</h2>
            <ul class="mt-2">
              {col.links.map((link) => (
                <li>
                  <a
                    href="#"
                    class="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground"
                  >
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
    <div class="mx-auto max-w-6xl px-4">
      <div class="flex flex-wrap items-center justify-between gap-4 border-t py-4 text-sm text-muted-foreground">
        <p>{legal}</p>
        {ThemeSwitch()}
      </div>
    </div>
  </footer>
);
