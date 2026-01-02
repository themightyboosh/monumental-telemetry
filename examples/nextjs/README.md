# Next.js Example - Monumental Telemetry

This example shows how to integrate Monumental Telemetry into a Next.js application.

## Setup

```bash
# Install dependencies
pnpm install

# Start telemetry service (in root directory)
cd ../..
pnpm --filter server dev

# Start Next.js app (back to this directory)
cd examples/nextjs
pnpm dev
```

## Integration

### 1. Install Package

```bash
pnpm add @monumental-telemetry/react
```

### 2. Add to Root Layout (App Router)

**app/layout.tsx:**
```tsx
'use client';

import { useTelemetry } from '@monumental-telemetry/react';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Initialize telemetry
  useTelemetry('nextjs-app', {
    telemetryUrl: process.env.NEXT_PUBLIC_TELEMETRY_URL || 'http://localhost:8093',
    bufferSize: 20,
    flushInterval: 5000,
    flushOnError: true,
  });

  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
```

### 3. Configure Environment

**.env.local:**
```
NEXT_PUBLIC_TELEMETRY_URL=http://localhost:8093
```

### 4. Manual Logging (Optional)

```tsx
import { logToTelemetry } from '@monumental-telemetry/react';

function MyComponent() {
  const handleClick = () => {
    logToTelemetry('info', 'Button clicked', { buttonId: 'submit' });
  };

  return <button onClick={handleClick}>Submit</button>;
}
```

## Features Captured

- **Console logs** - All console.log/error/warn/debug calls
- **Global errors** - Unhandled errors and promise rejections
- **Network errors** - Failed fetch requests and HTTP errors
- **Device info** - Browser, platform, resolution, timezone

## View Logs

1. **API**: `http://localhost:8093/docs`
2. **Claude Code**: Use MCP prompts like "run investigate_error_spike"
3. **Stats**: `http://localhost:8093/stats`

## Next Steps

- See [`../../README.md`](../../README.md) for full documentation
- Configure MCP server for AI-powered debugging
- Add custom metadata to logs for better filtering
