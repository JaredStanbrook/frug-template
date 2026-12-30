# design/

What the agent designs with. A new page or look goes through the `design` skill
(two stages: a sandbox from `PRODUCT.md`, then a port); a small change to an
existing page goes through the loop in the frugal skill's
`references/design.md`.

The owner writes one document, the brief. The coding agent derives the rest:
`PRODUCT.md` (root) is the design side of the brief and joins the [behaviour contract](../.agents/skills/design/references/contract.md)
in Stage 1. Approve home and the system sheet for a site-wide look. `DESIGN.md` (root) is the look Stage 1 produced and the
owner approved; `brand.md` here is what the code looks like after the port,
for small changes.

| Path                 | What it is                                                                                                                                 | Made by                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `brand.md`           | The brand. Voice, Rules, Density and Default theme are written by hand; the generated block lists the tokens, fonts and logo from the code | `npm run brand`, `npm run brand -- --from <your old site>` |
| `brand/`             | Screenshots of a site imported with `--from`                                                                                               | `npm run brand -- --from`                                  |
| `references/<name>/` | A site the owner likes: full page at desktop and phone width, one crop per section, and `notes.md` saying what to take and what to leave   | `npm run ref -- <url> --tags …`                            |
| `sandbox/`           | Design Stage 1 screenshots of `_sandbox/`, 1440px and 390px, light and dark. Not committed; removed after Stage 2                          | `design-sandbox` skill                                     |
| `shots/`             | Screenshots of this site in light and dark, desktop and phone, with a contact sheet. Not committed                                         | `npm run shots`                                            |
| `brief.md`           | The brief (`docs/brief-template.md`): the source for `PRODUCT.md` and the schema                                                           | The owner; saved by the agent                              |

A bundle exported from a design tool (tokens, components, boards) lives here
too, unchanged. See "Bringing in a design-tool export" in the skill's
`references/styling.md`.

Everything except `shots/` and `sandbox/` is committed, so the next session, on any
computer, starts from the same brand and references.
