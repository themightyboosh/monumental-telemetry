# Monumental Telemetry - Quick Setup Guide

**Get up and running in 5 minutes.**

---

## Prerequisites

- **Node.js** 20+ ([download](https://nodejs.org/))
- **pnpm** 10+ (`npm install -g pnpm`)

---

## 1. Install Dependencies

```bash
pnpm install
```

---

## 2. Start Telemetry Service

```bash
# Development mode (auto-reload)
pnpm dev

# Or production mode
pnpm build
pnpm start:server
```

The service will start at `http://localhost:8093`

**Verify it's running:**
- API Docs: http://localhost:8093/docs
- Health: http://localhost:8093/health
- Stats: http://localhost:8093/stats

---

## 3. Configure Claude Code (MCP)

**The MCP automatically detects which telemetry service to use based on your project's `.env` file!**

Add to your global Claude Code config (`~/.claude/.mcp.json`):

```json
{
  "mcpServers": {
    "monumental-telemetry": {
      "type": "stdio",
      "command": "/Users/danielcrowder/Desktop/Projects/monumental-telemetry/packages/mcp/start-mcp.sh",
      "args": []
    }
  }
}
```

**How it works:**
1. The wrapper script looks for `.env` file in your current project directory
2. It reads `TELEMETRY_URL` and `MCP_SECRET` from the `.env`
3. MCP connects to your project-specific telemetry service

**For detailed MCP setup:** See [`MCP_INSTALLATION.md`](./MCP_INSTALLATION.md)

### Test MCP Integration

In Claude Code, try:
- "Show me telemetry://services/health"
- "Run investigate_error_spike"
- "Check for errors using monumental-telemetry"

---

## 4. Integrate Into Your Apps

### React/Next.js App

```bash
# In your app directory
pnpm add @monumental-telemetry/react
```

```tsx
import { useTelemetry } from '@monumental-telemetry/react';

function App() {
  useTelemetry('my-app', {
    telemetryUrl: 'http://localhost:8093',
  });

  return <YourApp />;
}
```

### Express API

Use Winston transport or direct HTTP:

```typescript
// See examples/express/README.md for full example
fetch('http://localhost:8093/logs/ingest', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    logs: [{ level: 'info', message: 'Hello', timestamp: new Date().toISOString() }],
    service: 'my-api',
  }),
});
```

---

## 5. View Logs

### Via API
- **All logs**: `GET http://localhost:8093/stats`
- **Query logs**: `GET http://localhost:8093/logs/query?level=error` (requires MCP_SECRET header)
- **API docs**: http://localhost:8093/docs

### Via Claude Code
- **Resources**: "Show me telemetry://errors/today"
- **Prompts**: "Run service_health_report"
- **Tools**: "Analyze errors using monumental-telemetry"

---

## Configuration

All configuration is in `.env` file (already included with working defaults).

**Key settings:**
- `PORT` - Server port (default: 8093)
- `MCP_SECRET` - Authentication secret (change in production!)
- `MAX_BUFFER_SIZE` - In-memory log capacity (default: 10,000)
- `LOG_LEVEL` - Winston log level (default: info)

See `.env.example` for all available options.

---

## Docker (Alternative)

If you prefer Docker:

```bash
# Start with Docker Compose
docker-compose up -d

# View logs
docker-compose logs -f

# Stop
docker-compose down
```

---

## Troubleshooting

### Service won't start
- Check port 8093 is available: `lsof -ti:8093`
- Kill existing process: `lsof -ti:8093 | xargs kill -9`

### MCP not working in Claude Code
- Verify absolute path in `.mcp.json`
- Check MCP_SECRET matches in both `.env` and `.mcp.json`
- Restart Claude Code after config changes
- Test telemetry service is running: `curl http://localhost:8093/health`

### Logs not appearing
- Check telemetry service is running
- Verify `TELEMETRY_URL` in your app matches server URL
- Check CORS_ORIGINS includes your app's origin
- View service logs for errors: `docker-compose logs -f` or check console

---

## Next Steps

- Read full documentation: [`README.md`](./README.md)
- Explore examples: [`examples/`](./examples/)
- Configure Google Cloud Logging (optional)
- Add custom metadata to your logs
- Use MCP prompts for AI-powered debugging

---

**Need help?** Open an issue: https://github.com/themightyboosh/monumental-telemetry/issues
