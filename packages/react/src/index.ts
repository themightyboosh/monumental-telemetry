/**
 * Monumental Telemetry React Hook
 *
 * Centralized frontend logging hook that captures:
 * - console.log/error/warn/debug calls
 * - Global errors (window.onerror)
 * - Unhandled promise rejections
 * - Network errors (fetch interceptor)
 *
 * Batches logs and sends to telemetry service.
 *
 * Usage:
 * ```tsx
 * import { useTelemetry } from '@monumental-telemetry/react';
 *
 * function App() {
 *   useTelemetry('my-app', {
 *     telemetryUrl: 'http://localhost:8093',
 *     bufferSize: 20,
 *     flushInterval: 5000,
 *     flushOnError: true,
 *   });
 *   return <YourApp />;
 * }
 * ```
 */

import { useEffect, useRef } from 'react';

// Types
export interface LogEntry {
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  timestamp: string;
  source?: string;
  stack?: string;
  metadata?: Record<string, any>;
}

export interface DeviceInfo {
  userAgent: string;
  platform: string;
  screenResolution: string;
  language: string;
  timezone: string;
}

export interface TelemetryConfig {
  /** URL of the telemetry service (default: http://localhost:8093) */
  telemetryUrl?: string;
  /** Number of logs to buffer before auto-flush (default: 20) */
  bufferSize?: number;
  /** Auto-flush interval in milliseconds (default: 5000) */
  flushInterval?: number;
  /** Immediately flush on errors (default: true) */
  flushOnError?: boolean;
  /** Enable console interception (default: true) */
  interceptConsole?: boolean;
  /** Enable global error handlers (default: true) */
  interceptGlobalErrors?: boolean;
  /** Enable fetch interception for network errors (default: true) */
  interceptFetch?: boolean;
  /** Retry failed requests (default: true) */
  enableRetry?: boolean;
  /** Max retry buffer size (default: 100) */
  maxRetryBuffer?: number;
}

// Default configuration
const DEFAULT_CONFIG: Required<TelemetryConfig> = {
  telemetryUrl: 'http://localhost:8093',
  bufferSize: 20,
  flushInterval: 5000,
  flushOnError: true,
  interceptConsole: true,
  interceptGlobalErrors: true,
  interceptFetch: true,
  enableRetry: true,
  maxRetryBuffer: 100,
};

// Store truly original console methods at module load time (before any overriding)
const nativeConsole = {
  log: console.log.bind(console),
  error: console.error.bind(console),
  warn: console.warn.bind(console),
  debug: console.debug.bind(console),
};

// Store original fetch
let nativeFetch: typeof window.fetch;
if (typeof window !== 'undefined') {
  nativeFetch = window.fetch.bind(window);
}

// Global state (shared across all hook instances)
let logBuffer: LogEntry[] = [];
let flushTimer: NodeJS.Timeout | null = null;
let originalConsole: typeof nativeConsole | null = null;
let isInitialized = false;
let appName = 'unknown';
let config: Required<TelemetryConfig> = DEFAULT_CONFIG;

/**
 * Collect device information for context
 */
