/** The template demo values replaced by configure. */
export const DEMO = {
  d1Name: "frugal-template-db",
  d1Id: "0d98fddd-9199-4c3f-81c1-d5180446c0b2",
  kvId: "70192fe342234452b5bf9e741f89d368",
  domain: "frugal.stanbrook.me",
};

function repository(remote: string) {
  const url = URL.parse(remote.trim().replace(/^git@([^:]+):/, "ssh://git@$1/"));
  if (!url || !["https:", "ssh:"].includes(url.protocol) || url.search || url.hash) return;
  const path = url.pathname.replace(/\/$/, "").replace(/\.git$/i, "");
  if (!/^\/[\w.-]+\/[\w.-]+$/.test(path)) return;
  return (url.host + path).toLowerCase();
}

export function checkout(origin: string, template: string, config: string) {
  const repo = repository(origin);
  const source = repository(template);
  if (!repo || !source) return "ask";

  // Keep quoted URLs intact while ignoring both kinds of JSONC comments.
  const active = config.replace(/"(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (part) =>
    part.startsWith("/") ? "" : part,
  );
  if (repo === source) {
    const ids = [...active.matchAll(/"(database_id|id)"\s*:\s*"([^"]*)"/g)];
    if (ids.some(([, key, id]) => id !== (key === "id" ? DEMO.kvId : DEMO.d1Id)))
      return "unexpected template IDs";
    return "template";
  }
  const placeholders = ["frug-app", "change-me", "0000000", ...Object.values(DEMO)];
  return placeholders.some((value) => active.toLowerCase().includes(value)) ? "setup" : "site";
}
