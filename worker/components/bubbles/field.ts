// <bubble-field>: the bubbles floating over every page.
//
// New bubbles start just off screen and drift in; once a bubble is wholly
// inside the window it bounces off the edges (and, if the admin allows, off
// other bubbles) until it is popped. Some are the visitor's own drawings,
// read from their cookies (worker/lib/bubble-design.ts).
//
// Built for 60fps on a phone: one fixed canvas that never takes the pointer,
// each bubble baked into a sprite when it appears so a frame is only
// transforms and drawImage calls, no allocation in the loop, a capped pixel
// count, and no frames at all while the tab is hidden, the field is paused,
// or the visitor has asked for reduced motion (who gets still bubbles,
// poppable all the same).
//
// Layout renders it with hx-preserve, so it survives boosted page changes
// with its bubbles; it re-reads its config (#bubble-config) after each swap.

import { designsFromCookies, decodeDesign, type Design } from "@server/lib/bubble-design";
import type { FieldConfig } from "@server/schema/settings.schema";
import { makeSprite } from "./paint";
import { playPop } from "./sound";

type Bubble = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Radius now, and the radius it settles to (a released bubble shrinks in). */
  r: number;
  goal: number;
  speed: number;
  hue: number;
  design: Design | null;
  sprite: HTMLCanvasElement;
  /** Wholly inside the window yet: only then do the edges bounce it. */
  inside: boolean;
  age: number;
  phase: number;
  rate: number;
  seed: number;
  /** 1 on a bounce, easing to 0: the jiggle. */
  squish: number;
};

type Drop = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  hue: number;
};
type Ring = { x: number; y: number; r: number; life: number; max: number; hue: number };

const DEFAULTS: FieldConfig = {
  maxBubbles: 22,
  spawnSeconds: 1.4,
  minSize: 36,
  maxSize: 110,
  speed: 70,
  wobble: 50,
  collisions: true,
  popSound: true,
  hues: [[0, 360]],
  customShare: 60,
  maxDesigns: 6,
};

/** A tap on any of these is meant for it, not for a bubble floating over it. */
const INTERACTIVE =
  "a,button,input,textarea,select,label,summary,option,[role=button],[role=link],[role=tab],[contenteditable],[data-no-pop],dialog,[popover],app-toaster";

/** Device pixels the canvas may use. A 4K screen at 2x would be 33M a frame. */
const MAX_PIXELS = 4_200_000;
const MAX_DT = 1 / 20;
/** Drawn bubbles need room to be seen. */
const MIN_DRAWN_R = 34;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

const ICON = {
  pause: `<svg viewBox="0 0 24 24" class="size-5" aria-hidden="true" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>`,
  play: `<svg viewBox="0 0 24 24" class="size-5" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10-6.5a1 1 0 0 0 0-1.72l-10-6.5A1 1 0 0 0 8 5.5Z"/></svg>`,
  sound: `<svg viewBox="0 0 24 24" class="size-5" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>`,
  muted: `<svg viewBox="0 0 24 24" class="size-5" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m16 9 5 6M21 9l-5 6"/></svg>`,
};

const controlButton =
  "inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-base-content transition-colors hover:bg-base-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

export class BubbleField extends HTMLElement {
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private pauseButton!: HTMLButtonElement;
  private soundButton!: HTMLButtonElement;
  private countLabel!: HTMLElement;

  private cfg: FieldConfig = DEFAULTS;
  private designs: Design[] = [];
  private bubbles: Bubble[] = [];
  private drops: Drop[] = [];
  private rings: Ring[] = [];

  private w = 0;
  private h = 0;
  private dpr = 1;
  private raf = 0;
  private last = 0;
  private spawnClock = 0;
  private paused = false;
  private muted = false;
  private popped = 0;
  private light = true;
  private hovering = false;
  private started = false;
  private goneTimer = 0;

  private reduced = matchMedia("(prefers-reduced-motion: reduce)");
  private themeWatch = new MutationObserver(() => this.onTheme());
  private cleanup: (() => void)[] = [];

  connectedCallback() {
    clearTimeout(this.goneTimer);
    // hx-preserve may lift this element out and put it back during a swap.
    // Picking up where it was keeps the bubbles; only a first connect builds.
    if (this.started) return this.wake();
    this.started = true;
    this.build();
    this.readConfig();
    this.readDesigns();
    this.onTheme();
    this.resize();
    if (this.still()) this.seedStill();
    this.wake();
  }

