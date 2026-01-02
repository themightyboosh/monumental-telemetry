# Monumental Telemetry

**Full-stack telemetry system with centralized logging, MCP integration for Claude Code, and React hooks.**

Monumental Telemetry is a complete observability solution that captures logs from frontend and backend applications, stores them with Winston, and provides AI-powered debugging through Model Context Protocol (MCP) integration with Claude Code.

---

## 🎯 Features

### Server (Telemetry Service)
- **High-volume log ingestion** - Accepts batched logs from any source
- **Winston integration** - Console, file rotation, and optional Google Cloud Logging
- **In-memory buffer** - Fast queries for recent logs (configurable size)
- **OpenAPI documentation** - Auto-generated API docs at `/docs`
- **Environment-driven** - Fully configurable via `.env` file

### MCP (Claude Code Integration)
- **Full MCP implementation** - All 4 capabilities (Tools, Resources, Prompts, Sampling)
- **6 Resources** - Quick access to logs, errors, health, stats
- **5 Prompts** - AI-powered debugging workflows (error spike analysis, session debugging, etc.)
- **4 Tools** - Precise log querying with filters
- **Sampling** - LLM-powered error categorization and recommendations

### React Hook
- **Automatic error capture** - console.log/error/warn, global errors, unhandled promises, network failures
- **Batched logging** - Configurable buffer size and flush interval
- **Zero-config** - Drop-in solution with sensible defaults
- **TypeScript** - Full type safety
- **Configurable** - All behavior can be customized

---

## 📦 Packages

This monorepo contains three packages:

| Package | Description | Path |
|---------|-------------|------|
| **@monumental-telemetry/server** | Telemetry service (Express + Winston) | `packages/server` |
| **@monumental-telemetry/mcp** | MCP server for Claude Code | `packages/mcp` |
| **@monumental-telemetry/react** | React hook for frontend logging | `packages/react` |

---

## 🚀 Quick Start

### 1. Clone and Install

```bash
git clone https://github.com/themightyboosh/monumental-telemetry.git
cd monumental-telemetry
pnpm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

**Essential variables:**
```env
# Telemetry Service
PORT=8093
MCP_SECRET=your-secret-here

# Optional: Google Cloud Logging
ENABLE_CLOUD_LOGGING=false
# GCP_PROJECT_ID=your-project-id
```

### 3. Start Telemetry Service

```bash
# Development (with auto-reload)
pnpm --filter server dev

# Production
pnpm --filter server build
pnpm --filter server start
```

Visit `http://localhost:8093/docs` for API documentation.

### 4. Setup Claude Code (MCP)

Add to your `.mcp.json` (or Claude Code config):

```json
{
  "mcpServers": {
    "monumental-telemetry": {
      "type": "stdio",
      "command": "node",
      "args": ["./packages/mcp/index.js"],
      "env": {
        "TELEMETRY_URL": "http://localhost:8093",
        "MCP_SECRET": "your-secret-here"
      }
    }
  }
}
```

**Usage in Claude Code:**
- **Resources:** "Show me telemetry://errors/today"
- **Prompts:** "Run investigate_error_spike"
- **Tools:** Automatic when you ask Claude to check logs

### 5. Integrate React Hook

Install in your React app:

```bash
pnpm add @monumental-telemetry/react
```

Add to your root component:

```tsx
import { useTelemetry } from '@monumental-telemetry/react';

function App() {
  useTelemetry('my-app', {
    telemetryUrl: 'http://localhost:8093',
    bufferSize: 20,
    flushInterval: 5000,
    flushOnError: true,
  });

  return <YourApp />;
}
```

---

## 📖 Documentation

### Server Configuration

All configuration via environment variables (see `.env.example`):

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `8093` |
| `MCP_SECRET` | Authentication secret | `dev-secret-change-in-production` |
| `MAX_BUFFER_SIZE` | In-memory log capacity | `10000` |
| `LOG_LEVEL` | Winston log level | `info` |
| `ENABLE_FILE_LOGGING` | Enable file logs | `true` |
| `LOG_FILE_DIR` | Log file directory | `./logs` |
| `ENABLE_CLOUD_LOGGING` | Enable Google Cloud Logging | `false` |
| `GCP_PROJECT_ID` | Google Cloud Project ID | - |
| `CORS_ORIGINS` | Allowed CORS origins | `*` |

### API Endpoints

| Endpoint | Method | Auth | Description |
|----------|--------|------|-------------|
| `/logs/ingest` | POST | None | Ingest batched logs |
| `/logs/query` | GET | MCP Secret | Query logs with filters |
| `/logs/clear` | DELETE | MCP Secret | Clear in-memory buffer |
| `/health` | GET | None | Health check |
| `/stats` | GET | None | Statistics |
| `/docs` | GET | None | OpenAPI documentation |

### React Hook Configuration

```typescript
interface TelemetryConfig {
  telemetryUrl?: string;        // Default: 'http://localhost:8093'
  bufferSize?: number;           // Default: 20
  flushInterval?: number;        // Default: 5000 (ms)
  flushOnError?: boolean;        // Default: true
  interceptConsole?: boolean;    // Default: true
  interceptGlobalErrors?: boolean; // Default: true
  interceptFetch?: boolean;      // Default: true
  enableRetry?: boolean;         // Default: true
  maxRetryBuffer?: number;       // Default: 100
}
```

**Manual Logging:**
```typescript
import { logToTelemetry, flushTelemetry } from '@monumental-telemetry/react';

// Log manually
logToTelemetry('error', 'Payment failed', { userId: '123', amount: 99.99 });

// Force flush
await flushTelemetry();
```

