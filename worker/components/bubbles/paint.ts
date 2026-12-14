// Drawing bubbles on a canvas: a visitor's design, and the soap film over it.
// Shared by the floating field (which bakes each bubble into a sprite once,
// so a frame is only drawImage calls) and the studio (which draws the bubble
// being made). The SVG twin of the design drawing is in
// worker/views/bubbles/BubbleSvg.tsx; both trace strokes with `tracePoints`.

import {
  ERASER,
  GRID,
  INKS,
  RAINBOW,
  TINTS,
  WIDTHS,
  tracePoints,
  type Design,
} from "@server/lib/bubble-design";

const newCanvas = (w: number, h = w) => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
};

/**
 * The design on its own transparent layer, `size` pixels square. A layer of
 * its own so the eraser (destination-out) rubs out ink only, never what the
 * layer is later drawn over. Pass `into` to reuse a canvas.
 */
export function designLayer(design: Design, size: number, into?: HTMLCanvasElement) {
  const layer = into ?? newCanvas(size);
  if (layer.width !== Math.ceil(size)) layer.width = layer.height = Math.ceil(size);
  const ctx = layer.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, layer.width, layer.height);
  const k = size / GRID;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  let rainbow: CanvasGradient | null = null;
  for (const s of design.strokes) {
    ctx.globalCompositeOperation = s.ink === ERASER ? "destination-out" : "source-over";
    if (s.ink === RAINBOW) {
      if (!rainbow) {
        rainbow = ctx.createLinearGradient(0, 0, GRID, GRID);
        for (let i = 0; i <= 6; i++) rainbow.addColorStop(i / 6, `hsl(${i * 60} 95% 60%)`);
      }
      ctx.strokeStyle = rainbow;
    } else {
      ctx.strokeStyle = s.ink === ERASER ? "#000" : INKS[s.ink];
    }
    ctx.lineWidth = WIDTHS[s.width];
    ctx.beginPath();
    const pen = {
      move: (x: number, y: number) => ctx.moveTo(x, y),
      quad: (cx: number, cy: number, x: number, y: number) => ctx.quadraticCurveTo(cx, cy, x, y),
      line: (x: number, y: number) => ctx.lineTo(x, y),
    };
    tracePoints(s.points, false, pen);
    if (s.mirror) tracePoints(s.points, true, pen);
    ctx.stroke();
  }

  // The tint goes underneath what is already there, so erasing never cuts it.
  const tint = TINTS[design.tint];
  if (tint) {
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, GRID, GRID);
  }
  ctx.globalCompositeOperation = "source-over";
  return layer;
}

/**
 * The soap film: a clear middle, a coloured edge, a rainbow rim and a shine.
 * `drawn` keeps the middle clearer so a drawing shows through. `light` adds a
 * faint dark edge, which a pale bubble needs to be seen on a pale page.
 */
export function paintFilm(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  hue: number,
  { drawn = false, light = false } = {},
) {
  const body = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r);
  // On a dark page a pale film reads as grey glass, so the middle stays clearer there.
  const fill = drawn ? 0 : light ? 1 : 0.35;
  body.addColorStop(0, `hsla(${hue}, 100%, 97%, ${0.22 * fill})`);
  body.addColorStop(0.62, `hsla(${hue + 30}, 90%, 82%, ${drawn ? 0.04 : 0.12 * fill})`);
  body.addColorStop(0.88, `hsla(${hue + 70}, 95%, 72%, 0.3)`);
  body.addColorStop(1, `hsla(${hue + 140}, 95%, 66%, 0.62)`);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  const rimWidth = Math.max(1, r * 0.05);
  const rim =
    "createConicGradient" in ctx
      ? ctx.createConicGradient((hue * Math.PI) / 180, cx, cy)
      : (ctx as CanvasRenderingContext2D).createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  for (let i = 0; i <= 4; i++) {
    rim.addColorStop(i / 4, `hsla(${hue + i * 90}, 95%, ${light ? 62 : 72}%, 0.75)`);
  }
  ctx.strokeStyle = rim;
  ctx.lineWidth = rimWidth;
  ctx.beginPath();
  ctx.arc(cx, cy, r - rimWidth / 2, 0, Math.PI * 2);
  ctx.stroke();

  if (light) {
    ctx.strokeStyle = `hsla(${hue + 200}, 45%, 30%, 0.28)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 0.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Shine: a window reflection top left, a glint, and a soft lower arc.
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.42, cy - r * 0.5, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx - r * 0.12, cy - r * 0.7, r * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.76, 0.35, 1.25);
  ctx.stroke();
}

/**
 * One bubble baked into its own canvas at device resolution, `2r` CSS pixels
 * across plus a pixel of room. Baked once when the bubble appears; each frame
 * then only transforms and copies it.
 */
export function makeSprite(
  r: number,
  dpr: number,
  hue: number,
  design: Design | null,
  light: boolean,
) {
  const css = r * 2 + 2;
  const sprite = newCanvas(css * dpr);
  const ctx = sprite.getContext("2d")!;
  ctx.scale(dpr, dpr);
  const c = css / 2;
  if (design) {
    const layer = designLayer(design, r * 2 * dpr);
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = 0.95;
    ctx.drawImage(layer, c - r, c - r, r * 2, r * 2);
    ctx.restore();
  }
  paintFilm(ctx, c, c, r, hue, { drawn: !!design, light });
  return sprite;
}
