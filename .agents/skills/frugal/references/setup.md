# Checkout

Compare origin with frugal.json's template host and full path (HTTPS or SSH).

- `ask`: missing or ambiguous remote. Ask the owner before choosing a mode.
- `template`: apply template release rules. Stop and report unexpected template IDs.
- Other origins, including forks, are sites unless explicitly contributing
  upstream. For upstream work apply template rules and preserve placeholders.
- `site`: configured. `setup`: placeholders remain. Stop feature work and use
  frugal [new-site.md](new-site.md) from the top, including the starter shortcut.
  Never ship demo storage or sessions. Never auto-configure.
