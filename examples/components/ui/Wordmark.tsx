/**
 * Made-up customer marks for a logo row: a small shape and a name. Real
 * companies' logos are trademarks, so the examples never use them; a real site
 * swaps these for its own customers' files.
 */
const shapes = {
  circle: <circle cx="8" cy="8" r="7" />,
  square: <rect x="1" y="1" width="14" height="14" rx="2" />,
  diamond: <path d="M8 0.5 15.5 8 8 15.5 0.5 8Z" />,
  bars: <path d="M1 2h14v3H1zM1 6.5h10v3H1zM1 11h6v3H1z" />,
  ring: <path d="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm0 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z" />,
  wedge: <path d="M1 15 8 1l7 14Z" />,
};

export type MarkShape = keyof typeof shapes;

export const Wordmark = ({ name, shape }: { name: string; shape: MarkShape }) => (
  <span class="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-muted-foreground">
    <svg viewBox="0 0 16 16" class="size-4 fill-current" aria-hidden="true">
      {shapes[shape]}
    </svg>
    {name}
  </span>
);
