#!/usr/bin/env node

/**
 * Telemetry MCP Server
 *
 * Full MCP implementation with all capabilities:
 *
 * TOOLS (4 available):
 * - query_logs: Query logs with filters (level, service, user, session, trace)
 * - get_stats: Get telemetry statistics (counts by service/level)
 * - analyze_errors: Analyze recent error patterns
 * - trace_session: Trace a user session across services
 *
 * RESOURCES (6 available):
 * - telemetry://logs/recent: Last 100 logs
 * - telemetry://errors/recent: Last 50 errors with analysis
 * - telemetry://errors/today: All errors from last 24 hours
 * - telemetry://services/health: Real-time health status
 * - telemetry://stats/realtime: Current statistics
 * - telemetry://services/activity: Service activity breakdown
 *
 * PROMPTS (5 available):
 * - debug_user_session: Guided session investigation workflow
 * - investigate_error_spike: Analyze error patterns with AI
 * - service_health_report: Generate comprehensive health report
 * - performance_analysis: Identify bottlenecks and slow operations
 * - error_triage: Prioritize errors by severity and impact
 *
 * SAMPLING:
 * Enabled via prompts - each prompt sends structured data to the LLM for analysis.
 * The LLM provides:
 * - Error categorization (network, auth, validation, logic)
 * - Root cause analysis
 * - Actionable recommendations
 * - Priority ranking
 * - Natural language summaries
 *
 * Usage Examples:
 * - Resources: "show me telemetry://errors/today"
 * - Prompts: "run investigate_error_spike"
 * - Sampling: Prompts automatically leverage LLM for intelligent analysis
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

// Configuration
const TELEMETRY_URL = process.env.TELEMETRY_URL || 'http://localhost:8093';
const MCP_SECRET = process.env.MCP_SECRET || 'dev-secret-change-in-prod';

// Create server instance
const server = new Server(
  {
    name: 'monumental-telemetry',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
      resources: {},
      prompts: {},
      sampling: {},
    },
  }
);

/**
 * Helper: Fetch from telemetry API
 */
async function fetchTelemetry(endpoint, options = {}) {
  const url = `${TELEMETRY_URL}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-mcp-secret': MCP_SECRET,
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`Telemetry API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

/**
 * List available tools
 */
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'query_logs',
        description: `Query telemetry logs with filters. This is your FIRST DEBUG STOP when investigating issues.

Returns logs with full context including:
- Timestamp, level, message
- Service name and source
- Stack traces (for errors)
- Device info (for frontend logs)
- Metadata (custom context)

Use this to:
- See recent errors: level=error
- Track user journeys: userId=<id>
- Trace requests: traceId=<id>
- Debug specific services: service=orchestrator`,
        inputSchema: {
          type: 'object',
          properties: {
            level: {
              type: 'string',
              enum: ['info', 'warn', 'error', 'debug'],
              description: 'Filter by log level',
            },
            service: {
              type: 'string',
              description: 'Filter by service name (e.g., "orchestrator", "admin-portal")',
            },
            limit: {
              type: 'number',
              description: 'Maximum number of logs to return (default: 100)',
              default: 100,
            },
            traceId: {
              type: 'string',
              description: 'Filter by trace ID for distributed tracing',
            },
            userId: {
              type: 'string',
              description: 'Filter by user ID',
            },
            sessionId: {
              type: 'string',
              description: 'Filter by session ID',
            },
          },
        },
      },
      {
        name: 'get_stats',
        description: `Get aggregated telemetry statistics.

Returns:
- Total log count and buffer capacity
- Breakdown by service (which services are logging most)
- Breakdown by level (error rate, info rate, etc.)
- Time range (oldest/newest log)

Use this to:
- Check overall system health
- Identify noisy services
- Monitor error rates
- See if buffer is full`,
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'analyze_errors',
        description: `Analyze recent error patterns and provide insights.

Fetches last 50 errors and analyzes:
- Most common error types
- Services with most errors
- Error frequency over time
- Stack trace patterns

Use this to:
- Identify systemic issues
- Find root causes
- Prioritize bug fixes
- Detect error spikes`,
        inputSchema: {
          type: 'object',
          properties: {
            limit: {
              type: 'number',
              description: 'Number of errors to analyze (default: 50)',
              default: 50,
            },
          },
        },
      },
      {
        name: 'trace_session',
        description: `Trace a user session across all services.

Fetches all logs for a specific session ID and returns them chronologically.

Use this to:
- Debug user-reported issues
- Understand user journey
- See cross-service interactions
- Identify where user flow broke`,
        inputSchema: {
          type: 'object',
          properties: {
            sessionId: {
              type: 'string',
              description: 'Session ID to trace',
            },
          },
          required: ['sessionId'],
        },
      },
    ],
  };
});

