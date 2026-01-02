/**
 * Monumental Telemetry Server
 *
 * Centralized logging microservice that ingests logs from:
 * - Frontend applications (React, Next.js, Vue, etc.)
 * - Backend services (Express, Fastify, etc.)
 *
 * Key Features:
 * - High-volume log ingestion (POST /logs/ingest)
 * - Secure log querying (GET /logs/query) for MCP/debugging
 * - Failure isolation (service crashes don't affect logging)
 * - Winston integration (file + console + optional Google Cloud)
 * - Environment variable configuration
 */

import 'dotenv/config';
import express, { Request, Response } from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import { logger } from './logger';
import { IngestRequest, QueryParams, QueryResponse, LogEntry } from './types';
import { openApiSpec } from './openapi';

const app = express();

// Environment configuration
const PORT = parseInt(process.env.PORT || '8093', 10);
const MCP_SECRET = process.env.MCP_SECRET || 'dev-secret-change-in-production';
const MAX_RECENT_LOGS = parseInt(process.env.MAX_BUFFER_SIZE || '10000', 10);
const NODE_ENV = process.env.NODE_ENV || 'development';
const CORS_ORIGINS = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS.split(',')
  : '*';

// Middleware
app.use(cors({
  origin: CORS_ORIGINS,
  credentials: true,
}));
app.use(express.json({ limit: '5mb' })); // Allow large batches from frontend

// OpenAPI Documentation
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, {
  customSiteTitle: 'Monumental Telemetry API',
  customCss: '.swagger-ui .topbar { display: none }',
}));

// Root redirect to API docs
app.get('/', (req: Request, res: Response) => {
  res.redirect('/docs');
});

// In-memory buffer for recent logs (for quick queries)
// In production, consider replacing with Redis or a time-series DB
const recentLogs: LogEntry[] = [];

/**
 * POST /logs/ingest
 *
 * High-volume log ingestion endpoint.
 * Accepts batched logs from frontend and backend services.
 *
 * Body:
 * {
 *   logs: LogEntry[],
 *   service: string,
 *   deviceInfo?: DeviceInfo
 * }
 */
app.post('/logs/ingest', (req: Request, res: Response) => {
  try {
    const { logs, service, deviceInfo }: IngestRequest = req.body;

    if (!Array.isArray(logs) || logs.length === 0) {
      return res.status(400).json({ error: 'Invalid logs array' });
    }

    if (!service) {
      return res.status(400).json({ error: 'Service name required' });
    }

    // Process each log entry
    logs.forEach((logEntry) => {
      const enrichedLog: LogEntry = {
        ...logEntry,
        service: service,
        timestamp: logEntry.timestamp || new Date().toISOString(),
        metadata: {
          ...logEntry.metadata,
          deviceInfo,
          receivedAt: new Date().toISOString(),
        },
      };

      // Write to Winston (which handles Cloud Logging + files)
      logger.log({
        level: enrichedLog.level,
        message: enrichedLog.message,
        service: enrichedLog.service,
        source: enrichedLog.source,
        traceId: enrichedLog.traceId,
        userId: enrichedLog.userId,
        sessionId: enrichedLog.sessionId,
        stack: enrichedLog.stack,
        metadata: enrichedLog.metadata,
      });

      // Keep in memory for quick queries
      recentLogs.push(enrichedLog);
      if (recentLogs.length > MAX_RECENT_LOGS) {
        recentLogs.shift(); // Remove oldest
      }
    });

    logger.debug(`Ingested ${logs.length} logs from ${service}`);

    // Return 202 Accepted (fire-and-forget pattern)
    res.sendStatus(202);
  } catch (error) {
    logger.error('[Ingest] Error processing logs:', error);
    // Don't crash - return 500 but keep service running
    res.status(500).json({ error: 'Failed to process logs' });
  }
});

/**
 * GET /logs/query
 *
 * Secure log querying endpoint for MCP and debugging.
 * Requires MCP_SECRET header for authentication.
 *
 * Query Params:
 * - level: Filter by log level (info, warn, error, debug)
 * - service: Filter by service name
 * - limit: Max number of logs to return (default: 100)
 * - traceId: Filter by trace ID
 * - userId: Filter by user ID
 * - sessionId: Filter by session ID
 */
