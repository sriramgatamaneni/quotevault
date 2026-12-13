import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DB_PATH, initDatabase } from './db.js';
import { handleMcpMethodNotAllowed, handleMcpPost } from './mcp.js';
import { apiRouter } from './routes/api.js';

initDatabase();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(
  cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Mcp-Session-Id'],
    exposedHeaders: ['Mcp-Session-Id'],
  })
);

app.use(express.json({ limit: '2mb' }));

// Remote stateless Streamable HTTP MCP endpoint
app.post('/mcp', handleMcpPost);
app.get('/mcp', handleMcpMethodNotAllowed);
app.delete('/mcp', handleMcpMethodNotAllowed);

// REST API routes
app.use('/api', apiRouter);

// Serve compiled React frontend in production
if (process.env.NODE_ENV === 'production') {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);
  const clientDistDir = path.resolve(__dirname, '../../client/dist');

  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));

    app.use((req, res, next) => {
      if (req.method !== 'GET') {
        next();
        return;
      }
      if (req.path.startsWith('/api') || req.path === '/mcp' || req.path.startsWith('/mcp/')) {
        next();
        return;
      }
      res.sendFile('index.html', { root: clientDistDir, dotfiles: 'allow' });
    });
  }
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (
    typeof err === 'object' &&
    err !== null &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.parse.failed'
  ) {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  console.error('Unhandled server error:', err);
  if (!res.headersSent) {
    res.status(500).json({ error: 'Internal server error.' });
  }
});

app.listen(PORT, () => {
  console.log(`QuoteVault server listening on http://localhost:${PORT}`);
  console.log(`MCP endpoint ready at http://localhost:${PORT}/mcp`);
  console.log(`SQLite database initialized at ${DB_PATH}`);
});