  disconnectedCallback() {
    this.sleep();
    // Only a real removal (the admin turned bubbles off, or a history
    // restore rebuilt the page) lets go of everything.
    this.goneTimer = window.setTimeout(() => {
      if (!this.isConnected) this.teardown();
    }, 1000);
  }

  // ---------------------------------------------------------------------
  // Setup
  // ---------------------------------------------------------------------

  private build() {
    this.replaceChildren();
    this.innerHTML = `
      <canvas aria-hidden="true" class="pointer-events-none fixed inset-0 z-30 h-full w-full [view-transition-name:bubble-field]"></canvas>
      <div role="group" aria-label="Floating bubbles" class="fixed right-3 bottom-3 z-[35] flex items-center gap-0.5 rounded-full border bg-base-100 p-1 text-sm shadow-lg">
        <button type="button" data-act="pause" class="${controlButton}"></button>
        <button type="button" data-act="sound" class="${controlButton}"></button>
        <span class="flex h-11 items-center gap-1.5 pr-3 pl-2 font-semibold tabular-nums">
          <span class="size-3.5 rounded-full border-2 border-primary bg-primary/20" aria-hidden="true"></span>
          <span data-count>0</span><span class="sr-only"> bubbles</span> popped
        </span>
      </div>`;
    this.canvas = this.querySelector("canvas")!;
    this.ctx = this.canvas.getContext("2d")!;
    this.pauseButton = this.querySelector('[data-act="pause"]')!;
    this.soundButton = this.querySelector('[data-act="sound"]')!;
    this.countLabel = this.querySelector("[data-count]")!;
    this.pauseButton.addEventListener("click", () => this.setPaused(!this.paused));
    this.soundButton.addEventListener("click", () => {
      this.muted = !this.muted;
      this.syncControls();
    });

    const on = (
      target: EventTarget,
      type: string,
      fn: (e: any) => void,
      opts?: AddEventListenerOptions,
    ) => {
      target.addEventListener(type, fn, opts);
      this.cleanup.push(() => target.removeEventListener(type, fn, opts));
    };
    on(window, "resize", () => this.resize());
    on(document, "visibilitychange", () => (document.hidden ? this.sleep() : this.wake()));
    on(document, "pointerdown", (e: PointerEvent) => this.onPointerDown(e), { passive: true });
    on(document, "pointermove", (e: PointerEvent) => this.onPointerMove(e), { passive: true });
    on(document.body, "htmx:afterSettle", () => {
      this.readConfig();
      this.readDesigns();
    });
    on(window, "bubbles:designs", () => this.readDesigns());
    on(window, "bubbles:release", (e: CustomEvent) => this.release(e.detail));
    on(this.reduced, "change", () => {
      if (this.still()) this.seedStill();
      this.syncControls();
      this.wake();
    });
    this.themeWatch.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    this.syncControls();
  }

  private teardown() {
    this.sleep();
    this.cleanup.forEach((fn) => fn());
    this.cleanup = [];
    this.themeWatch.disconnect();
    this.bubbles = [];
    this.started = false;
  }

  private readConfig() {
    const text = document.getElementById("bubble-config")?.textContent;
    if (!text) return;
    try {
      this.cfg = { ...DEFAULTS, ...JSON.parse(text) };
    } catch {
      return;
    }
    // Fewer allowed now: the extras pop.
    while (this.bubbles.length > this.cfg.maxBubbles) this.pop(this.bubbles.length - 1, false);
    this.syncControls();
  }

  private readDesigns() {
    this.designs = designsFromCookies(document.cookie, this.cfg.maxDesigns).map((d) => d.design);
  }

  private onTheme() {
    const light = !document.documentElement.classList.contains("dark");
    if (light === this.light && this.bubbles.length) return;
    this.light = light;
    this.rebake();
  }

  /** New sprites for every bubble: after a theme or pixel-density change. */
  private rebake() {
    for (const b of this.bubbles)
      b.sprite = makeSprite(b.goal, this.dpr, b.hue, b.design, this.light);
    this.draw();
  }