app.get('/logs/query', async (req: Request, res: Response) => {
  try {
    // Authentication check
    const secret = req.headers['x-mcp-secret'];
    if (secret !== MCP_SECRET) {
      logger.warn('[Query] Unauthorized access attempt');
      return res.status(403).json({ error: 'Forbidden: Invalid MCP secret' });
    }

    const {
      level,
      service,
      limit = '100',
      traceId,
      userId,
      sessionId,
    } = req.query as QueryParams;

    // Filter recent logs based on query params
    let filteredLogs = [...recentLogs];

    if (level) {
      filteredLogs = filteredLogs.filter((log) => log.level === level);
    }

    if (service) {
      filteredLogs = filteredLogs.filter((log) => log.service === service);
    }

    if (traceId) {
      filteredLogs = filteredLogs.filter((log) => log.traceId === traceId);
    }

    if (userId) {
      filteredLogs = filteredLogs.filter((log) => log.userId === userId);
    }

    if (sessionId) {
      filteredLogs = filteredLogs.filter((log) => log.sessionId === sessionId);
    }

    // Sort by timestamp (newest first)
    filteredLogs.sort((a, b) => {
      const timeA = new Date(a.timestamp).getTime();
      const timeB = new Date(b.timestamp).getTime();
      return timeB - timeA;
    });

    // Apply limit
    const limitNum = parseInt(limit as string, 10) || 100;
    const paginatedLogs = filteredLogs.slice(0, limitNum);

    const response: QueryResponse = {
      logs: paginatedLogs,
      total: filteredLogs.length,
      hasMore: filteredLogs.length > limitNum,
    };

    logger.debug(
      `[Query] Returned ${paginatedLogs.length}/${filteredLogs.length} logs`
    );

    res.json(response);
  } catch (error) {
    logger.error('[Query] Error querying logs:', error);
    res.status(500).json({ error: 'Failed to query logs' });
  }
});

/**
 * DELETE /logs/clear
 *
 * Clear all in-memory logs (admin nuke button).
 * Requires MCP_SECRET for authorization.
 */
app.delete('/logs/clear', (req: Request, res: Response) => {
  try {
    // Authentication check
    const secret = req.headers['x-mcp-secret'];
    if (secret !== MCP_SECRET) {
      logger.warn('[Clear] Unauthorized clear attempt');
      return res.status(403).json({ error: 'Forbidden: Invalid MCP secret' });
    }

    const clearedCount = recentLogs.length;
    recentLogs.length = 0; // Clear the array

    logger.info(`[Clear] Cleared ${clearedCount} logs from memory`);

    res.json({
      success: true,
      message: `Cleared ${clearedCount} logs`,
      clearedCount,
    });
  } catch (error) {
    logger.error('[Clear] Error clearing logs:', error);
    res.status(500).json({ error: 'Failed to clear logs' });
  }
});

/**
 * GET /health
 *
 * Health check endpoint
 */
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    service: 'monumental-telemetry',
    version: '1.0.0',
    uptime: process.uptime(),
    recentLogsCount: recentLogs.length,
    maxCapacity: MAX_RECENT_LOGS,
    environment: NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /stats
 *
 * Statistics endpoint for monitoring
 */
app.get('/stats', (req: Request, res: Response) => {
  // Count logs by service
  const serviceStats: Record<string, number> = {};
  recentLogs.forEach((log) => {
    const serviceName = log.service || 'unknown';
    serviceStats[serviceName] = (serviceStats[serviceName] || 0) + 1;
  });

  // Count logs by level
  const levelStats: Record<string, number> = {};
  recentLogs.forEach((log) => {
    levelStats[log.level] = (levelStats[log.level] || 0) + 1;
  });

  res.json({
    totalLogs: recentLogs.length,
    maxCapacity: MAX_RECENT_LOGS,
    byService: serviceStats,
    byLevel: levelStats,
    oldestLog: recentLogs[0]?.timestamp,
    newestLog: recentLogs[recentLogs.length - 1]?.timestamp,
  });
});

// Start server
app.listen(PORT, () => {
  logger.info(`📡 Monumental Telemetry Server listening on port ${PORT}`);
  logger.info(`   - API Docs: GET http://localhost:${PORT}/docs`);
  logger.info(`   - Ingestion: POST http://localhost:${PORT}/logs/ingest`);
  logger.info(`   - Query (MCP): GET http://localhost:${PORT}/logs/query`);
  logger.info(`   - Clear (Admin): DELETE http://localhost:${PORT}/logs/clear`);
  logger.info(`   - Health: GET http://localhost:${PORT}/health`);
  logger.info(`   - Stats: GET http://localhost:${PORT}/stats`);
  logger.info(`   - Environment: ${NODE_ENV}`);
  logger.info(`   - Buffer Size: ${MAX_RECENT_LOGS} logs`);
  logger.info(`   - CORS Origins: ${CORS_ORIGINS}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing Monumental Telemetry');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT signal received: closing Monumental Telemetry');
  process.exit(0);
});
