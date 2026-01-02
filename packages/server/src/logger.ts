/**
 * Monumental Telemetry Logger
 *
 * Winston configuration for the telemetry service itself.
 * Writes to Google Cloud Logging (optional) and local files with rotation.
 *
 * Environment Variables:
 * - LOG_LEVEL: debug | info | warn | error (default: info)
 * - ENABLE_FILE_LOGGING: Enable file logging with rotation (default: true)
 * - LOG_FILE_DIR: Directory for log files (default: ./logs)
 * - LOG_MAX_SIZE: Max size per log file in bytes (default: 5242880 = 5MB)
 * - LOG_MAX_FILES: Max number of log files to keep (default: 5)
 * - ENABLE_CLOUD_LOGGING: Enable Google Cloud Logging (default: false)
 * - GCP_PROJECT_ID: Google Cloud Project ID (required if ENABLE_CLOUD_LOGGING=true)
 * - GOOGLE_APPLICATION_CREDENTIALS: Path to service account key
 */

import winston from 'winston';
import { LoggingWinston } from '@google-cloud/logging-winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import path from 'path';
import fs from 'fs';

// Environment configuration
const NODE_ENV = process.env.NODE_ENV || 'development';
const LOG_LEVEL = process.env.LOG_LEVEL || 'info';
const ENABLE_FILE_LOGGING = process.env.ENABLE_FILE_LOGGING !== 'false';
const LOG_FILE_DIR = process.env.LOG_FILE_DIR || './logs';
const LOG_MAX_SIZE = parseInt(process.env.LOG_MAX_SIZE || '5242880', 10); // 5MB default
const LOG_MAX_FILES = parseInt(process.env.LOG_MAX_FILES || '5', 10);
const ENABLE_CLOUD_LOGGING = process.env.ENABLE_CLOUD_LOGGING === 'true';
const GCP_PROJECT_ID = process.env.GCP_PROJECT_ID;

// Create log directory if file logging is enabled
if (ENABLE_FILE_LOGGING) {
  const logDir = path.resolve(LOG_FILE_DIR);
  if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, { recursive: true });
  }
}

// Transports array
const transports: winston.transport[] = [];

// Console transport (always enabled)
transports.push(
  new winston.transports.Console({
    format: winston.format.combine(
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.colorize(),
      winston.format.printf(({ timestamp, level, message, service, ...meta }) => {
        const metaStr = Object.keys(meta).length ? JSON.stringify(meta) : '';
        const serviceTag = service ? `[${service}]` : '';
        return `${timestamp} ${level} ${serviceTag} ${message} ${metaStr}`;
      })
    ),
  })
);

// File transports (if enabled)
if (ENABLE_FILE_LOGGING) {
  // Error logs only
  transports.push(
    new DailyRotateFile({
      filename: path.join(LOG_FILE_DIR, 'error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: LOG_MAX_SIZE,
      maxFiles: LOG_MAX_FILES,
      zippedArchive: true,
    })
  );

  // Combined logs (all levels)
  transports.push(
    new DailyRotateFile({
      filename: path.join(LOG_FILE_DIR, 'combined-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: LOG_MAX_SIZE,
      maxFiles: LOG_MAX_FILES,
      zippedArchive: true,
    })
  );
}

// Google Cloud Logging transport (if enabled)
if (ENABLE_CLOUD_LOGGING) {
  if (!GCP_PROJECT_ID) {
    console.warn(
      '⚠️  ENABLE_CLOUD_LOGGING=true but GCP_PROJECT_ID not set. Skipping Google Cloud Logging.'
    );
  } else {
    try {
      const cloudLogging = new LoggingWinston({
        projectId: GCP_PROJECT_ID,
        keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS,
        logName: 'monumental-telemetry',
        serviceContext: {
          service: 'monumental-telemetry',
          version: '1.0.0',
        },
      });
      transports.push(cloudLogging);
      console.log(`✅ Google Cloud Logging enabled for project: ${GCP_PROJECT_ID}`);
    } catch (error) {
      console.error('❌ Failed to initialize Google Cloud Logging:', error);
    }
  }
}

// Create the logger
export const logger = winston.createLogger({
  level: LOG_LEVEL,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'monumental-telemetry' },
  transports,
});

// Handle uncaught exceptions (only if file logging enabled)
if (ENABLE_FILE_LOGGING) {
  logger.exceptions.handle(
    new DailyRotateFile({
      filename: path.join(LOG_FILE_DIR, 'exceptions-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: LOG_MAX_SIZE,
      maxFiles: LOG_MAX_FILES,
      zippedArchive: true,
    })
  );

  // Handle unhandled promise rejections
  logger.rejections.handle(
    new DailyRotateFile({
      filename: path.join(LOG_FILE_DIR, 'rejections-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxSize: LOG_MAX_SIZE,
      maxFiles: LOG_MAX_FILES,
      zippedArchive: true,
    })
  );
}

// Log configuration on startup
logger.info('📝 Logger initialized', {
  logLevel: LOG_LEVEL,
  environment: NODE_ENV,
  fileLogging: ENABLE_FILE_LOGGING,
  cloudLogging: ENABLE_CLOUD_LOGGING,
  logDirectory: ENABLE_FILE_LOGGING ? LOG_FILE_DIR : 'disabled',
});
