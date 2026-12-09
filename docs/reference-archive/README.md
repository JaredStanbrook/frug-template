# Reference archive

Old showcase UI, kept for reference and nothing else. It is not built, not
typechecked, not linted, not scanned by Tailwind and not served.

**Do not read this folder during design work.** It is the look the
template used to have, and reading it anchors a new design to it. The design
Stage 1 never opens it; Stage 2 ports from `_sandbox/`, not from here.

- `home/`: the template's 2.x landing page (`Home.tsx`) and the sections it
  was built from (`sections/`: walkthrough, code and file windows, copy
  command, parts list, FAQ). The motion utilities they used (`type-in`,
  `wipe-in`, `caret`, `settle`, `draw-icon`) are still in
  `worker/index.css`.

To revive a piece, copy it back under `worker/views/` and fix its imports.
