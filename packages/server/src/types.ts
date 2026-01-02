/**
 * Monumental Telemetry Types
 *
 * Unified log ingestion and query types for centralized observability
 */

export interface LogEntry {
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  timestamp: Date | string;
  source?: string; // Component or module name
  service?: string; // Service name (e.g., 'admin-portal', 'api-server')
  traceId?: string; // Distributed tracing ID
  userId?: string; // Associated user ID
  sessionId?: string; // Session identifier
  stack?: string; // Error stack trace (for errors)
  metadata?: Record<string, any>; // Additional context data
}

export interface DeviceInfo {
  userAgent?: string;
  platform?: string;
  screenResolution?: string;
  language?: string;
  timezone?: string;
}

export interface IngestRequest {
  logs: LogEntry[];
  service: string;
  deviceInfo?: DeviceInfo;
}

export interface QueryParams {
  level?: string;
  service?: string;
  limit?: number;
  startTime?: string;
  endTime?: string;
  traceId?: string;
  userId?: string;
  sessionId?: string;
}

export interface QueryResponse {
  logs: LogEntry[];
  total: number;
  hasMore: boolean;
}
