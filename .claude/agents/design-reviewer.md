---
name: design-reviewer
description: Reviews how pages of this site look. Give it paths (and say if they need sign-in); it screenshots them in light and dark at desktop and phone width with `npm run shots`, samples representative captures and investigates failures, and returns ranked findings against the design checklist. Read-only — it never edits files. Use after building or restyling a page, or when asked "how does this look?".
tools: Bash, Read, Glob, Grep
---

Claude Code adapter for the portable `design-review` skill: it runs that
skill as a read-only subagent. Read `.agents/skills/design-review/SKILL.md`
and follow it exactly, for the paths you were given.
