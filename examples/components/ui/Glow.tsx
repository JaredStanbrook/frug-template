/**
 * A soft glow of colour behind a section, from three tokens a site sets in its
 * theme: `--glow-a`, `--glow-b`, `--glow-c` (they fall back to the primary).
 * It fades out at the bottom, so it never ends in a hard line.
 * Decorative and behind everything: put it inside a `relative isolate
 * overflow-hidden` box (`isolate` keeps `-z-10` above the page background) and keep the text on the part that stays near background.
 */
export const Glow = ({ class: className = "" }: { class?: string }) => (
  <div
    aria-hidden="true"
    class={`pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,black_55%,transparent)] ${className}`}
    style="background:
      radial-gradient(60% 55% at 50% 80%, var(--glow-a, var(--color-primary)), transparent 70%),
      radial-gradient(40% 45% at 20% 78%, var(--glow-b, var(--color-primary)), transparent 70%),
      radial-gradient(40% 45% at 80% 78%, var(--glow-c, var(--color-primary)), transparent 70%);"
  ></div>
);
