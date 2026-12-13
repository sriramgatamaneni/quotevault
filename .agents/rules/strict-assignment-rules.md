# QuoteVault Strict Assignment Rules

1. **ZERO AI INSIDE THE APP**: Never install, import, or call `openai`, `@anthropic-ai/sdk`, `@google/genai`, `langchain`, `ollama`, or any LLM/AI SDK anywhere in the codebase. There must be zero AI API keys in `.env` or source code.
2. **ONLY MCP SDK ALLOWED**: The only MCP/Anthropic-related dependency permitted is `@modelcontextprotocol/sdk` (alongside `zod`) to expose an MCP server to external Claude clients.
3. **STATELESS STREAMABLE HTTP MCP**: Expose the MCP server at `/mcp` using `StreamableHTTPServerTransport` in stateless mode (`sessionIdGenerator: undefined`, `enableJsonResponse: true`) with DNS rebinding protection disabled so remote cloud hosts (Render/Railway) and Claude Custom Connectors connect reliably without session or Host-header errors.
4. **SINGLE SERVER ARCHITECTURE**: Serve both the API/MCP routes and the compiled React frontend from one Express server on `process.env.PORT || 3000`.
5. **CLEAN BRIGHT UI**: Use a crisp, bright, high-contrast light-mode B2B SaaS design (white cards, subtle slate borders, indigo primary accents, emerald/amber/rose status badges)—no dark themes.
