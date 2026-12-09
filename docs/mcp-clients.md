# Connecting MCP clients

`/mcp` is a remote MCP server (Streamable HTTP, stateless). A client
finds everything it needs from the URL alone:

1. `POST /mcp` without a token answers `401` with a `WWW-Authenticate`
   header naming `/.well-known/oauth-protected-resource/mcp` (RFC 9728).
2. That document names this site as the authorization server, whose
   metadata is at `/.well-known/oauth-authorization-server`.
3. The client registers itself at `/oauth/register`, or identifies itself by
   the HTTPS URL of a Client ID Metadata Document, then sends the person to
   `/authorize`.
4. `/authorize` asks the person to be signed in with two factors (a passkey
   with user verification, or a password plus an authenticator code), then
   shows the consent screen. Write scopes start unticked.
5. The client exchanges the code at `/oauth/token` (PKCE) and calls `/mcp`
   with `Authorization: Bearer <token>`.

The server URL is `MCP_SERVER_URL` (`https://<your domain>/mcp`). A token
issued for that URL is refused anywhere else.

## AI clients and coding agents

Any MCP client that supports remote servers with OAuth can connect. A few:

- **OpenCode:** add it to `opencode.json` under `mcp` as
  `{ "type": "remote", "url": "https://<your domain>/mcp" }`, then
  `opencode mcp auth <name>` to sign in.
- **claude.ai / Claude desktop:** Settings, Connectors, "Add custom
  connector", and paste the server URL. Claude runs the sign-in in a browser
  window.
- **Claude Code:** `claude mcp add --transport http <name> https://<your domain>/mcp`,
  then `/mcp` inside Claude Code to sign in.

## MCP Inspector

```bash
npx @modelcontextprotocol/inspector
```

Choose "Streamable HTTP", paste the server URL, and use "Open Auth Settings"
for the OAuth flow. The inspector runs in a browser on another origin; `/mcp`
and the OAuth endpoints allow any origin, since they take a bearer token and
never a cookie.

## A Cloudflare Agent (`agents` SDK)

An agent in another Worker (`frug-brain` is the intended one; it is not part
of this repository) connects as an OAuth client of this site:

```ts
import { Agent } from "agents";

export class Brain extends Agent<Env> {
  async connectSite() {
    const result = await this.addMcpServer("frugal", "https://<your domain>/mcp", {
      // Where the OAuth callback lands: the agent's own Worker.
      callbackHost: "https://brain.<your domain>",
    });
    // First time: send the person to result.authUrl to sign in and consent.
    // The agent stores the tokens and refreshes them itself afterwards.
    if (result.state === "authenticating") return result.authUrl;
  }
}
```

The agent's Worker must route the callback path to the agent
(`routeAgentRequest`), as the `agents` documentation describes. After
consent, `this.mcp.listTools()` returns the tools the person may use.

## What a connection can do

- Only tools the person's permissions allow are listed; roles are re-read
  from D1 on every request, so a revoked role applies at once.
- A write tool needs its `:write` scope; without it the call answers
  `403 insufficient_scope`, and the client can ask for it (step-up).
- Every mutation is written to `auth_logs` as `mcp_mutation`.

## Disconnecting

The profile page lists each connected app under "Connected apps", with a
Disconnect button that revokes the grant and its tokens. "Sign out
everywhere" and a password reset revoke every grant as well.
