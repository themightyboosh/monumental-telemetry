# React (Vite) Example - Monumental Telemetry

This example shows how to integrate Monumental Telemetry into a React app built with Vite.

## Setup

```bash
# Install dependencies
pnpm install

# Start telemetry service (in root directory)
cd ../..
pnpm --filter server dev

# Start React app (back to this directory)
cd examples/react
pnpm dev
```

## Integration

### 1. Install Package

```bash
pnpm add @monumental-telemetry/react
```

### 2. Add to App Component

**src/App.tsx:**
```tsx
import { useTelemetry } from '@monumental-telemetry/react';

function App() {
  // Initialize telemetry
  useTelemetry('react-app', {
    telemetryUrl: import.meta.env.VITE_TELEMETRY_URL || 'http://localhost:8093',
    bufferSize: 20,
    flushInterval: 5000,
    flushOnError: true,
  });

  return (
    <div>
      <h1>My App</h1>
      {/* Your app content */}
    </div>
  );
}

export default App;
```

### 3. Configure Environment

**.env:**
```
VITE_TELEMETRY_URL=http://localhost:8093
```

### 4. Manual Logging (Optional)

```tsx
import { logToTelemetry } from '@monumental-telemetry/react';

function MyComponent() {
  const handleError = async () => {
    try {
      await someAsyncOperation();
    } catch (error) {
      logToTelemetry('error', 'Operation failed', {
        operation: 'someAsyncOperation',
        errorMessage: error.message,
      });
    }
  };

  return <button onClick={handleError}>Test Error</button>;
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