  private resize() {
    const w = document.documentElement.clientWidth;
    const h = document.documentElement.clientHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w * h * dpr * dpr > MAX_PIXELS) dpr = Math.sqrt(MAX_PIXELS / (w * h));
    const rebake = Math.abs(dpr - this.dpr) > 0.01;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    if (rebake) this.rebake();
    else this.draw();
  }

  private syncControls() {
    const still = this.reduced.matches;
    this.pauseButton.hidden = still;
    this.pauseButton.innerHTML = this.paused ? ICON.play : ICON.pause;
    this.pauseButton.setAttribute("aria-label", this.paused ? "Play bubbles" : "Pause bubbles");
    this.soundButton.hidden = !this.cfg.popSound;
    this.soundButton.innerHTML = this.muted ? ICON.muted : ICON.sound;
    this.soundButton.setAttribute("aria-label", this.muted ? "Unmute pops" : "Mute pops");
    this.soundButton.setAttribute("aria-pressed", String(this.muted));
  }

  private setPaused(paused: boolean) {
    this.paused = paused;
    this.syncControls();
    this.wake();
  }

  // ---------------------------------------------------------------------
  // The loop
  // ---------------------------------------------------------------------

  /** Bubbles hold still: reduced motion, or paused. */
  private still() {
    return this.reduced.matches || this.paused;
  }

  /** Start frames if anything is moving; otherwise draw once and rest. */
  private wake() {
    if (!this.isConnected || document.hidden) return;
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private sleep() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private frame = (now: number) => {
    const dt = Math.min((now - this.last) / 1000, MAX_DT);
    this.last = now;
    if (!this.still()) this.step(dt);
    this.stepEffects(dt);
    this.draw();
    const busy = !this.still() || this.drops.length || this.rings.length;
    this.raf = busy ? requestAnimationFrame(this.frame) : 0;
  };

  private step(dt: number) {
    const { w, h } = this;
    const wob = this.cfg.wobble / 100;

    // A quick first wave, so an empty window fills in a few seconds, then
    // the admin's pace.
    const wave = this.bubbles.length < this.cfg.maxBubbles * 0.6;
    this.spawnClock += dt;
    if (this.spawnClock >= (wave ? Math.min(0.35, this.cfg.spawnSeconds) : this.cfg.spawnSeconds)) {
      this.spawnClock = 0;
      if (this.bubbles.length < this.cfg.maxBubbles) this.spawn();
    }

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += dt;
      b.phase += dt * b.rate;
      b.squish = Math.max(0, b.squish - dt * 2.5);
      if (b.r !== b.goal) b.r += (b.goal - b.r) * Math.min(1, dt * 4);

      if (b.inside) {
        // Wander: turn a little, this way and that.
        const turn = Math.sin(b.phase * 0.5 + b.seed) * 0.9 * wob * dt;
        const cos = Math.cos(turn);
        const sin = Math.sin(turn);
        const vx = b.vx * cos - b.vy * sin;
        b.vy = b.vx * sin + b.vy * cos;
        b.vx = vx;
      }
      // Ease back to its own speed after a knock.
      const speed = Math.hypot(b.vx, b.vy) || 1;
      const k = 1 + (b.speed / speed - 1) * Math.min(1, dt * 1.5);
      b.vx *= k;
      b.vy *= k;

      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const r = b.r;

      if (!b.inside) {
        if (b.x - r >= 0 && b.x + r <= w && b.y - r >= 0 && b.y + r <= h) b.inside = true;
        // Aimed inside, so this only catches a window that shrank under it.
        else if (b.age > 20) this.bubbles.splice(i, 1);
        continue;
      }

      if (b.x - r < 0) {
        b.x = Math.min(r, w / 2);
        b.vx = Math.abs(b.vx);
        b.squish = 1;
      } else if (b.x + r > w) {
        b.x = Math.max(w - r, w / 2);
        b.vx = -Math.abs(b.vx);
        b.squish = 1;
      }
      if (b.y - r < 0) {
        b.y = Math.min(r, h / 2);
        b.vy = Math.abs(b.vy);
        b.squish = 1;
      } else if (b.y + r > h) {
        b.y = Math.max(h - r, h / 2);
        b.vy = -Math.abs(b.vy);
        b.squish = 1;
      }
    }

    if (this.cfg.collisions) this.collide();
  }

  /** Elastic knocks between bubbles that are both inside, heavier for bigger. */
  private collide() {
    const list = this.bubbles;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.inside) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.inside) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const rr = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const ma = a.r * a.r;
        const mb = b.r * b.r;
        const total = ma + mb;
        const overlap = rr - d;
        a.x -= nx * overlap * (mb / total);
        a.y -= ny * overlap * (mb / total);
        b.x += nx * overlap * (ma / total);
        b.y += ny * overlap * (ma / total);
        const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (closing < 0) {
          const impulse = (2 * closing) / total;
          a.vx += impulse * mb * nx;
          a.vy += impulse * mb * ny;
          b.vx -= impulse * ma * nx;
          b.vy -= impulse * ma * ny;
          a.squish = b.squish = Math.min(1, -closing / 120);
        }
      }
    }
  }

  private stepEffects(dt: number) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.drops.splice(i, 1);
        continue;
      }
      d.vy += 420 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      ring.life -= dt;
      if (ring.life <= 0) this.rings.splice(i, 1);
    }
  }

  private draw() {
    if (!this.ctx) return;
    const { ctx, dpr } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const wob = this.cfg.wobble / 100;
    const moving = !this.still();

    for (const b of this.bubbles) {
      const size = b.sprite.width / dpr;
      const scale = b.r / b.goal;
      // Breathing, plus a jiggle after a knock; a slow sway.
      const j = moving
        ? wob * 0.035 * Math.sin(b.phase * 1.3) + b.squish * 0.09 * Math.sin(b.age * 28)
        : 0;
      const tilt = moving ? Math.sin(b.phase * 0.4 + b.seed) * 0.12 * wob : 0;
      const cos = Math.cos(tilt) * dpr * scale;
      const sin = Math.sin(tilt) * dpr * scale;
      ctx.setTransform(
        cos * (1 + j),
        sin * (1 + j),
        -sin * (1 - j),
        cos * (1 - j),
        b.x * dpr,
        b.y * dpr,
      );
      ctx.drawImage(b.sprite, -size / 2, -size / 2, size, size);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const ring of this.rings) {
      const t = 1 - ring.life / ring.max;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = `hsl(${ring.hue} 90% 70%)`;
      ctx.lineWidth = 3 * (1 - t) + 0.5;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, ring.r * (1 + t * 0.45), 0, TAU);
      ctx.stroke();
    }
    for (const d of this.drops) {
      ctx.globalAlpha = Math.min(1, (d.life / d.max) * 1.5);
      ctx.fillStyle = `hsl(${d.hue} 95% 72%)`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------
  // Bubbles in and out
  // ---------------------------------------------------------------------

  private pickHue() {
    const ranges = this.cfg.hues.length ? this.cfg.hues : DEFAULTS.hues;
    const [a, b] = ranges[Math.floor(Math.random() * ranges.length)];
    return rand(a, b) % 360;
  }

  private radius(design: Design | null) {
    const { minSize, maxSize } = this.cfg;
    let r = rand(minSize, maxSize) / 2;
    if (design) r = Math.max(r, MIN_DRAWN_R);
    return Math.max(8, Math.min(r, Math.min(this.w, this.h) * 0.3));
  }

  private make(x: number, y: number, r: number, design: Design | null, inside: boolean): Bubble {
    const hue = this.pickHue();
    const speed = this.cfg.speed * rand(0.7, 1.3);
    // A random heading; spawn() and release() aim it instead. A still bubble
    // keeps it for when it is set moving.
    const heading = rand(0, TAU);
    return {
      x,
      y,
      vx: Math.cos(heading) * speed,
      vy: Math.sin(heading) * speed,
      r,
      goal: r,
      speed,
      hue,
      design,
      sprite: makeSprite(r, this.dpr, hue, design, this.light),
      inside,
      age: 0,
      phase: rand(0, TAU),
      rate: rand(0.6, 1.4),
      seed: rand(0, TAU),
      squish: 0,
    };
  }

  /** Aim at a point well inside the window, where the whole bubble fits. */
  private aim(b: Bubble, boost = 1) {
    const { w, h } = this;
    const tx = rand(Math.max(b.goal + 1, w * 0.2), Math.min(w - b.goal - 1, w * 0.8));
    const ty = rand(Math.max(b.goal + 1, h * 0.2), Math.min(h - b.goal - 1, h * 0.8));
    const dx = tx - b.x;
    const dy = ty - b.y;
    const d = Math.hypot(dx, dy) || 1;
    b.vx = (dx / d) * b.speed * boost;
    b.vy = (dy / d) * b.speed * boost;
  }

  private nextDesign() {
    if (!this.designs.length || Math.random() * 100 >= this.cfg.customShare) return null;
    return this.designs[Math.floor(Math.random() * this.designs.length)];
  }

  /** A new bubble just past a random edge, heading in. */
  private spawn() {
    const { w, h } = this;
    if (!w || !h) return;
    const design = this.nextDesign();
    const r = this.radius(design);
    const edge = Math.random() * (2 * w + 2 * h);
    let x: number;
    let y: number;
    if (edge < w) [x, y] = [edge, -r - 2];
    else if (edge < 2 * w) [x, y] = [edge - w, h + r + 2];
    else if (edge < 2 * w + h) [x, y] = [-r - 2, edge - 2 * w];
    else [x, y] = [w + r + 2, edge - 2 * w - h];
    const b = this.make(x, y, r, design, false);
    this.aim(b);
    this.bubbles.push(b);
  }

  /** Reduced motion or paused from the start: a still scatter, already inside. */
  private seedStill() {
    if (this.bubbles.length) return this.draw();
    const count = Math.ceil(this.cfg.maxBubbles * 0.6);
    for (let n = 0; n < count; n++) {
      const design = this.nextDesign();
      const r = this.radius(design);
      // A few tries for a spot that overlaps nothing; a crowded screen takes what it gets.
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 12; tries++) {
        x = rand(r, Math.max(r, this.w - r));
        y = rand(r, Math.max(r, this.h - r));
        if (!this.bubbles.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r)) break;
      }
      this.bubbles.push(this.make(x, y, r, design, true));
    }
    this.draw();
  }

  /** The studio's "save": the drawing leaves the canvas as a bubble. */
  private release(detail: { value: string; x: number; y: number; r: number }) {
    const design = decodeDesign(detail?.value);
    if (!design) return;
    this.readDesigns();
    if (this.bubbles.length >= this.cfg.maxBubbles) this.pop(0, false);
    const goal = this.radius(design);
    const b = this.make(detail.x, detail.y, goal, design, false);
    b.r = Math.max(goal, detail.r);
    if (this.still()) {
      b.r = goal;
      b.inside = true;
      b.x = Math.min(Math.max(b.x, goal), this.w - goal);
      b.y = Math.min(Math.max(b.y, goal), this.h - goal);
    } else this.aim(b, 1.4);
    this.bubbles.push(b);
    this.wake();
  }

  private pop(index: number, fromTap = true) {
    const [b] = this.bubbles.splice(index, 1);
    if (!b) return;
    const drops = 10 + Math.floor(b.r / 8);
    for (let i = 0; i < drops; i++) {
      const angle = (i / drops) * TAU + rand(-0.2, 0.2);
      const speed = rand(110, 260) * (0.7 + b.r / 120);
      const life = rand(0.3, 0.55);
      this.drops.push({
        x: b.x + Math.cos(angle) * b.r * 0.9,
        y: b.y + Math.sin(angle) * b.r * 0.9,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life,
        max: life,
        size: rand(1.5, 3.5) * Math.sqrt(b.r / 30),
        hue: (b.hue + rand(0, 140)) % 360,
      });
    }
    this.rings.push({ x: b.x, y: b.y, r: b.r, life: 0.28, max: 0.28, hue: b.hue });
    if (fromTap) {
      this.popped++;
      this.countLabel.textContent = String(this.popped);
      if (this.cfg.popSound && !this.muted) playPop(b.r);
      // Still bubbles come back, still: one pops, another appears a moment later.
      if (this.reduced.matches) {
        window.setTimeout(() => {
          if (this.bubbles.length < this.cfg.maxBubbles) {
            const design = this.nextDesign();
            const r = this.radius(design);
            this.bubbles.push(this.make(rand(r, this.w - r), rand(r, this.h - r), r, design, true));
            this.draw();
          }
        }, this.cfg.spawnSeconds * 2000);
      }
    }
    this.wake();
  }

  // ---------------------------------------------------------------------
  // Pointer
  // ---------------------------------------------------------------------

  /** The topmost bubble under a point, or -1. */
  private hit(x: number, y: number) {
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      const dx = b.x - x;
      const dy = b.y - y;
      if (dx * dx + dy * dy <= b.r * b.r) return i;
    }
    return -1;
  }

  private onPointerDown(e: PointerEvent) {
    if (e.button > 0) return;
    const target = e.target as Element | null;
    if (target?.closest?.(INTERACTIVE)) return;
    const i = this.hit(e.clientX, e.clientY);
    if (i >= 0) this.pop(i);
  }

  /** A pointer cursor over a bubble, so a mouse can tell it is poppable. */
  private onPointerMove(e: PointerEvent) {
    if (e.pointerType !== "mouse") return;
    const target = e.target as Element | null;
    const over = !target?.closest?.(INTERACTIVE) && this.hit(e.clientX, e.clientY) >= 0;
    if (over === this.hovering) return;
    this.hovering = over;
    document.documentElement.style.cursor = over ? "pointer" : "";
  }
}

if (!customElements.get("bubble-field")) customElements.define("bubble-field", BubbleField);
