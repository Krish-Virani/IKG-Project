/**
 * Advanced logging system with multiple transports and formatting
 */

import winston from 'winston';
import chalk from 'chalk';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Custom log format for console output
const consoleFormat = winston.format.printf(({ level, message, timestamp, module, ...metadata }) => {
  let msg = `${timestamp} `;

  // Color-code based on level
  switch(level) {
    case 'error':
      msg += chalk.red.bold(`[ERROR]`);
      break;
    case 'warn':
      msg += chalk.yellow.bold(`[WARN]`);
      break;
    case 'info':
      msg += chalk.blue.bold(`[INFO]`);
      break;
    case 'debug':
      msg += chalk.gray.bold(`[DEBUG]`);
      break;
    default:
      msg += `[${level.toUpperCase()}]`;
  }

  if (module) {
    msg += chalk.cyan(` [${module}]`);
  }

  msg += ` ${message}`;

  // Add metadata if present
  if (Object.keys(metadata).length > 0) {
    msg += chalk.gray(`\n  Metadata: ${JSON.stringify(metadata, null, 2)}`);
  }

  return msg;
});

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.splat(),
    winston.format.json()
  ),
  transports: [
    // Console transport with colors
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        consoleFormat
      )
    }),
    // File transport for all logs
    new winston.transports.File({
      filename: path.join(__dirname, '../../logs/combined.log'),
      maxsize: 10485760, // 10MB
      maxFiles: 5,
    }),
    // Separate file for errors
    new winston.transports.File({
      filename: path.join(__dirname, '../../logs/error.log'),
      level: 'error',
      maxsize: 10485760, // 10MB
      maxFiles: 5,
    })
  ],
  // Handle exceptions and rejections
  exceptionHandlers: [
    new winston.transports.File({
      filename: path.join(__dirname, '../../logs/exceptions.log')
    })
  ],
  rejectionHandlers: [
    new winston.transports.File({
      filename: path.join(__dirname, '../../logs/rejections.log')
    })
  ]
});

// Create a child logger factory for modules
export const createModuleLogger = (moduleName) => {
  return {
    error: (message, metadata = {}) => logger.error(message, { module: moduleName, ...metadata }),
    warn: (message, metadata = {}) => logger.warn(message, { module: moduleName, ...metadata }),
    info: (message, metadata = {}) => logger.info(message, { module: moduleName, ...metadata }),
    debug: (message, metadata = {}) => logger.debug(message, { module: moduleName, ...metadata }),
  };
};

// Performance logging helper
export const logPerformance = async (operation, fn) => {
  const startTime = Date.now();
  const result = await fn();
  const duration = Date.now() - startTime;

  logger.info(`Performance: ${operation} completed`, {
    operation,
    duration: `${duration}ms`,
    timestamp: new Date().toISOString()
  });

  return result;
};

// API call logging helper
export const logApiCall = (service, endpoint, status, duration, error = null) => {
  const logData = {
    service,
    endpoint,
    status,
    duration: `${duration}ms`,
    timestamp: new Date().toISOString()
  };

  if (error) {
    logger.error(`API call failed: ${service}`, { ...logData, error: error.message });
  } else {
    logger.info(`API call successful: ${service}`, logData);
  }
};

export default logger;