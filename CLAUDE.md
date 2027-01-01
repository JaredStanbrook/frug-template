# CLAUDE.md

Claude Code adapter. The project's instructions live in `AGENTS.md`, shared
by every coding agent; this file imports it and adds only what is specific to
Claude Code. Do not add project rules here: put them in `AGENTS.md`.

@AGENTS.md

## Claude Code specifics

- **Skills** are in `.agents/skills/`. Claude Code reads only
  `.claude/skills/`, so each skill there is a symlink to its `.agents/`
  folder. A new skill needs both: the folder in `.agents/skills/` and a
  symlink `ln -s ../../.agents/skills/<name> .claude/skills/<name>`.
- `/design <page>` runs the `design` skill. Its Stage 1, `design-sandbox`,
  runs in a forked subagent (`context: fork` in its frontmatter).
- The `design-reviewer` agent (`.claude/agents/`) runs the `design-review`
  skill as a read-only subagent.
- `.claude/settings.json` runs `scripts/agent-setup.sh` at session start in
  cloud (web) sessions, so `npm install` and `wrangler types` have already
  run there.
- `.mcp.json` connects the HyperUI MCP server.
- Nested `AGENTS.md` files (`worker/`, `worker/core/views/`, `worker/core/components/`)
  load when Claude Code reads a file in that folder, as long as the folder has
  no `CLAUDE.md` of its own. Do not add one there.
