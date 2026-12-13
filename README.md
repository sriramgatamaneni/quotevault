# QuoteVault — B2B Vendor Quote & Deal Comparison SaaS

**Zero AI inside the app.** QuoteVault exposes a stateless Streamable HTTP MCP server at `/mcp` so customers connect their own Claude subscription to extract, normalize, and push vendor quotes directly into persistent comparison boards—while managers and CFOs review, edit, and sign off in a crisp light-mode web workspace.

## Architecture

- **Single Server Architecture**: One Express server (`PORT` / default `3000`) serves:
  - `POST /mcp` (stateless Streamable HTTP MCP server via `@modelcontextprotocol/sdk`)
  - `/api/*` (REST API backed by SQLite via `better-sqlite3`)
  - `client/dist` (compiled React + Vite + Tailwind CSS frontend in production)
- **Shared Database**: Both REST endpoints and MCP tools share the exact same SQLite database instance (`deals`, `quotes`, and `deal_approvals`).
- **Zero AI SDKs**: No `openai`, `@anthropic-ai/sdk`, `@google/genai`, `langchain`, `ollama`, or AI API keys anywhere in the codebase.

## Local Development

```bash
npm install
npm run build
npm start
```

Or run backend + Vite dev server concurrently:

```bash
npm run dev
```

Demo login credentials:
- **Email**: `demo@quotevault.io`
- **Password**: `Demo1234!`

## Connecting Claude via Remote MCP

1. Open Claude → **Settings → Connectors** (Custom Connectors) → **Add custom connector**.
2. Set URL to `https://<your-domain>/mcp` (or `http://localhost:3000/mcp` via tunnel for local testing).
3. Ask Claude to list deals (`list_deals`), extract and push a vendor quote (`add_vendor_quote`), inspect quotes (`list_vendor_quotes`), or update pricing/risks/status (`update_vendor_quote`).

## Persistent SQLite Storage for Cloud Deployment

QuoteVault stores deals, vendor quotes, and CFO stakeholder approvals in SQLite at `process.env.DB_PATH || './data/quotevault.db'` (parent directories are created automatically on startup).

To prevent data loss across container restarts or redeploys, attach a **persistent volume/disk** and point `DB_PATH` inside that mount:

### Render (see `render.yaml`)
- **Disk Mount Path**: `/var/data` (1 GB minimum)
- **Environment Variable**: `DB_PATH=/var/data/quotevault.db`
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`

### Railway
1. Add a **Volume** to your service with Mount Path `/data`.
2. Set environment variable `DB_PATH=/data/quotevault.db`.
3. Build Command: `npm install && npm run build`
4. Start Command: `npm start`
