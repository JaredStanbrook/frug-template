# Working on this repo with an AI coding agent

The template does not depend on any one coding agent or model. The project's
knowledge lives in files every agent can read. Each harness gets, at most, a
thin adapter that points at those files.

| Layer                | Where                                                                                                   | Holds                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Project instructions | `AGENTS.md`, plus `worker/AGENTS.md`, `worker/core/views/AGENTS.md`, `worker/core/components/AGENTS.md` | Architecture, commands, conventions, security, design, releases   |
| Skills (workflows)   | `.agents/skills/<name>/SKILL.md` and its `references/`                                                  | `frugal`, `design`, `design-sandbox`, `design-review`             |
| Harness adapters     | `CLAUDE.md` and `.claude/` (Claude Code); `opencode.json` and `.opencode/` (OpenCode)                   | Discovery shims, a slash command, a subagent, a session hook, MCP |
| Model and provider   | Your harness's own configuration, outside the repo                                                      | Nothing in the repo                                               |

Skills follow the [Agent Skills](https://agentskills.io) format: a folder
with a `SKILL.md` (YAML frontmatter `name` and `description`, then
instructions) and supporting files it names by relative path. Put new project
rules in `AGENTS.md` or a skill, never in a harness adapter.

## Before the first build

A fresh checkout needs `node_modules` and the generated
`worker-configuration.d.ts`:

```bash
scripts/agent-setup.sh   # npm install, then wrangler types
```

Claude Code's cloud sessions run it automatically. Elsewhere, run it once, or
put it in your cloud environment's setup script.

## Local verification

On a fresh checkout run scripts/agent-setup.sh unless already done. Before
npm run dev (:3000), copy .dev.vars.example to a missing .dev.vars, supply
JWT_SECRET and run npm run migrate:local once. Passkeys need RP_ID=localhost
and ORIGIN=http://localhost:3000. Use npm run preview for Wrangler.

## Command help

For quiet logs set WRANGLER_LOG=warn and
WRANGLER_HIDE_BANNER=true for local checks and use `npm run --silent <script>`.

For UI verification see the root copy rules or frugal references/design.md The checklist. Read Commands for tool options.
Use npm run format:write for a full formatting pass and npm run typecheck
for TypeScript alone. For a focused test use npx vitest run tests/auth.test.ts with optional -t "name".
Run root checks once on the final tree. Format changed files selectively.

## Maintaining instructions

Keep rules shared across harnesses. Link required files and headings using
relative Markdown links with fragments. Keep illustrative paths in fenced
examples. The agent documentation test checks local links, concrete repository
paths, npm scripts, adapter targets and UTF-8 byte budgets. The copy budget
includes checkout guidance and fresh-checkout instructions.

## OpenCode (with OpenRouter or any provider)

- **Instructions:** OpenCode reads `AGENTS.md` from the directory it starts
  in and every directory above it. It reads a nested `AGENTS.md` when it
  reads a file in that folder.
- **Skills:** OpenCode discovers `.agents/skills/` (and `.claude/skills/`, the
  same folders through symlinks), and loads a skill when the task matches its
  description.
- **`opencode.json`** connects the HyperUI MCP server. **`.opencode/commands/design.md`**
  adds `/design <page>`, which loads the `design` skill and runs Stage 1 in
  the built-in `general` subagent.
- **Model and provider:** choose them in your own OpenCode configuration. For
  OpenRouter, run `opencode providers login` (alias `opencode auth login`),
  pick OpenRouter, then choose a model with `/models`, or set `model` to one
  of the ids `opencode models openrouter` lists, in
  `~/.config/opencode/opencode.json`. Never commit a key, model or
  provider to this repo's `opencode.json`.
- Check what OpenCode sees: `opencode debug skill` lists the skills;
  `opencode debug config` shows the MCP server and the command.

## Claude Code

- **Instructions:** Claude Code reads `CLAUDE.md`, which imports `AGENTS.md`
  (`@AGENTS.md`). It reads a nested `AGENTS.md` on demand when its folder has
  no `CLAUDE.md`. This needs a recent Claude Code; an older one ignores the
  nested files, which the root `AGENTS.md` tells it to read.
- **Skills:** Claude Code reads only `.claude/skills/`, so each skill there is
  a symlink to `.agents/skills/<name>`. `/design <page>` runs the `design`
  skill; `design-sandbox` runs in a forked subagent (`context: fork`).
- **`.claude/agents/design-reviewer.md`** runs the `design-review` skill as a
  read-only subagent. **`.claude/settings.json`** runs `scripts/agent-setup.sh`
  at session start in cloud sessions. **`.mcp.json`** connects HyperUI.
- On Windows, git needs `core.symlinks=true` (and Developer Mode) to check out
  the skill symlinks; otherwise they arrive as small text files and Claude
  Code finds no skills.

## OpenAI Codex

- **Instructions:** Codex reads `AGENTS.md` from the repository root down to
  the directory it starts in. It does not load nested files below that
  directory, so follow the root file's instruction to read `worker/AGENTS.md`
  and the others before editing there. Codex caps instructions at 32 KiB by
  default; the root file is well under it.
- **Skills:** Codex discovers `.agents/skills/` directly. Name the skill in
  your request, or let Codex pick it from its description.
- MCP servers live in Codex's own `config.toml`; add HyperUI there if you
  want it.

## GitHub Copilot

- **Instructions:** Copilot reads `AGENTS.md`. Whether it loads nested
  `AGENTS.md` files depends on the Copilot surface; the root file tells it to
  read them.
- **Skills:** Copilot discovers `.agents/skills/` (and `.claude/skills/`).
- MCP servers are configured per surface (VS Code's `.vscode/mcp.json`, the
  coding agent's repository settings); none is committed here.

## Gemini CLI

- **Instructions:** Gemini CLI reads `GEMINI.md` by default. Point it at
  `AGENTS.md` with `{"context": {"fileName": ["AGENTS.md", "GEMINI.md"]}}` in
  `.gemini/settings.json` or your user settings.
- **Skills:** Gemini CLI discovers `.agents/skills/`.
- Google has announced Antigravity CLI as Gemini CLI's successor; check its
  documentation for the current file names.

## Other agents

An agent that reads `AGENTS.md` gets the project instructions. One that does
not can be pointed at it in its own instruction file. Skills are plain
Markdown: if a harness cannot discover them, the agent can open
`.agents/skills/<name>/SKILL.md` when `AGENTS.md` tells it to.

## Capabilities that differ between harnesses

- **Subagents.** `design-sandbox` should run in a fresh context that has
  never read the starter UI, and `design-review` is read-only. Claude Code and
  OpenCode run these as subagents. Elsewhere, start a new session for Stage 1,
  and keep the review to reading and reporting.
- **Arguments.** `$ARGUMENTS` in a skill is substituted by Claude Code and by
  OpenCode commands. Other harnesses leave it as text; the skill then works
  from the request.
- **Images.** `design-review` and the design workflow read screenshots. A
  model without image input can run `npm run shots` but cannot judge the
  result, and says so.
- **Session hooks.** Only Claude Code runs `scripts/agent-setup.sh`
  automatically.
- **Optional third-party skills.** The design workflow uses `impeccable`,
  `make-interfaces-feel-better` and the official `gsap-*` skills where they
  are installed (in your user skills folder, for example `~/.agents/skills/`
  or `~/.claude/skills/`). They are not shipped with the template; without
  them, the agent applies the same standards from `AGENTS.md`.
