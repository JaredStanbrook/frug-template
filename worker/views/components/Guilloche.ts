import { html, raw } from "hono/html";

/**
 * Guilloche: the fine interlaced linework engraved on banknotes, and the
 * theme's one ornament. Drawn in `currentColor`, so a text colour class sets
 * it (`text-engrave` for linework, `text-primary` for the mark).
 *
 * Each band is one wavy ring, drawn once and repeated as rotated copies:
 * rotating a ring of n lobes by a fraction of a lobe shifts its phase, and the
 * copies braid into the band. So the whole rosette is three short paths, not
 * thousands of points.
 */

/** A closed ring whose radius swings `amp` either side of `r`, `lobes` times. */
const ring = (r: number, amp: number, lobes: number, steps = 360) => {
  const points: string[] = [];
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * 2 * Math.PI;
    const rho = r + amp * Math.sin(lobes * t);
    points.push(`${(rho * Math.cos(t)).toFixed(1)} ${(rho * Math.sin(t)).toFixed(1)}`);
  }
  return `M${points.join("L")}Z`;
};

interface Band {
  r: number;
  amp: number;
  lobes: number;
  copies: number;
}

/** `<defs>` paths plus their rotated copies; ids are scoped by `name`. */
const bands = (name: string, list: Band[]) => {
  const defs = list.map((b, i) => `<path id="${name}-${i}" d="${ring(b.r, b.amp, b.lobes)}"/>`);
  const uses = list.flatMap((b, i) =>
    Array.from({ length: b.copies }, (_, k) => {
      const turn = ((360 / b.lobes) * k) / b.copies;
      return `<use href="#${name}-${i}" transform="rotate(${turn.toFixed(2)})"/>`;
    }),
  );
  return `<defs>${defs.join("")}</defs>${uses.join("")}`;
};

/** Built once at module load: the rosette never changes between requests. */
const ROSETTE = bands("rosette", [
  { r: 136, amp: 14, lobes: 20, copies: 6 },
  { r: 104, amp: 18, lobes: 14, copies: 6 },
  { r: 74, amp: 13, lobes: 10, copies: 5 },
  // Wide petals across all three bands, which tie them into one rosette.
  { r: 104, amp: 46, lobes: 7, copies: 3 },
]);

// The mark is drawn more than once per page (header, phone menu), and each
// copy needs its own ids: a counter keeps them unique.
let marks = 0;
const MARK_BAND: Band[] = [{ r: 10.5, amp: 2.4, lobes: 8, copies: 4 }];

/**
 * The large rosette, with an empty field in the middle for whatever sits on
 * top of it (the home page puts the price there). Decorative: aria-hidden.
 */
export const Rosette = ({ class: className = "" }: { class?: string } = {}) => html`
  <svg
    viewBox="-160 -160 320 320"
    class="${className}"
    fill="none"
    stroke="currentColor"
    stroke-width="0.6"
    aria-hidden="true"
  >
    ${raw(ROSETTE)}
    <circle r="154" stroke-width="1" />
    <circle r="150" />
    <circle r="56" stroke-width="1" />
    <circle r="52" />
  </svg>
`;

/** The brand mark: one braided ring around a dot, for the header. */
export const BrandMark = ({ class: className = "h-7 w-7" }: { class?: string } = {}) => html`
  <svg
    viewBox="-16 -16 32 32"
    class="shrink-0 text-primary ${className}"
    fill="none"
    stroke="currentColor"
    stroke-width="0.9"
    aria-hidden="true"
  >
    ${raw(bands(`mark${(marks = (marks + 1) % 1000)}`, MARK_BAND))}
    <circle r="15" stroke-width="1.4" />
    <circle r="3.2" fill="currentColor" stroke="none" />
  </svg>
`;
