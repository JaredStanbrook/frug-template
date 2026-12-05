# design/

What the agent designs with. The loop that uses it is in the frugal skill's
`references/design.md`; `/design <change>` runs it.

| Path                 | What it is                                                                                                                                 | Made by                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `brand.md`           | The brand. Voice, Rules, Density and Default theme are written by hand; the generated block lists the tokens, fonts and logo from the code | `npm run brand`, `npm run brand -- --from <your old site>` |
| `brand/`             | Screenshots of a site imported with `--from`                                                                                               | `npm run brand -- --from`                                  |
| `references/<name>/` | A site the owner likes: full page at desktop and phone width, one crop per section, and `notes.md` saying what to take and what to leave   | `npm run ref -- <url> --tags …`                            |
| `shots/`             | Screenshots of this site in light and dark, desktop and phone, with a contact sheet. Not committed                                         | `npm run shots`                                            |
| `brief.md`           | The brief, if it was written to a file (`docs/brief-template.md`)                                                                          | The owner                                                  |

A bundle exported from a design tool (tokens, components, boards) lives here
too, unchanged. See "Bringing in a design-tool export" in the skill's
`references/styling.md`.

Everything except `shots/` is committed, so the next session, on any
computer, starts from the same brand and references.
