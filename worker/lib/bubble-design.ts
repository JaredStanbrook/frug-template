// worker/lib/bubble-design.ts
//
// A visitor's drawn bubble, and the compact text it is kept as in a cookie.
// Shared by the server (which reads the cookies to draw the gallery as SVG)
// and the browser (the studio writes them, the floating field reads them), so
// it stays plain TypeScript: no Node or DOM APIs.
//
// Why so compact: cookies ride along on every request, and Cloudflare caps a
// request's headers. Six drawings of at most MAX_CHARS each keep the whole
// Cookie header well under that, wherever the visitor goes on the site.
//
// Format (version 1), all in the base64url alphabet, which needs no escaping
// in a cookie:
//
//   "1" <tint> ( "." <ink> <width|mirror> <x><y> <x><y> … )*
//
// Points sit on a GRID×GRID square, one character per coordinate.

export const GRID = 64;
export const SLOTS = 6;
export const MAX_CHARS = 1200;
export const COOKIE_PREFIX = "bub";
/** A year: a drawing is kept until the visitor pops it. */
export const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/**
 * Ink colours. They are the drawing's own content, the same in either theme,
 * so they are fixed values rather than theme tokens.
 */
export const INKS = [
  "#1f1147",
  "#ffffff",
  "#ff4d8d",
  "#ff8a3d",
  "#ffd23f",
  "#7bd389",
  "#2ec4b6",
  "#3a86ff",
  "#8338ec",
  "#c77dff",
  "#ff99c8",
  "#a0e7e5",
  "#8d5a3b",
  "#9aa5b1",
] as const;
export const ERASER = INKS.length;
export const RAINBOW = INKS.length + 1;
export const INK_NAMES = [
  "Grape",
  "White",
  "Bubblegum",
  "Tangerine",
  "Lemon",
  "Mint",
  "Lagoon",
  "Sky",
  "Violet",
  "Lilac",
  "Blush",
  "Seafoam",
  "Cocoa",
  "Pebble",
];

/** Brush widths, in grid units. */
export const WIDTHS = [1, 2, 3.5, 6] as const;
export const WIDTH_NAMES = ["Fine", "Medium", "Thick", "Chunky"];

/** The wash behind a drawing. 0 is a clear bubble. */
export const TINTS = [
  null,
  "#ffd6e8",
  "#ffe5c2",
  "#fff5b8",
  "#d4f8dc",
  "#ccf5f2",
  "#d6e6ff",
  "#e9dcff",
] as const;
export const TINT_NAMES = ["Clear", "Pink", "Peach", "Lemon", "Mint", "Aqua", "Sky", "Lavender"];

export type Stroke = {
  /** Index into INKS, or ERASER, or RAINBOW. */
  ink: number;
  /** Index into WIDTHS. */
  width: number;
  /** Also drawn reflected left to right. */
  mirror: boolean;
  /** Flat [x0, y0, x1, y1, …], integers in 0..GRID-1. */
  points: number[];
};

export type Design = { tint: number; strokes: Stroke[] };

export const emptyDesign = (): Design => ({ tint: 0, strokes: [] });

const SHAPE = /^1[A-Za-z0-9_-](\.[A-Za-z0-9_-]{4,})*$/;

export function encodeDesign(design: Design): string {
  let out = "1" + B64[design.tint];
  for (const s of design.strokes) {
    out += "." + B64[s.ink] + B64[s.width + (s.mirror ? 4 : 0)];
    for (const p of s.points) out += B64[p];
  }
  return out;
}

/** The design in a cookie value, or null if it is not one (tampered, or too big). */
export function decodeDesign(value: string | undefined | null): Design | null {
  if (!value || value.length > MAX_CHARS || !SHAPE.test(value)) return null;
  const tint = B64.indexOf(value[1]);
  if (tint >= TINTS.length) return null;
  const strokes: Stroke[] = [];
  for (const part of value.slice(3).split(".")) {
    if (!part) continue;
    const ink = B64.indexOf(part[0]);
    const wm = B64.indexOf(part[1]);
    const coords = part.slice(2);
    if (ink > RAINBOW || wm > 7 || coords.length % 2) return null;
    const points = [...coords].map((ch) => B64.indexOf(ch));
    strokes.push({ ink, width: wm % 4, mirror: wm >= 4, points });
  }
  return strokes.length ? { tint, strokes } : null;
}

export const cookieName = (slot: number) => `${COOKIE_PREFIX}${slot}`;

/** Every drawing in a cookie jar, by slot. Works on `document.cookie` or a parsed object. */
export function designsFromCookies(
  jar: string | Record<string, string | undefined>,
  slots = SLOTS,
): { slot: number; value: string; design: Design }[] {
  const read =
    typeof jar === "string"
      ? (name: string) => jar.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`))?.[1]
      : (name: string) => jar[name];
  const out: { slot: number; value: string; design: Design }[] = [];
  for (let slot = 0; slot < Math.min(slots, SLOTS); slot++) {
    const value = read(cookieName(slot));
    const design = decodeDesign(value);
    if (value && design) out.push({ slot, value, design });
  }
  return out;
}

/**
 * Traces a stroke as smooth curves through the midpoints of its grid points,
 * which hides the grid's steps. Calls `move`, `quad` and `line` in the
 * drawing's own units (0..GRID), so a canvas and an SVG path draw the same
 * shape. One point is a dot: `move` then `line` to the same place.
 */
export function tracePoints(
  points: number[],
  mirror: boolean,
  pen: {
    move(x: number, y: number): void;
    quad(cx: number, cy: number, x: number, y: number): void;
    line(x: number, y: number): void;
  },
) {
  const n = points.length / 2;
  if (n === 0) return;
  const x = (i: number) => (mirror ? GRID - 1 - points[i * 2] : points[i * 2]) + 0.5;
  const y = (i: number) => points[i * 2 + 1] + 0.5;
  pen.move(x(0), y(0));
  if (n === 1) return pen.line(x(0), y(0));
  for (let i = 1; i < n - 1; i++) {
    pen.quad(x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
  }
  pen.line(x(n - 1), y(n - 1));
}

/**
 * Drops points that sit on a near-straight run (Ramer–Douglas–Peucker), so a
 * slow, steady line costs a few characters instead of one per grid step.
 */
export function simplify(points: number[], tolerance = 0.6): number[] {
  const n = points.length / 2;
  if (n < 3) return points;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack: [number, number][] = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const ax = points[a * 2],
      ay = points[a * 2 + 1];
    const dx = points[b * 2] - ax,
      dy = points[b * 2 + 1] - ay;
    const len = Math.hypot(dx, dy) || 1;
    let worst = -1,
      far = 0;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * (points[i * 2] - ax) - dx * (points[i * 2 + 1] - ay)) / len;
      if (d > far) [far, worst] = [d, i];
    }
    if (worst > 0 && far > tolerance) {
      keep[worst] = 1;
      stack.push([a, worst], [worst, b]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(points[i * 2], points[i * 2 + 1]);
  return out;
}