/**
 * List available resources
 */
server.setRequestHandler(ListResourcesRequestSchema, async () => {
  return {
    resources: [
      {
        uri: 'telemetry://logs/recent',
        name: 'Recent Logs',
        description: 'Last 100 logs across all services',
        mimeType: 'application/json',
      },
      {
        uri: 'telemetry://errors/recent',
        name: 'Recent Errors',
        description: 'Last 50 errors with analysis',
        mimeType: 'application/json',
      },
      {
        uri: 'telemetry://errors/today',
        name: "Today's Errors",
        description: 'All errors from the last 24 hours',
        mimeType: 'application/json',
      },
      {
        uri: 'telemetry://services/health',
        name: 'Service Health',
        description: 'Real-time health status of all services',
        mimeType: 'application/json',
      },
      {
        uri: 'telemetry://stats/realtime',
        name: 'Real-time Statistics',
        description: 'Current telemetry statistics and metrics',
        mimeType: 'application/json',
      },
      {
        uri: 'telemetry://services/activity',
        name: 'Service Activity',
        description: 'Log activity breakdown by service',
        mimeType: 'application/json',
      },
    ],
  };
});

/**
 * Read resource content
 */
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const { uri } = request.params;

  try {
    let data;

    switch (uri) {
      case 'telemetry://logs/recent': {
        const params = new URLSearchParams();
        params.append('limit', '100');
        data = await fetchTelemetry(`/logs/query?${params}`);
        break;
      }

      case 'telemetry://errors/recent': {
        const params = new URLSearchParams();
        params.append('level', 'error');
        params.append('limit', '50');
        const logs = await fetchTelemetry(`/logs/query?${params}`);

        // Add basic analysis
        const errorsByMessage = {};
        logs.logs.forEach(log => {
          const key = log.message.substring(0, 100);
          errorsByMessage[key] = (errorsByMessage[key] || 0) + 1;
        });

        data = {
          ...logs,
          analysis: {
            uniqueErrors: Object.keys(errorsByMessage).length,
            topErrors: Object.entries(errorsByMessage)
              .sort(([, a], [, b]) => b - a)
              .slice(0, 5)
              .map(([msg, count]) => ({ message: msg, count })),
          },
        };
        break;
      }

      case 'telemetry://errors/today': {
        const params = new URLSearchParams();
        params.append('level', 'error');
        params.append('limit', '1000');
        const logs = await fetchTelemetry(`/logs/query?${params}`);

        // Filter to last 24 hours
        const yesterday = Date.now() - 24 * 60 * 60 * 1000;
        const todayLogs = logs.logs.filter(log =>
          new Date(log.timestamp).getTime() > yesterday
        );

        data = {
          logs: todayLogs,
          total: todayLogs.length,
          timeRange: '24 hours',
        };
        break;
      }

      case 'telemetry://services/health': {
        const stats = await fetchTelemetry('/stats');
        const errorCount = stats.byLevel?.error || 0;
        const totalLogs = stats.totalLogs || 1;
        const errorRate = (errorCount / totalLogs);

        data = {
          overall: errorRate < 0.05 ? 'healthy' : errorRate < 0.10 ? 'degraded' : 'unhealthy',
          errorRate: (errorRate * 100).toFixed(2) + '%',
          services: Object.entries(stats.byService || {}).map(([name, count]) => ({
            name,
            logCount: count,
            status: 'active',
          })),
          timestamp: new Date().toISOString(),
        };
        break;
      }

      case 'telemetry://stats/realtime': {
        data = await fetchTelemetry('/stats');
        break;
      }

      case 'telemetry://services/activity': {
        const stats = await fetchTelemetry('/stats');
        data = {
          services: stats.byService || {},
          levels: stats.byLevel || {},
          totalLogs: stats.totalLogs,
          capacity: stats.maxCapacity,
          usage: ((stats.totalLogs / stats.maxCapacity) * 100).toFixed(1) + '%',
        };
        break;
      }

      default:
        throw new Error(`Unknown resource URI: ${uri}`);
    }

    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(data, null, 2),
        },
      ],
    };
  } catch (error) {
    return {
      contents: [
        {
          uri,
          mimeType: 'text/plain',
          text: `Error reading resource: ${error.message}`,
        },
      ],
    };
  }
});

