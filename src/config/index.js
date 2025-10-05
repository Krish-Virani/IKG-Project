/**
 * Simple configuration module - directly using process.env
 */

import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const config = {
  // API Keys
  api: {
    openai: process.env.OPENAI_API_KEY,
    openrouter: process.env.OPENROUTER_API_KEY,
    braveSearch: process.env.BRAVE_SEARCH_API_KEY,
    jina: process.env.JINA_API_KEY,
  },

  // Model Configuration
  models: {
    gpt4: process.env.GPT4_MODEL || 'gpt-4o',
    gpt35: process.env.GPT35_MODEL || 'gpt-4o',
    claude: process.env.CLAUDE_MODEL || 'anthropic/claude-3-opus',
  },

  // API Endpoints
  endpoints: {
    openrouter: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
    braveSearch: process.env.BRAVE_SEARCH_URL || 'https://api.search.brave.com/res/v1/web/search',
    jinaReader: process.env.JINA_READER_URL || 'https://r.jina.ai',
  },

  // Rate Limits
  rateLimits: {
    openai: parseInt(process.env.OPENAI_RATE_LIMIT) || 10000,
    brave: parseInt(process.env.BRAVE_RATE_LIMIT) || 60,
    jina: parseInt(process.env.JINA_RATE_LIMIT) || 100,
    claude: parseInt(process.env.CLAUDE_RATE_LIMIT) || 50,
  },

  // Cache Configuration
  cache: {
    ttl: parseInt(process.env.CACHE_TTL) || 86400,
    checkPeriod: parseInt(process.env.CACHE_CHECK_PERIOD) || 600,
  },

  // System Settings
  system: {
    logLevel: process.env.LOG_LEVEL || 'info',
    maxRetries: parseInt(process.env.MAX_RETRIES) || 3,
    retryDelay: parseInt(process.env.RETRY_DELAY) || 1000,
    requestTimeout: parseInt(process.env.REQUEST_TIMEOUT) || 30000,
  },

  // Query Validation
  queryValidation: {
    minLength: parseInt(process.env.MIN_QUERY_LENGTH) || 10,
    maxLength: parseInt(process.env.MAX_QUERY_LENGTH) || 500,
  },

  // Processing Limits
  processing: {
    maxUrlsPerSearch: parseInt(process.env.MAX_URLS_PER_SEARCH) || 10,
    maxConcurrentRequests: parseInt(process.env.MAX_CONCURRENT_REQUESTS) || 5,
    maxTokenLimit: parseInt(process.env.MAX_TOKEN_LIMIT) || 4000,
  },
};

export default config;