### MCP Capabilities

**Resources (6 available):**
- `telemetry://logs/recent` - Last 100 logs
- `telemetry://errors/recent` - Last 50 errors with analysis
- `telemetry://errors/today` - Errors from last 24 hours
- `telemetry://services/health` - Service health status
- `telemetry://stats/realtime` - Current statistics
- `telemetry://services/activity` - Activity breakdown

**Prompts (5 available):**
- `debug_user_session` - Investigate a session
- `investigate_error_spike` - Analyze error patterns
- `service_health_report` - Generate health report
- `performance_analysis` - Find bottlenecks
- `error_triage` - Prioritize errors

**Tools (4 available):**
- `query_logs` - Query with filters
- `get_stats` - Get statistics
- `analyze_errors` - Analyze error patterns
- `trace_session` - Trace a session

See [`packages/mcp/MCP_CAPABILITIES.md`](./packages/mcp/MCP_CAPABILITIES.md) for full documentation.

---

## 🐳 Docker Support

### Docker Compose (Recommended)

```bash
# Start telemetry service
docker-compose up -d

# View logs
docker-compose logs -f

# Stop
docker-compose down
```

### Standalone Docker

```bash
# Build
docker build -t monumental-telemetry -f Dockerfile .

# Run
docker run -p 8093:8093 --env-file .env monumental-telemetry
```

---

## 📊 Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   Your Applications                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │  Frontend    │  │   Backend    │  │  Mobile App  │  │
│  │  (React)     │  │   (Node.js)  │  │  (React Nat.)│  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  │
└─────────┼──────────────────┼──────────────────┼─────────┘
          │                  │                  │
          │  HTTP POST       │  HTTP POST       │  HTTP POST
          │  /logs/ingest    │  /logs/ingest    │  /logs/ingest
          │                  │                  │
          └──────────────────┼──────────────────┘
                             │
                             ▼
          ┌──────────────────────────────────────┐
          │   Telemetry Service (Express)        │
          │   - In-memory buffer (10K logs)      │
          │   - Winston logging                  │
          │   - OpenAPI docs                     │
          └──────────────┬───────────────────────┘
                         │
            ┌────────────┴────────────┐
            │                         │
            ▼                         ▼
    ┌───────────────┐      ┌──────────────────┐
    │  File Logs    │      │  Google Cloud    │
    │  (Rotation)   │      │  Logging (Opt.)  │
    └───────────────┘      └──────────────────┘
            │
            │  HTTP GET /logs/query
            │  (MCP Secret Auth)
            │
            ▼
    ┌──────────────────────────────┐
    │   MCP Server (Claude Code)   │
    │   - Tools (4)                │
    │   - Resources (6)            │
    │   - Prompts (5)              │
    │   - Sampling (AI analysis)   │
    └──────────────────────────────┘
            │
            │  stdio
            │
            ▼
    ┌──────────────────────────────┐
    │      Claude Code CLI          │
    │   AI-powered debugging        │
    └──────────────────────────────┘
```

---

## 🛠️ Development

### Project Structure

```
monumental-telemetry/
├── packages/
│   ├── server/          # Telemetry service
│   │   ├── src/
│   │   │   ├── server.ts      # Express server
│   │   │   ├── logger.ts      # Winston config
│   │   │   ├── types.ts       # TypeScript types
│   │   │   └── openapi.ts     # API docs
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── mcp/             # MCP server
│   │   ├── index.js           # MCP implementation
│   │   ├── MCP_CAPABILITIES.md
│   │   └── package.json
│   └── react/           # React hook
│       ├── src/
│       │   └── index.ts       # useTelemetry hook
│       ├── package.json
│       └── tsconfig.json
├── examples/
│   ├── nextjs/          # Next.js example
│   ├── react/           # React example
│   └── express/         # Express example
├── docs/                # Additional documentation
├── .env.example         # Environment template
├── docker-compose.yml   # Docker Compose config
├── Dockerfile           # Docker image
└── README.md            # This file
```

### Scripts

```bash
# Development
pnpm dev                  # Start server in dev mode
pnpm dev:all              # Start server + MCP in parallel

# Build
pnpm build                # Build all packages

# Clean
pnpm clean                # Remove dist/ and node_modules

# Docker
pnpm docker:up            # Start via Docker Compose
pnpm docker:down          # Stop Docker Compose
pnpm docker:logs          # View Docker logs
```

---

## 🧪 Examples

See [`examples/`](./examples/) directory for:

- **Next.js** - Full example with App Router
- **React (Vite)** - Single-page app example
- **Express** - Backend service example

---

## 📝 License

MIT © Monumental

---

## 🤝 Contributing

Contributions welcome! Please open an issue or PR.

### Development Setup

1. Fork and clone
2. `pnpm install`
3. Create a branch: `git checkout -b feat/my-feature`
4. Make changes and test
5. Commit: `git commit -m "feat: add my feature"`
6. Push: `git push origin feat/my-feature`
7. Open a PR

---

## 📧 Support

- **Issues**: [GitHub Issues](https://github.com/themightyboosh/monumental-telemetry/issues)
- **Discussions**: [GitHub Discussions](https://github.com/themightyboosh/monumental-telemetry/discussions)
- **Email**: support@monumental.ai

---

## 🎯 Roadmap

- [ ] Redis integration for distributed buffer
- [ ] Elasticsearch support for long-term storage
- [ ] Grafana dashboard template
- [ ] Prometheus metrics export
- [ ] Vue.js hook
- [ ] Angular service
- [ ] Python SDK
- [ ] Go SDK

---

**Made with ❤️ by Monumental**