/**
 * Handle tool execution
 */
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case 'query_logs': {
        const params = new URLSearchParams();
        if (args.level) params.append('level', args.level);
        if (args.service) params.append('service', args.service);
        if (args.limit) params.append('limit', String(args.limit));
        if (args.traceId) params.append('traceId', args.traceId);
        if (args.userId) params.append('userId', args.userId);
        if (args.sessionId) params.append('sessionId', args.sessionId);

        const data = await fetchTelemetry(`/logs/query?${params}`);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(data, null, 2),
            },
          ],
        };
      }

      case 'get_stats': {
        const data = await fetchTelemetry('/stats');

        // Add health assessment
        const errorCount = data.byLevel?.error || 0;
        const totalLogs = data.totalLogs || 1;
        const errorRate = (errorCount / totalLogs);
        const capacityUsed = (data.totalLogs / data.maxCapacity);

        let healthStatus = 'HEALTHY';
        const issues = [];

        if (errorRate > 0.10) {
          healthStatus = 'UNHEALTHY';
          issues.push({
            type: 'high_error_rate',
            severity: 'CRITICAL',
            description: `Error rate ${(errorRate * 100).toFixed(1)}% exceeds 10% threshold`,
            recommendation: 'Run analyze_errors tool for detailed analysis',
          });
        } else if (errorRate > 0.05) {
          healthStatus = 'DEGRADED';
          issues.push({
            type: 'elevated_error_rate',
            severity: 'MEDIUM',
            description: `Error rate ${(errorRate * 100).toFixed(1)}% exceeds 5% threshold`,
            recommendation: 'Monitor for recurring patterns',
          });
        }

        if (capacityUsed > 0.90) {
          issues.push({
            type: 'buffer_near_full',
            severity: 'MEDIUM',
            description: `Log buffer at ${(capacityUsed * 100).toFixed(1)}% capacity`,
            recommendation: 'Oldest logs may be dropped soon',
          });
        }

        // Check for services not logging (if we know expected services)
        const activeServices = Object.keys(data.byService || {});
        if (activeServices.length === 0) {
          issues.push({
            type: 'no_logs',
            severity: 'LOW',
            description: 'No logs received',
            recommendation: 'Verify telemetry transport is configured in services',
          });
        }

        const enhancedData = {
          ...data,
          health: {
            status: healthStatus,
            errorRate,
            capacityUsed,
            issues: issues.length > 0 ? issues : null,
          },
        };

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(enhancedData, null, 2),
            },
          ],
        };
      }

      case 'analyze_errors': {
        const limit = args.limit || 50;
        const params = new URLSearchParams();
        params.append('level', 'error');
        params.append('limit', String(limit));

        const data = await fetchTelemetry(`/logs/query?${params}`);

        // Analyze error patterns
        const errorsByMessage = {};
        const errorsByService = {};
        const errorsBySource = {};
        const errorsWithDetails = [];

        data.logs.forEach(log => {
          // Count by message pattern (first 100 chars)
          const messageKey = log.message.substring(0, 100);
          errorsByMessage[messageKey] = (errorsByMessage[messageKey] || 0) + 1;

          // Count by service
          errorsByService[log.service] = (errorsByService[log.service] || 0) + 1;

          // Count by source
          if (log.source) {
            errorsBySource[log.source] = (errorsBySource[log.source] || 0) + 1;
          }

          // Store full error for recommendations
          errorsWithDetails.push({
            message: log.message,
            service: log.service,
            stack: log.stack,
            timestamp: log.timestamp,
            userId: log.userId,
            sessionId: log.sessionId,
          });
        });

        // Calculate severity
        const timeSpan = data.logs.length > 0
          ? new Date(data.logs[0].timestamp) - new Date(data.logs[data.logs.length - 1].timestamp)
          : 0;

        let severity = 'LOW';
        if (data.logs.length >= 10 && timeSpan < 60000) severity = 'CRITICAL';
        else if (data.logs.length >= 5 && timeSpan < 120000) severity = 'HIGH';
        else if (data.logs.length >= 3) severity = 'MEDIUM';

        // Detect patterns
        const patterns = [];
        if (data.logs.length >= 3 && timeSpan < 60000) {
          patterns.push({
            type: 'error_spike',
            description: `${data.logs.length} errors in ${Math.round(timeSpan/1000)}s`,
            severity: 'HIGH'
          });
        }

        const recurringErrors = Object.entries(errorsByMessage)
          .filter(([_, count]) => count >= 3)
          .map(([msg, count]) => ({ message: msg, count }));

        if (recurringErrors.length > 0) {
          patterns.push({
            type: 'recurring_errors',
            description: `${recurringErrors.length} error patterns recurring 3+ times`,
            errors: recurringErrors,
            severity: 'MEDIUM'
          });
        }

        // Generate recommendations for top errors
        const topErrors = Object.entries(errorsByMessage)
          .sort(([, a], [, b]) => b - a)
          .slice(0, 10)
          .map(([msg, count]) => {
            const firstError = errorsWithDetails.find(e => e.message.startsWith(msg));
            const recommendations = [];

            const lowerMsg = msg.toLowerCase();
            if (lowerMsg.includes('connection') || lowerMsg.includes('timeout')) {
              recommendations.push('Check database connection settings');
              recommendations.push(`Verify ${firstError?.service} service environment variables`);
            }
            if (lowerMsg.includes('401') || lowerMsg.includes('unauthorized')) {
              recommendations.push('Verify authentication tokens');
            }
            if (lowerMsg.includes('parse') || lowerMsg.includes('invalid')) {
              recommendations.push('Add input validation');
              recommendations.push('Check request payload schema');
            }

            return {
              message: msg,
              count,
              service: firstError?.service,
              userId: firstError?.userId,
              sessionId: firstError?.sessionId,
              stack: firstError?.stack?.split('\n').slice(0, 3).join('\n'),
              recommendations: recommendations.length > 0 ? recommendations : null,
            };
          });

        const analysis = {
          summary: {
            totalErrors: data.total,
            analyzedErrors: data.logs.length,
            severity,
            timeSpanMs: timeSpan,
          },
          timeRange: {
            oldest: data.logs[data.logs.length - 1]?.timestamp,
            newest: data.logs[0]?.timestamp,
          },
          patterns,
          topErrors,
          errorsByService,
          errorsBySource,
        };

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(analysis, null, 2),
            },
          ],
        };
      }

      case 'trace_session': {
        const { sessionId } = args;

        if (!sessionId) {
          throw new Error('sessionId is required');
        }

        const params = new URLSearchParams();
        params.append('sessionId', sessionId);
        params.append('limit', '1000');

        const data = await fetchTelemetry(`/logs/query?${params}`);

        // Add session summary
        const summary = {
          sessionId,
          totalEvents: data.total,
          timeRange: data.logs.length > 0 ? {
            start: data.logs[data.logs.length - 1]?.timestamp,
            end: data.logs[0]?.timestamp,
            durationMs: new Date(data.logs[0]?.timestamp) - new Date(data.logs[data.logs.length - 1]?.timestamp),
          } : null,
          servicesInvolved: [...new Set(data.logs.map(l => l.service))],
          userId: data.logs[0]?.userId || null,
          errorCount: data.logs.filter(l => l.level === 'error').length,
          errorRate: data.total > 0 ? (data.logs.filter(l => l.level === 'error').length / data.total) : 0,
          healthStatus: data.logs.filter(l => l.level === 'error').length > 0 ? 'DEGRADED' : 'HEALTHY',
        };

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ summary, ...data }, null, 2),
            },
          ],
        };
      }

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return {
      content: [
        {
          type: 'text',
          text: `Error: ${error.message}`,
        },
      ],
      isError: true,
    };
  }
});

