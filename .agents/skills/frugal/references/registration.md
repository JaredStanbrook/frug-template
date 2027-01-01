# Registration checklist

Keep site code in worker/features/<name>/. Use the removable Notes feature
as a reference. Import shared code through @server, @views and @components.
Only worker/site/ connects features to the template. Never import another
feature's internals. Put registrations outside example markers.

| Feature file | Register under worker/site/ |
| --- | --- |
| schema.ts | Re-export from schema.ts for Drizzle. Add inspector tables to tables.ts only when safe for admins. |
| routes.tsx | Mount on siteRoutes or adminRoutes in routes.ts. Reserve the first URL segment in prefixes.ts. |
| service.ts | Share owner-scoped queries across routes and tools. Follow backend.md. |
| tools.ts | Follow mcp.md. |
| views/ | Add links to navigation.ts, screenshot cases and public sitemap entries to pages.ts. Follow seo.md for public changes. |
| client/ | Register browser imports in client.ts. Follow frontend.md. |
| tests/ | Vitest discovers *.test.ts. Cover guards, ownership and rendering. |

Declare available permissions and role grants in permissions.ts. Guard routes
even when links are hidden. Add profile loaders to profile.ts in display
order. Return null when inapplicable. Keep security controls in core.
Use vars.ts for site environment types. Follow root migration rules.
