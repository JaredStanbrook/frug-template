import { raw } from "hono/html";
import type { FC } from "hono/jsx";
import {
  ERASER,
  GRID,
  INKS,
  RAINBOW,
  TINTS,
  WIDTHS,
  tracePoints,
  type Design,
  type Stroke,
} from "@server/lib/bubble-design";

// A visitor's drawing as an SVG bubble, drawn on the server from the cookie
// it is kept in, so the gallery is there at first paint with no script. The
// browser draws the same strokes on a canvas (worker/components/bubbles/),
// through the same `tracePoints`, so the two match.

const n = (v: number) => String(Math.round(v * 100) / 100);

const pathOf = (s: Stroke) => {
  let d = "";
  const one = (mirror: boolean) =>
    tracePoints(s.points, mirror, {
      move: (x, y) => (d += `M${n(x)} ${n(y)}`),
      quad: (cx, cy, x, y) => (d += `Q${n(cx)} ${n(cy)} ${n(x)} ${n(y)}`),
      line: (x, y) => (d += `L${n(x)} ${n(y)}`),
    });
  one(false);
  if (s.mirror) one(true);
  return d;
};

const strokeAttrs = (s: Stroke, colour: string) =>
  `d="${pathOf(s)}" fill="none" stroke="${colour}" stroke-width="${WIDTHS[s.width]}" stroke-linecap="round" stroke-linejoin="round"`;

/**
 * The strokes, in order. An eraser stroke rubs out only what came before it,
 * so everything drawn so far goes inside a mask that the eraser cuts.
 */
const strokesMarkup = (design: Design, id: string) => {
  let content = "";
  let defs = "";
  design.strokes.forEach((s, i) => {
    if (s.ink === ERASER) {
      const mask = `${id}-m${i}`;
      defs += `<mask id="${mask}" maskUnits="userSpaceOnUse" x="0" y="0" width="${GRID}" height="${GRID}"><rect width="${GRID}" height="${GRID}" fill="#fff"/><path ${strokeAttrs(s, "#000")}/></mask>`;
      content = `<g mask="url(#${mask})">${content}</g>`;
    } else {
      const colour = s.ink === RAINBOW ? "url(#bub-rainbow)" : INKS[s.ink];
      content += `<path ${strokeAttrs(s, colour)}/>`;
    }
  });
  return { content, defs };
};

/**
 * Gradients every bubble on the page shares. Render once, before the bubbles,
 * on any page that shows them.
 */
export const BubbleDefs: FC = () => {
  const rainbow = [0, 60, 120, 180, 240, 300, 360]
    .map((h, i) => `<stop offset="${n(i / 6)}" stop-color="hsl(${h} 95% 60%)"/>`)
    .join("");
  return (
    <svg width="0" height="0" class="absolute" aria-hidden="true" focusable="false">
      {raw(`<defs>
        <linearGradient id="bub-rainbow" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${GRID}" y2="${GRID}">${rainbow}</linearGradient>
        <radialGradient id="bub-film" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/>
          <stop offset="0.75" stop-color="#c9e7ff" stop-opacity="0.12"/>
          <stop offset="0.95" stop-color="#ff9ad5" stop-opacity="0.45"/>
          <stop offset="1" stop-color="#8ad8ff" stop-opacity="0.75"/>
        </radialGradient>
        <linearGradient id="bub-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#8ad8ff"/>
          <stop offset="0.35" stop-color="#ff9ad5"/>
          <stop offset="0.65" stop-color="#ffe66d"/>
          <stop offset="1" stop-color="#7cf2c2"/>
        </linearGradient>
      </defs>`)}
    </svg>
  );
};

/** One drawn bubble. `id` must be unique on the page (it names the masks). */
export const BubbleSvg: FC<{ design: Design; id: string; label: string; class?: string }> = ({
  design,
  id,
  label,
  class: cls,
}) => {
  const c = GRID / 2;
  const r = c - 0.75;
  const { content, defs } = strokesMarkup(design, id);
  const tint = TINTS[design.tint];
  return (
    <svg viewBox={`0 0 ${GRID} ${GRID}`} role="img" aria-label={label} class={cls}>
      {raw(`<defs><clipPath id="${id}-clip"><circle cx="${c}" cy="${c}" r="${r}"/></clipPath>${defs}</defs>
      <g clip-path="url(#${id}-clip)">
        ${tint ? `<circle cx="${c}" cy="${c}" r="${r}" fill="${tint}"/>` : ""}
        ${content}
      </g>
      <circle cx="${c}" cy="${c}" r="${r}" fill="url(#bub-film)"/>
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="url(#bub-rim)" stroke-width="1.2" stroke-opacity="0.8"/>
      <ellipse cx="${c - r * 0.42}" cy="${c - r * 0.5}" rx="${r * 0.2}" ry="${r * 0.11}" transform="rotate(-35 ${c - r * 0.42} ${c - r * 0.5})" fill="#fff" fill-opacity="0.85"/>
      <circle cx="${c - r * 0.18}" cy="${c - r * 0.68}" r="${r * 0.045}" fill="#fff" fill-opacity="0.8"/>`)}
    </svg>
  );
};
