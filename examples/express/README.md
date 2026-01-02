# Express Example - Monumental Telemetry

This example shows how to integrate Monumental Telemetry into an Express backend service using Winston transport.

## Setup

```bash
# Install dependencies
pnpm install

# Start telemetry service (in root directory)
cd ../..
pnpm --filter server dev

# Start Express app (back to this directory)
cd examples/express
pnpm dev
```

## Integration

### 1. Install Dependencies

```bash
pnpm add winston
```

### 2. Create Winston Transport

**src/logger.ts:**
```typescript
import winston from 'winston';

const TELEMETRY_URL = process.env.TELEMETRY_URL || 'http://localhost:8093';
const SERVICE_NAME = process.env.SERVICE_NAME || 'express-api';

// Custom transport that sends logs to telemetry service
class TelemetryTransport extends winston.transports.Http {
  constructor() {
    super({
      host: new URL(TELEMETRY_URL).hostname,
      port: new URL(TELEMETRY_URL).port || 80,
      path: '/logs/ingest',
      ssl: TELEMETRY_URL.startsWith('https'),
    });
  }

  log(info: any, callback: () => void) {
    setImmediate(() => {
      this.emit('logged', info);
    });

    // Send to telemetry service
    fetch(`${TELEMETRY_URL}/logs/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        logs: [{
          level: info.level,
          message: info.message,
          timestamp: new Date().toISOString(),
          source: info.source || SERVICE_NAME,
          stack: info.stack,
          metadata: info.metadata || {},
        }],
        service: SERVICE_NAME,
      }),
    }).catch(() => {
      // Silently fail - don't let telemetry errors crash the app
    });

    callback();
  }
}

// Create logger
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
    new TelemetryTransport(),
  ],
});
```

### 3. Use Logger in Express

**src/server.ts:**
```typescript
import express from 'express';
import { logger } from './logger';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware: Log all requests
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    method: req.method,
    path: req.path,
    query: req.query,
  });
  next();
});

// Routes
app.get('/', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/error', (req, res) => {
  logger.error('Test error endpoint called', {
    endpoint: '/error',
    userId: req.query.userId,
  });
  res.status(500).json({ error: 'Test error' });
});

// Error handler
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  logger.info(`Server listening on port ${PORT}`);
});
```

### 4. Configure Environment

**.env:**
```
TELEMETRY_URL=http://localhost:8093
SERVICE_NAME=express-api
LOG_LEVEL=info
PORT=3000
```

## Features Captured

- **All log levels** - info, warn, error, debug
- **Request logs** - Automatic logging of all requests
- **Error logs** - Unhandled errors with stack traces
- **Custom metadata** - Add context to any log

## Alternative: Direct HTTP Transport

For simpler use cases, you can send logs directly without Winston:

```typescript
async function sendLog(level: string, message: string, metadata?: any) {
  await fetch('http://localhost:8093/logs/ingest', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      logs: [{
        level,
        message,
        timestamp: new Date().toISOString(),
        source: 'express-api',
        metadata,
      }],
      service: 'express-api',
    }),
  });
}

// Usage
app.get('/test', async (req, res) => {
  await sendLog('info', 'Test endpoint called', { userId: req.query.userId });
  res.json({ status: 'ok' });
});
```

## View Logs

1. **API**: `http://localhost:8093/docs`
2. **Claude Code**: Use MCP prompts like "run investigate_error_spike"
3. **Stats**: `http://localhost:8093/stats`

## Next Steps

- See [`../../README.md`](../../README.md) for full documentation
- Configure MCP server for AI-powered debugging
- Add request/response middleware for detailed tracing
- Implement distributed tracing with traceId
