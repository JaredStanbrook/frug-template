// <bubble-studio>: draw a bubble, save it to a cookie, and release it into
// the floating field. The drawing is kept on the same 64×64 grid it is
// stored on, so what the visitor sees is exactly what is saved. The shelf of
// saved bubbles beside it is server-rendered (#bubble-gallery) and refreshed
// from the cookies after each save.

import { LitElement, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import htmx from "htmx.org";

import {
  COOKIE_MAX_AGE,
  ERASER,
  GRID,
  INKS,
  INK_NAMES,
  MAX_CHARS,
  RAINBOW,
  TINTS,
  TINT_NAMES,
  WIDTHS,
  WIDTH_NAMES,
  cookieName,
  decodeDesign,
  designsFromCookies,
  emptyDesign,
  encodeDesign,
  simplify,
  type Design,
  type Stroke,
} from "@server/lib/bubble-design";
import { designLayer, paintFilm } from "./paint";

const RAINBOW_SWATCH =
  "conic-gradient(hsl(0 95% 60%), hsl(60 95% 60%), hsl(120 95% 60%), hsl(180 95% 60%), hsl(240 95% 60%), hsl(300 95% 60%), hsl(360 95% 60%))";

const swatchButton =
  "relative size-11 shrink-0 cursor-pointer rounded-full border border-base-content/25 transition-[box-shadow,scale] duration-150 motion-safe:hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-base-100 aria-pressed:ring-4 aria-pressed:ring-primary aria-pressed:ring-offset-2 aria-pressed:ring-offset-base-100";

const toolButton =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-base-content/25 px-4 text-sm font-medium transition-colors hover:bg-base-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-content";

const heading = "mb-2 text-sm font-semibold text-base-content/70";

@customElement("bubble-studio")
export class BubbleStudio extends LitElement {
  @property({ type: Number, attribute: "max-designs" }) maxDesigns = 6;
  @property({ type: Number, attribute: "edit-slot" }) editSlot: number | null = null;
  @property({ attribute: "edit-design" }) editDesign = "";

  @state() private design: Design = emptyDesign();
  @state() private ink = 2;
  @state() private width = 1;
  @state() private erasing = false;
  @state() private mirror = false;
  @state() private status = "";
  @state() private used = 0;

  private canvas: HTMLCanvasElement | null = null;
  private layer: HTMLCanvasElement | undefined;
  private stroke: Stroke | null = null;
  private queued = 0;
  private resizeWatch = new ResizeObserver(() => this.fit());

  createRenderRoot() {
    return this;
  }

  connectedCallback() {
    super.connectedCallback();
    this.replaceChildren(); // the no-script message
    const loaded = decodeDesign(this.editDesign);
    if (loaded && this.editSlot !== null) {
      this.design = loaded;
      this.status = "Editing a saved bubble. Save to update it.";
    } else this.editSlot = null;
    this.used = encodeDesign(this.design).length;
    document.addEventListener("click", this.onShelfClick);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener("click", this.onShelfClick);
    this.resizeWatch.disconnect();
  }

  firstUpdated() {
    this.canvas = this.querySelector("canvas");
    if (this.canvas) this.resizeWatch.observe(this.canvas);
    this.fit();
  }

  updated() {
    this.paint();
  }

  // ---------------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------------

  private fit() {
    const c = this.canvas;
    if (!c) return;
    const px = Math.round(c.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
    if (px && c.width !== px) c.width = c.height = px;
    this.paint();
  }

  private paint() {
    const c = this.canvas;
    if (!c || !c.width) return;
    const ctx = c.getContext("2d")!;
    const s = c.width;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, s, s);
    this.layer = designLayer(this.design, s, this.layer);
    ctx.save();
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(this.layer, 0, 0);
    ctx.restore();
    paintFilm(ctx, s / 2, s / 2, s / 2 - 1, 200, {
      drawn: true,
      light: !document.documentElement.classList.contains("dark"),
    });
  }

  /** One repaint per frame however many pointer events arrive. */
  private repaint() {
    if (this.queued) return;
    this.queued = requestAnimationFrame(() => {
      this.queued = 0;
      this.paint();
    });
  }

  private cell(e: PointerEvent) {
    const rect = this.canvas!.getBoundingClientRect();
    const at = (v: number, start: number, size: number) =>
      Math.min(GRID - 1, Math.max(0, Math.floor(((v - start) / size) * GRID)));
    return [at(e.clientX, rect.left, rect.width), at(e.clientY, rect.top, rect.height)];
  }

  private down = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (this.used + 5 > MAX_CHARS) {
      this.status = "Out of ink: this bubble is full. Save it, or undo a stroke.";
      return;
    }
    this.canvas!.setPointerCapture(e.pointerId);
    this.stroke = {
      ink: this.erasing ? ERASER : this.ink,
      width: this.width,
      mirror: this.mirror,
      points: this.cell(e),
    };
    this.design.strokes.push(this.stroke);
    this.used += 5;
    this.status = "";
    this.repaint();
  };

  private move = (e: PointerEvent) => {
    const s = this.stroke;
    if (!s) return;
    for (const ev of e.getCoalescedEvents?.() ?? [e]) {
      const [x, y] = this.cell(ev);
      const n = s.points.length;
      if (x === s.points[n - 2] && y === s.points[n - 1]) continue;
      if (this.used + 2 > MAX_CHARS) {
        this.status = "Out of ink: this bubble is full. Save it, or undo a stroke.";
        this.up();
        return;
      }
      s.points.push(x, y);
      this.used += 2;
    }
    this.repaint();
  };

  private up = () => {
    if (!this.stroke) return;
    this.stroke.points = simplify(this.stroke.points);
    this.stroke = null;
    this.changed();
  };

  /** After any edit: re-measure the ink and redraw. */
  private changed() {
    this.design = { ...this.design, strokes: [...this.design.strokes] };
    this.used = encodeDesign(this.design).length;
  }

  private undo() {
    this.design.strokes.pop();
    this.changed();
  }

  private clear() {
    this.design = { ...emptyDesign(), tint: this.design.tint };
    this.used = encodeDesign(this.design).length;
    this.status = "";
  }

  private startNew() {
    this.design = emptyDesign();
    this.editSlot = null;
    this.used = encodeDesign(this.design).length;
    this.status = "A fresh bubble.";
    history.replaceState(history.state, "", "/studio");
  }

  // ---------------------------------------------------------------------
  // Saving
  // ---------------------------------------------------------------------

  private save() {
    if (!this.design.strokes.length) return;
    const value = encodeDesign(this.design);
    const saved = designsFromCookies(document.cookie, this.maxDesigns);
    const taken = new Set(saved.map((d) => d.slot));
    let slot = this.editSlot;
    if (slot === null) {
      slot = [...Array(this.maxDesigns).keys()].find((i) => !taken.has(i)) ?? null;
    }
    if (slot === null) {
      this.status = "Your shelf is full. Pop a saved bubble below to make room.";
      return;
    }

    const secure = location.protocol === "https:" ? "; secure" : "";
    document.cookie = `${cookieName(slot)}=${value}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax${secure}`;
    const kept = designsFromCookies(document.cookie, this.maxDesigns).some(
      (d) => d.slot === slot && d.value === value,
    );
    if (!kept) {
      this.status = "Your browser did not keep it. Cookies may be blocked for this site.";
      return;
    }

    // Off it floats, from where it was drawn.
    const rect = this.canvas!.getBoundingClientRect();
    window.dispatchEvent(new CustomEvent("bubbles:designs"));
    window.dispatchEvent(
      new CustomEvent("bubbles:release", {
        detail: {
          value,
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          r: rect.width / 2,
        },
      }),
    );
    htmx.ajax("get", "/studio/gallery", { target: "#bubble-gallery", swap: "outerHTML" });

    const updated = this.editSlot !== null;
    this.design = emptyDesign();
    this.editSlot = null;
    this.used = encodeDesign(this.design).length;
    this.status = updated
      ? "Saved. The new version is floating with the others."
      : "Released! It is floating with the others now. Draw another?";
    history.replaceState(history.state, "", "/studio");
  }

  /** Edit buttons on the server-rendered shelf. */
  private onShelfClick = (e: Event) => {
    const button = (e.target as Element)?.closest?.<HTMLElement>("[data-edit-slot]");
    if (!button) return;
    const design = decodeDesign(button.dataset.design);
    if (!design) return;
    this.design = design;
    this.editSlot = Number(button.dataset.editSlot);
    this.used = encodeDesign(design).length;
    this.status = "Editing a saved bubble. Save to update it.";
    this.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      block: "start",
    });
  };

  // ---------------------------------------------------------------------
  // UI
  // ---------------------------------------------------------------------

  private swatch(label: string, background: string, pressed: boolean, pick: () => void) {
    return html`<button
      type="button"
      class=${swatchButton}
      style=${`background: ${background}`}
      aria-label=${label}
      aria-pressed=${String(pressed)}
      @click=${pick}
    ></button>`;
  }

  render() {
    const pct = Math.min(100, Math.round((this.used / MAX_CHARS) * 100));
    const empty = !this.design.strokes.length;
    const editing = this.editSlot !== null;

    return html`
      <div class="grid items-start gap-8 lg:grid-cols-[minmax(0,26rem)_1fr] lg:gap-12">
        <div class="mx-auto w-full max-w-[26rem]">
          <div class="relative aspect-square rounded-full bg-base-100 shadow-xl">
            <canvas
              data-no-pop
              class="size-full cursor-crosshair touch-none rounded-full"
              aria-label="Drawing area: draw your bubble here with a mouse, pen or finger"
              role="img"
              @pointerdown=${this.down}
              @pointermove=${this.move}
              @pointerup=${this.up}
              @pointercancel=${this.up}
              @lostpointercapture=${this.up}
            ></canvas>
            ${
              empty
                ? html`<p
                    class="pointer-events-none absolute inset-0 grid place-items-center font-display text-xl text-base-content/50"
                  >
                    Draw here
                  </p>`
                : nothing
            }
          </div>
          <div class="mt-5">
            <div class="flex justify-between text-sm">
              <span id="ink-label" class="font-medium">Ink used</span>
              <span class="tabular-nums text-base-content/70">${pct}%</span>
            </div>
            <div
              class="mt-1.5 h-3 overflow-hidden rounded-full bg-base-300"
              role="meter"
              aria-labelledby="ink-label"
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow=${pct}
            >
              <div
                class="h-full rounded-full ${
                  pct > 90 ? "bg-warning" : "bg-primary"
                } transition-[width] duration-200"
                style=${`width: ${pct}%`}
              ></div>
            </div>
          </div>
        </div>

        <div class="space-y-6 rounded-box bg-base-100 p-5 shadow-sm sm:p-6">
          <div role="group" aria-labelledby="ink-heading">
            <h3 id="ink-heading" class=${heading}>Ink</h3>
            <div class="flex flex-wrap gap-2.5">
              ${INKS.map((colour, i) =>
                this.swatch(INK_NAMES[i], colour, !this.erasing && this.ink === i, () => {
                  this.ink = i;
                  this.erasing = false;
                }),
              )}
              ${this.swatch(
                "Rainbow",
                RAINBOW_SWATCH,
                !this.erasing && this.ink === RAINBOW,
                () => {
                  this.ink = RAINBOW;
                  this.erasing = false;
                },
              )}
            </div>
          </div>

          <div role="group" aria-labelledby="brush-heading">
            <h3 id="brush-heading" class=${heading}>Brush</h3>
            <div class="flex flex-wrap gap-2">
              ${WIDTHS.map(
                (w, i) =>
                  html`<button
                    type="button"
                    class="${toolButton} w-14 px-0"
                    aria-label=${WIDTH_NAMES[i]}
                    aria-pressed=${String(this.width === i)}
                    @click=${() => (this.width = i)}
                  >
                    <span
                      class="rounded-full bg-current"
                      style=${`width: ${4 + w * 3}px; height: ${4 + w * 3}px`}
                    ></span>
                  </button>`,
              )}
              <button
                type="button"
                class=${toolButton}
                aria-pressed=${String(this.erasing)}
                @click=${() => (this.erasing = !this.erasing)}
              >
                Eraser
              </button>
              <button
                type="button"
                class=${toolButton}
                aria-pressed=${String(this.mirror)}
                @click=${() => (this.mirror = !this.mirror)}
              >
                Mirror
              </button>
            </div>
          </div>

          <div role="group" aria-labelledby="tint-heading">
            <h3 id="tint-heading" class=${heading}>Bubble tint</h3>
            <div class="flex flex-wrap gap-2.5">
              ${TINTS.map((tint, i) =>
                this.swatch(
                  TINT_NAMES[i],
                  tint ??
                    "repeating-conic-gradient(var(--color-base-300) 0 25%, var(--color-base-100) 0 50%) 50% / 12px 12px",
                  this.design.tint === i,
                  () => {
                    this.design = { ...this.design, tint: i };
                  },
                ),
              )}
            </div>
          </div>

          <div class="flex flex-wrap gap-2 border-t pt-5">
            <button type="button" class=${toolButton} ?disabled=${empty} @click=${this.undo}>
              Undo
            </button>
            <button type="button" class=${toolButton} ?disabled=${empty} @click=${this.clear}>
              Clear
            </button>
            ${
              editing
                ? html`<button type="button" class=${toolButton} @click=${this.startNew}>
                    New bubble
                  </button>`
                : nothing
            }
          </div>

          <div class="flex flex-wrap items-center gap-4">
            <button
              type="button"
              class="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-primary px-7 font-display text-lg font-semibold text-primary-content shadow-md transition-[background-color,translate] hover:bg-primary/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-base-100 disabled:cursor-not-allowed disabled:opacity-50 motion-safe:active:translate-y-px"
              ?disabled=${empty}
              @click=${this.save}
            >
              ${editing ? "Save changes" : "Save & release"}
            </button>
            <p class="text-sm text-pretty text-base-content/70" aria-live="polite">
              ${this.status}
            </p>
          </div>
        </div>
      </div>
    `;
  }
}