function getDeviceInfo(): DeviceInfo {
  if (typeof window === 'undefined') {
    return {
      userAgent: 'server-side',
      platform: 'server-side',
      screenResolution: '0x0',
      language: 'en-US',
      timezone: 'UTC',
    };
  }

  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    screenResolution: `${window.screen.width}x${window.screen.height}`,
    language: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

/**
 * Flush logs to telemetry service
 */
async function flushLogs() {
  if (logBuffer.length === 0) return;

  const logsToSend = [...logBuffer];
  logBuffer = []; // Clear buffer immediately

  try {
    await fetch(`${config.telemetryUrl}/logs/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        logs: logsToSend,
        service: appName,
        deviceInfo: getDeviceInfo(),
      }),
    });
  } catch (error) {
    if (config.enableRetry) {
      // Silently fail - don't let telemetry errors crash the app
      // Put logs back in buffer for retry
      logBuffer.unshift(...logsToSend);

      // Limit buffer size to prevent memory leak
      if (logBuffer.length > config.maxRetryBuffer) {
        logBuffer = logBuffer.slice(0, config.maxRetryBuffer);
      }
    }
  }
}

/**
 * Add log to buffer and potentially flush
 */
function addLog(entry: LogEntry) {
  logBuffer.push(entry);

  // Flush immediately on errors
  if (config.flushOnError && entry.level === 'error') {
    flushLogs();
    return;
  }

  // Flush if buffer is full
  if (logBuffer.length >= config.bufferSize) {
    flushLogs();
  }
}

/**
 * Intercept console methods
 */
function interceptConsole() {
  if (originalConsole || isInitialized || typeof window === 'undefined') return;

  // Store original methods
  originalConsole = {
    log: console.log,
    error: console.error,
    warn: console.warn,
    debug: console.debug,
  };

  // Override console.log
  console.log = (...args: any[]) => {
    addLog({
      level: 'info',
      message: args.map((arg) => String(arg)).join(' '),
      timestamp: new Date().toISOString(),
      source: appName,
    });
    nativeConsole.log(...args);
  };

  // Override console.error
  console.error = (...args: any[]) => {
    const message = args.map((arg) => String(arg)).join(' ');
    const error = args.find((arg) => arg instanceof Error);

    addLog({
      level: 'error',
      message,
      timestamp: new Date().toISOString(),
      source: appName,
      stack: error?.stack,
    });
    nativeConsole.error(...args);
  };

  // Override console.warn
  console.warn = (...args: any[]) => {
    addLog({
      level: 'warn',
      message: args.map((arg) => String(arg)).join(' '),
      timestamp: new Date().toISOString(),
      source: appName,
    });
    nativeConsole.warn(...args);
  };

  // Override console.debug
  console.debug = (...args: any[]) => {
    addLog({
      level: 'debug',
      message: args.map((arg) => String(arg)).join(' '),
      timestamp: new Date().toISOString(),
      source: appName,
    });
    nativeConsole.debug(...args);
  };

  isInitialized = true;
}

/**
 * Restore original console methods
 */
function restoreConsole() {
  if (!isInitialized || typeof window === 'undefined') return;

  console.log = nativeConsole.log;
  console.error = nativeConsole.error;
  console.warn = nativeConsole.warn;
  console.debug = nativeConsole.debug;

  originalConsole = null;
  isInitialized = false;
}

/**
 * Setup global error handlers
 */
function setupGlobalHandlers() {
  if (typeof window === 'undefined') return;

  // Capture unhandled errors
  window.onerror = (message, source, lineno, colno, error) => {
    addLog({
      level: 'error',
      message: `Unhandled Error: ${message}`,
      timestamp: new Date().toISOString(),
      source: appName,
      stack: error?.stack,
      metadata: {
        source: source,
        lineno,
        colno,
      },
    });
    return false; // Let default handler run
  };

  // Capture unhandled promise rejections
  window.onunhandledrejection = (event) => {
    addLog({
      level: 'error',
      message: `Unhandled Promise Rejection: ${event.reason}`,
      timestamp: new Date().toISOString(),
      source: appName,
      stack: event.reason?.stack,
    });
  };

  // Intercept fetch to capture network errors
  if (config.interceptFetch) {
    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const url =
        typeof args[0] === 'string'
          ? args[0]
          : args[0] instanceof Request
          ? args[0].url
          : args[0].toString();

      try {
        const response = await nativeFetch(...args);

        // Log HTTP errors (4xx, 5xx)
        if (!response.ok) {
          addLog({
            level: 'error',
            message: `HTTP ${response.status}: ${response.statusText} - ${url}`,
            timestamp: new Date().toISOString(),
            source: appName,
            metadata: {
              url,
              status: response.status,
              statusText: response.statusText,
              method: args[1]?.method || 'GET',
            },
          });
        }

        return response;
      } catch (error: any) {
        // Log network errors (connection refused, timeout, etc.)
        addLog({
          level: 'error',
          message: `Network Error: ${error.message} - ${url}`,
          timestamp: new Date().toISOString(),
          source: appName,
          stack: error?.stack,
          metadata: {
            url,
            method: args[1]?.method || 'GET',
            errorType: error.name,
          },
        });

        throw error; // Re-throw to maintain original behavior
      }
    };
  }
}

/**
 * React Hook: Initialize telemetry for the app
 *
 * @param serviceName - Name of your service/app (e.g., 'admin-portal', 'mobile-app')
 * @param options - Configuration options (optional)
 */
export function useTelemetry(
  serviceName: string,
  options?: TelemetryConfig
) {
  const isSetupRef = useRef(false);

  useEffect(() => {
    // Only setup once per app
    if (isSetupRef.current) return;
    isSetupRef.current = true;

    // Merge config with defaults
    config = { ...DEFAULT_CONFIG, ...options };

    // Check for environment variables (window-level config takes precedence)
    if (typeof window !== 'undefined') {
      const windowConfig = (window as any).TELEMETRY_CONFIG;
      if (windowConfig) {
        config = { ...config, ...windowConfig };
      }
    }

    // Set app name globally
    appName = serviceName;

    // Intercept console
    if (config.interceptConsole) {
      interceptConsole();
    }

    // Setup global error handlers
    if (config.interceptGlobalErrors) {
      setupGlobalHandlers();
    }

    // Start flush interval
    flushTimer = setInterval(flushLogs, config.flushInterval);

    nativeConsole.log(
      `📡 Monumental Telemetry initialized for ${serviceName} → ${config.telemetryUrl}`
    );

    // Cleanup on unmount
    return () => {
      if (config.interceptConsole) {
        restoreConsole();
      }

      // Restore original fetch
      if (config.interceptFetch && typeof window !== 'undefined') {
        window.fetch = nativeFetch;
      }

      if (flushTimer) {
        clearInterval(flushTimer);
        flushTimer = null;
      }

      // Final flush
      flushLogs();
    };
  }, [serviceName, options]);
}

/**
 * Manual logging function (for non-console logs)
 *
 * @param level - Log level (info, warn, error, debug)
 * @param message - Log message
 * @param metadata - Additional context data
 */
export function logToTelemetry(
  level: 'info' | 'warn' | 'error' | 'debug',
  message: string,
  metadata?: Record<string, any>
) {
  addLog({
    level,
    message,
    timestamp: new Date().toISOString(),
    source: appName,
    metadata,
  });
}

/**
 * Manually flush all buffered logs immediately
 */
export function flushTelemetry() {
  return flushLogs();
}

/**
 * Get current telemetry configuration
 */
export function getTelemetryConfig(): Readonly<Required<TelemetryConfig>> {
  return { ...config };
}

// Export types
export type { TelemetryConfig, LogEntry, DeviceInfo };
