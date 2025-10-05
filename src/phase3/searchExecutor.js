/**
 * PHASE 3.1: PARALLEL SEARCH EXECUTION
 * Brave Search API integration with intelligent batching and rate limiting
 */

import axios from 'axios';
import config from '../config/index.js';
import { createModuleLogger } from '../utils/logger.js';

const logger = createModuleLogger('SearchExecutor');

class SearchExecutor {
  constructor() {
    this.apiKey = config.api.braveSearch;
    this.baseUrl = 'https://api.search.brave.com/res/v1/web/search';
    this.maxResultsPerQuery = 6;
    this.batchSize = 3; // Rate limit management
    this.retryAttempts = 3;
    this.retryDelay = 1000; // 1 second initial delay
  }

  /**
   * Execute search queries in parallel with batching
   */
  async executeSearches(queries, options = {}) {
    const startTime = Date.now();

    logger.info('Starting parallel search execution', {
      totalQueries: queries.length,
      batchSize: this.batchSize
    });

    try {
      const results = [];

      // Process queries in batches to respect rate limits
      for (let i = 0; i < queries.length; i += this.batchSize) {
        const batch = queries.slice(i, i + this.batchSize);

        logger.info(`Processing batch ${Math.floor(i / this.batchSize) + 1}/${Math.ceil(queries.length / this.batchSize)}`, {
          batchQueries: batch.length
        });

        // Execute batch in parallel
        const batchPromises = batch.map(query =>
          this.executeSearch(query, options)
        );

        const batchResults = await Promise.allSettled(batchPromises);

        // Process results
        batchResults.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            results.push({
              query: batch[index],
              results: result.value,
              status: 'success'
            });
          } else {
            logger.error('Search failed for query', {
              query: batch[index].query,
              error: result.reason.message
            });
            results.push({
              query: batch[index],
              results: [],
              status: 'failed',
              error: result.reason.message
            });
          }
        });

        // Wait between batches to respect rate limits
        if (i + this.batchSize < queries.length) {
          await this.sleep(1000); // 1 second between batches
        }
      }

      const duration = Date.now() - startTime;
      const successfulSearches = results.filter(r => r.status === 'success').length;
      const totalResults = results.reduce((sum, r) => sum + r.results.length, 0);

      logger.info('Parallel search execution completed', {
        totalQueries: queries.length,
        successfulSearches,
        failedSearches: queries.length - successfulSearches,
        totalResults,
        duration
      });

      return {
        searches: results,
        statistics: {
          totalQueries: queries.length,
          successfulSearches,
          failedSearches: queries.length - successfulSearches,
          totalResults,
          averageResultsPerQuery: totalResults / successfulSearches,
          duration
        }
      };

    } catch (error) {
      logger.error('Parallel search execution failed', {
        error: error.message
      });
      throw new Error(`Parallel search execution failed: ${error.message}`);
    }
  }

  /**
   * Execute single search with retry logic
   */
  async executeSearch(queryObj, options = {}, attempt = 1) {
    try {
      const params = this.buildSearchParams(queryObj, options);

      const response = await axios.get(this.baseUrl, {
        headers: {
          'Accept': 'application/json',
          'Accept-Encoding': 'gzip',
          'X-Subscription-Token': this.apiKey
        },
        params,
        timeout: 10000 // 10 second timeout
      });

      const results = this.parseSearchResults(response.data, queryObj);

      const queryStr = this.getQueryString(queryObj);
      logger.info('Search executed successfully', {
        query: queryStr.substring(0, 50),
        resultsCount: results.length
      });

      return results;

    } catch (error) {
      if (attempt < this.retryAttempts) {
        const delay = this.retryDelay * Math.pow(2, attempt - 1);
        const queryStr = this.getQueryString(queryObj);
        logger.warn(`Search failed, retrying in ${delay}ms (attempt ${attempt}/${this.retryAttempts})`, {
          query: queryStr.substring(0, 50),
          error: error.message
        });

        await this.sleep(delay);
        return this.executeSearch(queryObj, options, attempt + 1);
      }

      const queryStr = this.getQueryString(queryObj);
      logger.error('Search failed after all retries', {
        query: queryStr,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Extract query string from query object (handles different structures)
   */
  getQueryString(queryObj) {
    if (typeof queryObj === 'string') {
      return queryObj;
    }
    return queryObj.optimized || queryObj.query || queryObj.original || String(queryObj);
  }

  /**
   * Build search parameters based on query object
   */
  buildSearchParams(queryObj, options) {
    const queryStr = this.getQueryString(queryObj);
    const params = {
      q: queryStr,
      count: this.maxResultsPerQuery
    };

    // Add temporal filters
    if (queryObj.temporal_focus === 'recent') {
      params.freshness = 'pw'; // Past week
    } else if (queryObj.temporal_focus === 'very_recent') {
      params.freshness = 'pd'; // Past day
    } else if (queryObj.temporal_focus === 'month') {
      params.freshness = 'pm'; // Past month
    } else if (queryObj.temporal_focus === 'year') {
      params.freshness = 'py'; // Past year
    }

    // Add country filter
    if (options.country) {
      params.country = options.country;
    } else {
      params.country = 'US';
    }

    // Add language
    params.search_lang = 'en';

    // Other parameters
    params.text_decorations = false;
    params.spellcheck = true;

    return params;
  }

  /**
   * Parse and structure search results
   */
  parseSearchResults(data, queryObj) {
    if (!data.web || !data.web.results) {
      return [];
    }

    const queryStr = this.getQueryString(queryObj);

    return data.web.results.map((result, index) => ({
      url: result.url,
      title: result.title || '',
      description: result.description || '',
      age: result.age || null,
      language: result.language || 'en',
      profile: result.profile || {},
      position: index + 1,
      query: queryStr,
      queryType: queryObj.type,
      queryPriority: queryObj.priority,
      expectedSourceType: queryObj.expected_source_type,
      rawMetadata: {
        page_age: result.page_age,
        page_fetched: result.page_fetched,
        family_friendly: result.family_friendly
      }
    }));
  }

  /**
   * Sleep utility for rate limiting
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get API usage statistics
   */
  getUsageStats() {
    return {
      apiProvider: 'Brave Search',
      maxResultsPerQuery: this.maxResultsPerQuery,
      batchSize: this.batchSize,
      retryAttempts: this.retryAttempts
    };
  }
}

export default SearchExecutor;
