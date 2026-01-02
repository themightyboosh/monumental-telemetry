/**
 * OpenAPI 3.0 Specification for Monumental Telemetry
 *
 * Centralized logging and telemetry service with Winston integration,
 * MCP authentication, and optional Google Cloud Logging.
 */

export const openApiSpec = {
  openapi: '3.0.0',
  info: {
    title: 'Monumental Telemetry API',
    version: '1.0.0',
    description: `
Centralized telemetry and logging service for modern applications.

**Features:**
- 📥 High-volume log ingestion from frontend and backend services
- 🔍 Secure log querying with MCP authentication
- 📊 Real-time statistics and monitoring
- 🗑️  Admin capabilities for log management
- ☁️  Optional Google Cloud Logging integration
- 📝 Winston-powered file logging with rotation

**Architecture:**
- Accepts batched logs from multiple sources
- Maintains in-memory buffer for fast queries
- Forwards to Winston (console + files + optional Cloud Logging)
- Provides MCP-secured query interface for AI analysis
    `,
    contact: {
      name: 'Monumental',
      url: 'https://github.com/monumental/telemetry',
    },
  },
  servers: [
    {
      url: 'http://localhost:8093',
      description: 'Development server',
    },
  ],
  tags: [
    {
      name: 'Ingestion',
      description: 'Log ingestion endpoints (public, no auth)',
    },
    {
      name: 'Query',
      description: 'Log querying endpoints (MCP auth required)',
    },
    {
      name: 'Admin',
      description: 'Administrative endpoints (MCP auth required)',
    },
    {
      name: 'Health',
      description: 'Health check and monitoring',
    },
  ],
  paths: {
    '/logs/ingest': {
      post: {
        tags: ['Ingestion'],
        summary: 'Ingest batched logs',
        description: `
High-volume log ingestion endpoint. Accepts batched logs from frontend and backend services.

**No authentication required** - designed for fire-and-forget pattern.

**Performance:**
- Accepts batches up to 5MB
- Returns 202 Accepted immediately
- Async processing with failure isolation

**Use Cases:**
- Frontend error logging (console.log, console.error, etc.)
- Backend service logs (via Winston transport)
- Network error tracking
- User action telemetry
        `,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['logs', 'service'],
                properties: {
                  logs: {
                    type: 'array',
                    description: 'Array of log entries',
                    items: {
                      $ref: '#/components/schemas/LogEntry',
                    },
                  },
                  service: {
                    type: 'string',
                    description: 'Service name (e.g., "admin-portal", "api-server")',
                    example: 'admin-portal',
                  },
                  deviceInfo: {
                    $ref: '#/components/schemas/DeviceInfo',
                  },
                },
              },
              example: {
                logs: [
                  {
                    level: 'info',
                    message: 'User logged in successfully',
                    timestamp: '2026-01-01T17:30:00.000Z',
                    userId: 'user123',
                    metadata: { feature: 'authentication' },
                  },
                  {
                    level: 'error',
                    message: 'Failed to fetch projects',
                    timestamp: '2026-01-01T17:31:00.000Z',
                    stack: 'Error: Network request failed...',
                    metadata: { endpoint: '/api/projects' },
                  },
                ],
                service: 'admin-portal',
                deviceInfo: {
                  userAgent: 'Mozilla/5.0...',
                  platform: 'MacIntel',
                  screenResolution: '1920x1080',
                  language: 'en-US',
                  timezone: 'America/New_York',
                },
              },
            },
          },
        },
        responses: {
          202: {
            description: 'Logs accepted for processing',
          },
          400: {
            description: 'Invalid request (missing logs or service)',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    error: { type: 'string' },
                  },
                },
              },
            },
          },
          500: {
            description: 'Internal server error (non-fatal, logs preserved)',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    error: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/logs/query': {
      get: {
        tags: ['Query'],
        summary: 'Query logs with filters',
        description: `
Secure log querying endpoint for MCP and debugging.

**Authentication:** Requires \`x-mcp-secret\` header.

**Query Capabilities:**
- Filter by level, service, user, session, trace
- Sort by timestamp (newest first)
- Pagination with limit parameter
- Searches in-memory buffer

**Use Cases:**
- AI-powered log analysis via MCP
- Debugging specific user sessions
- Tracing request flows across services
- Error pattern detection
        `,
        security: [
          {
            mcpSecret: [],
          },
        ],
        parameters: [
          {
            name: 'level',
            in: 'query',
            description: 'Filter by log level',
            schema: {
              type: 'string',
              enum: ['info', 'warn', 'error', 'debug'],
            },
          },
          {
            name: 'service',
            in: 'query',
            description: 'Filter by service name',
            schema: {
              type: 'string',
              example: 'api-server',
            },
          },
          {
            name: 'limit',
            in: 'query',
            description: 'Maximum number of logs to return',
            schema: {
              type: 'integer',
              default: 100,
              minimum: 1,
              maximum: 1000,
            },
          },
          {
            name: 'traceId',
            in: 'query',
            description: 'Filter by trace ID (for distributed tracing)',
            schema: {
              type: 'string',
            },
          },
          {
            name: 'userId',
            in: 'query',
            description: 'Filter by user ID',
            schema: {
              type: 'string',
            },
          },
          {
            name: 'sessionId',
            in: 'query',
            description: 'Filter by session ID',
            schema: {
              type: 'string',
            },
          },
        ],
        responses: {
          200: {
            description: 'Query results',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    logs: {
                      type: 'array',
                      items: {
                        $ref: '#/components/schemas/EnrichedLogEntry',
                      },
                    },
                    total: {
                      type: 'integer',
                      description: 'Total number of matching logs',
                    },
                    hasMore: {
                      type: 'boolean',
                      description: 'Whether there are more logs beyond the limit',
                    },
                  },
                },
              },
            },
          },
          403: {
            description: 'Forbidden - Invalid MCP secret',
          },
          500: {
            description: 'Internal server error',
          },
        },
      },
    },
    '/logs/clear': {
      delete: {
        tags: ['Admin'],
        summary: 'Clear all in-memory logs',
        description: `
Admin "nuke button" - permanently deletes all in-memory logs.

**Authentication:** Requires \`x-mcp-secret\` header.

**Warning:** This operation is irreversible for in-memory logs. File and Cloud Logging logs are unaffected.

**Use Cases:**
- Testing and development
- Privacy compliance (GDPR right to erasure)
- Clearing sensitive data after debugging
        `,
        security: [
          {
            mcpSecret: [],
          },
        ],
        responses: {
          200: {
            description: 'Logs cleared successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean' },
                    message: { type: 'string' },
                    clearedCount: {
                      type: 'integer',
                      description: 'Number of logs that were cleared',
                    },
                  },
                },
              },
            },
          },
          403: {
            description: 'Forbidden - Invalid MCP secret',
          },
          500: {
            description: 'Internal server error',
          },
        },
      },
    },
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check endpoint',
        description: 'Returns service health status, uptime, and basic metrics.',
        responses: {
          200: {
            description: 'Service is healthy',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    status: {
                      type: 'string',
                      example: 'healthy',
                    },
                    service: {
                      type: 'string',
                      example: 'monumental-telemetry',
                    },
                    version: {
                      type: 'string',
                      example: '1.0.0',
                    },
                    uptime: {
                      type: 'number',
                      description: 'Service uptime in seconds',
                      example: 3600,
                    },
                    recentLogsCount: {
                      type: 'integer',
                      description: 'Number of logs in memory buffer',
                      example: 847,
                    },
                    maxCapacity: {
                      type: 'integer',
                      description: 'Maximum buffer capacity',
                      example: 10000,
                    },
                    environment: {
                      type: 'string',
                      example: 'development',
                    },
                    timestamp: {
                      type: 'string',
                      format: 'date-time',
                      example: '2026-01-01T17:30:00.000Z',
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/stats': {
      get: {
        tags: ['Health'],
        summary: 'Telemetry statistics',
        description: 'Returns aggregated statistics about logged events.',
        responses: {
          200: {
            description: 'Statistics retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    totalLogs: {
                      type: 'integer',
                      description: 'Total logs in memory buffer',
                    },
                    maxCapacity: {
                      type: 'integer',
                      description: 'Maximum buffer capacity',
                      example: 10000,
                    },
                    byService: {
                      type: 'object',
                      description: 'Log count by service name',
                      additionalProperties: {
                        type: 'integer',
                      },
                    },
                    byLevel: {
                      type: 'object',
                      description: 'Log count by level',
                      additionalProperties: {
                        type: 'integer',
                      },
                    },
                    oldestLog: {
                      type: 'string',
                      format: 'date-time',
                      description: 'Timestamp of oldest log in buffer',
                    },
                    newestLog: {
                      type: 'string',
                      format: 'date-time',
                      description: 'Timestamp of newest log in buffer',
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      mcpSecret: {
        type: 'apiKey',
        in: 'header',
        name: 'x-mcp-secret',
        description: 'MCP secret for authenticated endpoints',
      },
    },
    schemas: {
      LogEntry: {
        type: 'object',
        required: ['level', 'message', 'timestamp'],
        properties: {
          level: {
            type: 'string',
            enum: ['info', 'warn', 'error', 'debug'],
            description: 'Log severity level',
          },
          message: {
            type: 'string',
            description: 'Log message',
          },
          timestamp: {
            type: 'string',
            format: 'date-time',
            description: 'ISO 8601 timestamp',
          },
          source: {
            type: 'string',
            description: 'Source component or module',
          },
          traceId: {
            type: 'string',
            description: 'Distributed tracing ID',
          },
          userId: {
            type: 'string',
            description: 'Associated user ID',
          },
          sessionId: {
            type: 'string',
            description: 'Session identifier',
          },
          stack: {
            type: 'string',
            description: 'Error stack trace (for errors)',
          },
          metadata: {
            type: 'object',
            description: 'Additional context data',
            additionalProperties: true,
          },
        },
      },
      EnrichedLogEntry: {
        allOf: [
          {
            $ref: '#/components/schemas/LogEntry',
          },
          {
            type: 'object',
            properties: {
              service: {
                type: 'string',
                description: 'Service that generated the log',
              },
              metadata: {
                type: 'object',
                properties: {
                  deviceInfo: {
                    $ref: '#/components/schemas/DeviceInfo',
                  },
                  receivedAt: {
                    type: 'string',
                    format: 'date-time',
                    description: 'When telemetry service received the log',
                  },
                },
              },
            },
          },
        ],
      },
      DeviceInfo: {
        type: 'object',
        description: 'Frontend device information (browser)',
        properties: {
          userAgent: {
            type: 'string',
            description: 'Browser user agent string',
          },
          platform: {
            type: 'string',
            description: 'Operating system platform',
          },
          screenResolution: {
            type: 'string',
            description: 'Screen dimensions',
          },
          language: {
            type: 'string',
            description: 'Browser language',
          },
          timezone: {
            type: 'string',
            description: 'User timezone',
          },
        },
      },
    },
  },
};