/**
 * List available prompts
 */
server.setRequestHandler(ListPromptsRequestSchema, async () => {
  return {
    prompts: [
      {
        name: 'debug_user_session',
        description: 'Investigate a specific user session with guided workflow. Traces all logs for the session, identifies errors, and provides recommendations.',
        arguments: [
          {
            name: 'sessionId',
            description: 'Session ID to investigate (required)',
            required: true,
          },
        ],
      },
      {
        name: 'investigate_error_spike',
        description: 'Analyze recent error patterns, detect spikes, identify root causes, and suggest fixes. Automatically categorizes errors and provides actionable recommendations.',
        arguments: [],
      },
      {
        name: 'service_health_report',
        description: 'Generate comprehensive health report for all services including error rates, activity levels, and service status.',
        arguments: [],
      },
      {
        name: 'performance_analysis',
        description: 'Identify slow operations, bottlenecks, and performance issues across services.',
        arguments: [
          {
            name: 'service',
            description: 'Specific service to analyze (optional - analyzes all if not provided)',
            required: false,
          },
          {
            name: 'timeWindowHours',
            description: 'Time window in hours to analyze (default: 24)',
            required: false,
          },
        ],
      },
      {
        name: 'error_triage',
        description: 'Triage and prioritize errors by severity, frequency, and impact. Suggests which errors to fix first.',
        arguments: [
          {
            name: 'limit',
            description: 'Number of errors to analyze (default: 50)',
            required: false,
          },
        ],
      },
    ],
  };
});

