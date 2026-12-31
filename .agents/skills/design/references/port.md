# Site-wide port checklist

Start with the approved home and system sheet. Keep the running page list in
the handoff. Match every applicable inventory entry and installed kit page.
Replace the template's Layout, Home, navigation, tokens and shared component
styling. Never restyle the site through a wrapper class such as
`.coaching-home`. Change tokens and shared components directly.

- [ ] Map tokens, fonts and both themes. Verify first paint and reduced motion.
- [ ] Replace the default Layout presentation, navbar and footer. Preserve
      configured identity, role unions, mobile access, kit links, metadata,
      account home, logout, bare and standalone modes, bundle and kit hooks.
      Exercise boosted navigation, main and modal targets and the toaster.
- [ ] Build shared controls, forms, alerts, dialogs, feedback and empty states.
      Exercise keyboard focus, theme changes and consent withdrawal separately.
      The screenshot runner suppresses the banner.
- [ ] Use those components and shared layout variants for auth, recovery,
      profile, access, errors, cookies and admin pages. Preserve HTMX IDs,
      ordinary form posts, validation, security checks and conditional flows.
- [ ] Port home, features and kit surfaces. Verify navigation and permissions.
- [ ] Run the inventory gate. Reconcile every entry with the contact sheet.
      Compare home and representative system and feature captures with the
      approved designs across roles, themes and widths. Inspect failures and
      uncertain states. Retake affected captures after fixes.

Use one row per page. Link the current PNG, record actual visual review
separately from automated capture and explain any conditional omissions.
Include additional evidence for interactions that static captures miss.

| Page and state | Role, theme, width | Screenshot | Visual review | Behaviour checks and gaps |
| --- | --- | --- | --- | --- |
| … | … | … | Sampled or capture only | … |

Keep the report and local evidence available for owner review. Missing
captures, unexplained redirects, failed checks or unresolved visual drift
keep the port open. Report any inability to inspect images.
