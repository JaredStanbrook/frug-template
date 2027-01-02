# Upgrade verification implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** Rehearse an exact tagged upgrade and prove behavior through the Worker.

**Architecture** Keep the source override transient and isolate rehearsal refs. Test the actual entry point with temporary Wrangler D1.

**Tech Stack** Git, TypeScript, Vitest, Hono, Wrangler.

**Spec** Approved improvements 2 and 3 from bill-tracker template lessons 1a, 1b, 2, 3 and 5.

## Global constraints

Separate feature branch. Local data only. No release publishing, routing changes or site core edits.

## Review focus

Check stale tags, local changes beyond the tag, customized core paths, failed writes and stale sessions.

## Steps

- [ ] Extend tests/template.test.ts with tagged local and remote fixtures. Run npm run test -- template.test before and after changing scripts/template.ts.
- [ ] Report the chosen commit, local divergence and merged core differences. Preserve the configured template URL.
- [ ] Test tests/utils/workerApp.ts through worker/index.ts with real login, session revocation and SQL failure injection. Verify on Notes and bill-tracker.
- [ ] Document usage and release notes, then run lint, format, build and test.
- [ ] Write a separate design for router ownership. No router implementation.