/**
 * Get prompt content
 */
server.setRequestHandler(GetPromptRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    let messages = [];

    switch (name) {
      case 'debug_user_session': {
        const sessionId = args?.sessionId;
        if (!sessionId) {
          throw new Error('sessionId is required');
        }

        // Fetch session data
        const params = new URLSearchParams();
        params.append('sessionId', sessionId);
        params.append('limit', '1000');
        const data = await fetchTelemetry(`/logs/query?${params}`);

        const errorCount = data.logs.filter(l => l.level === 'error').length;
        const warnCount = data.logs.filter(l => l.level === 'warn').length;
        const services = [...new Set(data.logs.map(l => l.service))];

        messages = [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Debug session ${sessionId}:

**Session Summary:**
- Total events: ${data.total}
- Errors: ${errorCount}
- Warnings: ${warnCount}
- Services involved: ${services.join(', ')}
- User ID: ${data.logs[0]?.userId || 'unknown'}

**Full Session Log:**
${JSON.stringify(data.logs, null, 2)}

**Your Task:**
1. Analyze the session flow chronologically
2. Identify any errors or warnings and their root causes
3. Determine if this is a user error, service issue, or system problem
4. Provide specific recommendations to prevent this issue
5. Suggest what monitoring/logging could be improved`,
            },
          },
        ];
        break;
      }

      case 'investigate_error_spike': {
        // Fetch recent errors
        const params = new URLSearchParams();
        params.append('level', 'error');
        params.append('limit', '100');
        const data = await fetchTelemetry(`/logs/query?${params}`);

        // Analyze patterns
        const errorsByMessage = {};
        const errorsByService = {};
        data.logs.forEach(log => {
          const key = log.message.substring(0, 100);
          errorsByMessage[key] = (errorsByMessage[key] || 0) + 1;
          errorsByService[log.service] = (errorsByService[log.service] || 0) + 1;
        });

        const timeSpan = data.logs.length > 0
          ? new Date(data.logs[0].timestamp) - new Date(data.logs[data.logs.length - 1].timestamp)
          : 0;

        messages = [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Investigate error spike:

**Error Summary:**
- Total errors: ${data.total}
- Time span: ${Math.round(timeSpan / 1000 / 60)} minutes
- Rate: ${(data.total / (timeSpan / 1000 / 60)).toFixed(2)} errors/min
- Services affected: ${Object.keys(errorsByService).join(', ')}

**Error Distribution by Service:**
${JSON.stringify(errorsByService, null, 2)}

**Top Error Messages:**
${JSON.stringify(Object.entries(errorsByMessage).sort(([, a], [, b]) => b - a).slice(0, 10), null, 2)}

**Recent Errors (last 20):**
${JSON.stringify(data.logs.slice(0, 20), null, 2)}

**Your Task:**
1. Identify if this is a spike (unusual) or normal error rate
2. Categorize errors by type (network, auth, validation, logic, etc.)
3. Determine root cause for each category
4. Identify which service or component is the origin
5. Suggest immediate fixes and long-term improvements
6. Prioritize which errors to fix first based on impact`,
            },
          },
        ];
        break;
      }

      case 'service_health_report': {
        const stats = await fetchTelemetry('/stats');
        const errorCount = stats.byLevel?.error || 0;
        const warnCount = stats.byLevel?.warn || 0;
        const totalLogs = stats.totalLogs || 1;
        const errorRate = (errorCount / totalLogs);

        messages = [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Generate service health report:

**Overall System Health:**
- Total logs: ${totalLogs}
- Buffer capacity: ${stats.maxCapacity} (${((totalLogs / stats.maxCapacity) * 100).toFixed(1)}% used)
- Error rate: ${(errorRate * 100).toFixed(2)}%
- Warning rate: ${((warnCount / totalLogs) * 100).toFixed(2)}%

**Log Distribution by Service:**
${JSON.stringify(stats.byService, null, 2)}

**Log Distribution by Level:**
${JSON.stringify(stats.byLevel, null, 2)}

**Time Range:**
- Oldest log: ${stats.oldestLog}
- Newest log: ${stats.newestLog}

**Your Task:**
1. Assess overall system health (healthy, degraded, unhealthy)
2. Identify services with abnormal activity (too quiet or too noisy)
3. Flag any services with high error rates
4. Suggest which services need attention
5. Recommend monitoring improvements
6. Provide executive summary suitable for stakeholders`,
            },
          },
        ];
        break;
      }

      case 'performance_analysis': {
        const service = args?.service;
        const timeWindowHours = args?.timeWindowHours || 24;

        const params = new URLSearchParams();
        if (service) params.append('service', service);
        params.append('limit', '500');
        const data = await fetchTelemetry(`/logs/query?${params}`);

        // Filter to time window
        const cutoff = Date.now() - timeWindowHours * 60 * 60 * 1000;
        const recentLogs = data.logs.filter(log =>
          new Date(log.timestamp).getTime() > cutoff
        );

        // Look for performance-related keywords
        const slowLogs = recentLogs.filter(log =>
          log.message.toLowerCase().includes('slow') ||
          log.message.toLowerCase().includes('timeout') ||
          log.message.toLowerCase().includes('latency') ||
          (log.metadata?.latency_ms && log.metadata.latency_ms > 1000)
        );

        messages = [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Analyze performance${service ? ` for ${service}` : ''}:

**Analysis Window:** Last ${timeWindowHours} hours

**Log Summary:**
- Total logs: ${recentLogs.length}
- Potential slow operations: ${slowLogs.length}

**Slow Operation Logs:**
${JSON.stringify(slowLogs.slice(0, 20), null, 2)}

**Sample of Recent Activity:**
${JSON.stringify(recentLogs.slice(0, 50), null, 2)}

**Your Task:**
1. Identify slow operations and bottlenecks
2. Categorize performance issues (database, network, compute, etc.)
3. Measure impact (how many users affected)
4. Suggest optimizations for each identified bottleneck
5. Recommend performance monitoring improvements
6. Prioritize fixes by impact vs. effort`,
            },
          },
        ];
        break;
      }

      case 'error_triage': {
        const limit = args?.limit || 50;
        const params = new URLSearchParams();
        params.append('level', 'error');
        params.append('limit', String(limit));
        const data = await fetchTelemetry(`/logs/query?${params}`);

        // Group and count errors
        const errorsByMessage = {};
        const errorsByService = {};
        data.logs.forEach(log => {
          const key = log.message.substring(0, 100);
          if (!errorsByMessage[key]) {
            errorsByMessage[key] = {
              message: key,
              count: 0,
              services: new Set(),
              firstSeen: log.timestamp,
              lastSeen: log.timestamp,
              sample: log,
            };
          }
          errorsByMessage[key].count++;
          errorsByMessage[key].services.add(log.service);
          errorsByMessage[key].lastSeen = log.timestamp;

          errorsByService[log.service] = (errorsByService[log.service] || 0) + 1;
        });

        const errorList = Object.values(errorsByMessage).map(e => ({
          ...e,
          services: Array.from(e.services),
        }));

        messages = [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Triage and prioritize errors:

**Error Summary:**
- Total errors: ${data.total}
- Unique error types: ${errorList.length}
- Services affected: ${Object.keys(errorsByService).join(', ')}

**Error Breakdown:**
${JSON.stringify(errorList, null, 2)}

**Errors by Service:**
${JSON.stringify(errorsByService, null, 2)}

**Your Task:**
1. Prioritize errors by severity using these criteria:
   - Frequency (how often it occurs)
   - Impact (how many users affected)
   - Services affected (blast radius)
   - Recency (is it ongoing or old)
2. Categorize errors (critical, high, medium, low priority)
3. For each priority level, suggest:
   - Which error to fix first
   - Estimated impact of fixing it
   - Potential quick wins
4. Create a prioritized fix list with rationale
5. Identify any "noisy" errors that are masking real issues`,
            },
          },
        ];
        break;
      }

      default:
        throw new Error(`Unknown prompt: ${name}`);
    }

    return {
      description: `Prompt: ${name}`,
      messages,
    };
  } catch (error) {
    throw new Error(`Failed to get prompt ${name}: ${error.message}`);
  }
});

/**
 * Start the server
 */
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Telemetry MCP Server running on stdio');
}

main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
