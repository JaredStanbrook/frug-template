// The public side of the site: the home page and the bubble studio. A
// visitor's drawings live in their own cookies (worker/lib/bubble-design.ts),
// written by the studio island in the browser and read here to draw the
// gallery, so nothing about a visitor is stored on the server.

import { Hono } from "hono";
import type { Context } from "hono";
import { deleteCookie, getCookie } from "hono/cookie";

import type { AppEnv } from "@server/types";
import { cookieName, designsFromCookies } from "@server/lib/bubble-design";
import { websiteSchema } from "@server/lib/structured-data";
import { htmxToast } from "@server/lib/htmx-helpers";
import { defaultSettings } from "@server/schema/settings.schema";
import { BubbleGallery, BubbleHome, BubbleStudio } from "@views/bubbles/BubblePages";

export const bubblesRoute = new Hono<AppEnv>();

const maxDesigns = (c: Context<AppEnv>) => (c.var.settings ?? defaultSettings()).maxDesigns;
const saved = (c: Context<AppEnv>) => designsFromCookies(getCookie(c), maxDesigns(c));

bubblesRoute.get("/", (c) => {
  const { app } = c.var;
  return c.render(
    <BubbleHome name={app.name} tagline={app.tagline} bubbles={saved(c)} max={maxDesigns(c)} />,
    {
      // "{tagline} · {name}": the name alone tells a searcher nothing.
      title: app.tagline || undefined,
      description: app.tagline,
      type: "website",
      jsonLd: [websiteSchema(app)],
    },
  );
});

bubblesRoute.get("/studio", (c) => {
  const edit = Number(c.req.query("edit"));
  return c.render(
    <BubbleStudio
      bubbles={saved(c)}
      max={maxDesigns(c)}
      editSlot={Number.isInteger(edit) ? edit : undefined}
    />,
    {
      title: "Bubble studio",
      description: "Draw your own bubble and send it floating across the site.",
    },
  );
});

/** The shelf alone, for the studio to refresh after it saves a cookie. */
bubblesRoute.get("/studio/gallery", (c) =>
  c.html(<BubbleGallery bubbles={saved(c)} max={maxDesigns(c)} editable />),
);

bubblesRoute.post("/studio/:slot/delete", (c) => {
  const slot = Number(c.req.param("slot"));
  const bubbles = saved(c);
  if (!bubbles.some((b) => b.slot === slot)) {
    htmxToast(c, "That bubble has already popped", { type: "error" });
    return c.body(null, 404);
  }
  deleteCookie(c, cookieName(slot), { path: "/" });
  htmxToast(c, "Popped!");
  return c.html(
    <BubbleGallery bubbles={bubbles.filter((b) => b.slot !== slot)} max={maxDesigns(c)} editable />,
  );
});
