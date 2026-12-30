# Setup

Check once per checkout before building, and again if config changes.

```bash
grep -in "change.me\|0000000\|frug-app\|frugal-template-db\|0d98fddd\|70192fe3\|frugal.stanbrook" wrangler.jsonc | grep -v ":\s*//"
```

Ignore comments. Matches (including demo IDs and domain) are placeholders.
In a new site copy, stop feature work and follow new-site.md from the top,
including the short path for as-is or starter kits. Never ship a site on demo
storage or sessions. In the template itself keep placeholders and work generically.
Read new-site.md only when setting up a site copy.
No matches means a configured site. For binding decisions or changes use bindings.md
for the relevant store and verification.
