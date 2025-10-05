/**
 * PHASE 3 ORCHESTRATOR: INTELLIGENT DATA COLLECTION
 * Coordinates search execution, URL filtering, content extraction, and summarization
 */

import { v4 as uuidv4 } from 'uuid';
import SearchExecutor from './searchExecutor.js';
import URLFilter from './urlFilter.js';
import ContentExtractor from './contentExtractor.js';
import ContentSummarizer from './contentSummarizer.js';
import { createModuleLogger } from '../utils/logger.js';

const logger = createModuleLogger('Phase3Orchestrator');

class Phase3Orchestrator {
  constructor() {
    this.searchExecutor = new SearchExecutor();
    this.urlFilter = new URLFilter();
    this.contentExtractor = new ContentExtractor();
    this.contentSummarizer = new ContentSummarizer();
  }

  /**
   * Execute Phase 3: Intelligent Data Collection
   */
  async execute(phase2Output, phase1Output, options = {}) {
    const sessionId = uuidv4();
    const startTime = Date.now();

    logger.info('Starting Phase 3 execution', {
      sessionId,
      totalQueries: phase2Output.searchQueries.length,
      originalQuery: phase1Output.query.original
    });

    try {
      // Step 3.1: Parallel Search Execution
      logger.info('Executing Phase 3.1: Parallel Search Execution', { sessionId });
      const searchStartTime = Date.now();

      const searchResults = await this.searchExecutor.executeSearches(
        phase2Output.searchQueries,
        options.searchOptions || {}
      );

      logger.info('Performance: Parallel Search Execution completed', {
        operation: 'Parallel Search Execution',
        duration: `${Date.now() - searchStartTime}ms`
      });

      // Quality gate: Check search results
      if (searchResults.statistics.successfulSearches === 0) {
        throw new Error('No successful searches completed');
      }

      // Flatten all search results
      const allResults = searchResults.searches
        .filter(s => s.status === 'success')
        .flatMap(s => s.results);

      logger.info('Search execution completed', {
        totalResults: allResults.length,
        successfulSearches: searchResults.statistics.successfulSearches
      });

      // Step 3.2: Intelligent URL Filtering & Prioritization
      logger.info('Executing Phase 3.2: URL Filtering & Prioritization', { sessionId });
      const filterStartTime = Date.now();

      const filteredResults = this.urlFilter.filterAndPrioritize(allResults);

      logger.info('Performance: URL Filtering completed', {
        operation: 'URL Filtering',
        duration: `${Date.now() - filterStartTime}ms`
      });

      // Quality gate: Check filtered results
      if (filteredResults.results.length === 0) {
        throw new Error('No URLs passed filtering criteria');
      }

      logger.info('URL filtering completed', {
        filteredCount: filteredResults.results.length,
        tier1Count: filteredResults.statistics.byTier.tier1,
        tier2Count: filteredResults.statistics.byTier.tier2,
        tier3Count: filteredResults.statistics.byTier.tier3
      });

      // Select top URLs for extraction (limit based on options)
      const maxUrls = options.maxUrls || 30;
      const topUrls = filteredResults.results.slice(0, maxUrls);

      logger.info(`Selected top ${topUrls.length} URLs for extraction`);

      // Step 3.3: Content Extraction & Processing
      logger.info('Executing Phase 3.3: Content Extraction', { sessionId });
      const extractionStartTime = Date.now();

      const extractedContent = await this.contentExtractor.extractContent(topUrls);

      logger.info('Performance: Content Extraction completed', {
        operation: 'Content Extraction',
        duration: `${Date.now() - extractionStartTime}ms`
      });

      // Quality gate: Check extractions
      if (extractedContent.statistics.successfulExtractions === 0) {
        throw new Error('No content successfully extracted');
      }

      logger.info('Content extraction completed', {
        successfulExtractions: extractedContent.statistics.successfulExtractions,
        totalContentLength: extractedContent.statistics.totalContentLength
      });

      // Step 3.4: Incremental Summarization
      logger.info('Executing Phase 3.4: Incremental Summarization', { sessionId });
      const summarizationStartTime = Date.now();

      const successfulExtractions = extractedContent.extractions.filter(
        e => e.status === 'success'
      );

      const summaries = await this.contentSummarizer.summarizeContents(
        successfulExtractions,
        phase1Output
      );

      logger.info('Performance: Content Summarization completed', {
        operation: 'Content Summarization',
        duration: `${Date.now() - summarizationStartTime}ms`
      });

      logger.info('Content summarization completed', {
        successfulSummaries: summaries.statistics.successfulSummaries,
        totalKeyFacts: summaries.statistics.totalKeyFacts,
        totalStatistics: summaries.statistics.totalStatistics
      });

      // Calculate overall metrics
      const duration = Date.now() - startTime;
      const quality = this.calculatePhase3Quality(
        searchResults,
        filteredResults,
        extractedContent,
        summaries
      );

      const output = {
        searchResults: {
          searches: searchResults.searches,
          totalResults: allResults.length,
          statistics: searchResults.statistics
        },
        filteredResults: {
          results: filteredResults.results,
          statistics: filteredResults.statistics
        },
        extractedContent: {
          extractions: extractedContent.extractions,
          statistics: extractedContent.statistics
        },
        summaries: {
          summaries: summaries.summaries,
          statistics: summaries.statistics
        },
        metadata: {
          sessionId,
          phase: 'Phase 3: Intelligent Data Collection',
          originalQuery: phase1Output.query.original,
          timestamp: new Date().toISOString()
        }
      };

      logger.info('Phase 3 execution completed successfully', {
        sessionId,
        totalDuration: duration,
        qualityScore: quality.overall
      });

      return {
        output,
        quality,
        metrics: {
          duration,
          totalSearches: searchResults.statistics.totalQueries,
          successfulSearches: searchResults.statistics.successfulSearches,
          totalResults: allResults.length,
          filteredResults: filteredResults.results.length,
          extractedContent: extractedContent.statistics.successfulExtractions,
          summaries: summaries.statistics.successfulSummaries,
          totalKeyFacts: summaries.statistics.totalKeyFacts,
          totalStatistics: summaries.statistics.totalStatistics,
          totalQuotes: summaries.statistics.totalQuotes
        },
        sessionId
      };

    } catch (error) {
      logger.error('Phase 3 execution failed', {
        sessionId,
        error: error.message
      });
      throw new Error(`Phase 3 execution failed: ${error.message}`);
    }
  }

  /**
   * Calculate Phase 3 quality score
   */
  calculatePhase3Quality(searchResults, filteredResults, extractedContent, summaries) {
    let score = 0;

    // Search success rate (30 points)
    const searchSuccessRate = searchResults.statistics.successfulSearches / searchResults.statistics.totalQueries;
    score += Math.round(searchSuccessRate * 30);

    // Filter quality (20 points)
    const tier1Percentage = filteredResults.statistics.byTier.tier1 / filteredResults.results.length;
    const tier2Percentage = filteredResults.statistics.byTier.tier2 / filteredResults.results.length;
    const qualitySourcePercentage = tier1Percentage + tier2Percentage;
    score += Math.round(qualitySourcePercentage * 20);

    // Extraction success rate (20 points)
    const extractionSuccessRate = extractedContent.statistics.successfulExtractions / extractedContent.statistics.totalUrls;
    score += Math.round(extractionSuccessRate * 20);

    // Summarization quality (30 points)
    const summarizationSuccessRate = summaries.statistics.successfulSummaries / summaries.statistics.totalContents;
    score += Math.round(summarizationSuccessRate * 15);

    // Content richness (facts, stats, quotes)
    const avgKeyFactsPerSummary = summaries.statistics.totalKeyFacts / summaries.statistics.successfulSummaries;
    const avgStatsPerSummary = summaries.statistics.totalStatistics / summaries.statistics.successfulSummaries;

    if (avgKeyFactsPerSummary >= 5) score += 8;
    else if (avgKeyFactsPerSummary >= 3) score += 5;

    if (avgStatsPerSummary >= 3) score += 7;
    else if (avgStatsPerSummary >= 1) score += 4;

    return {
      overall: Math.min(score, 100),
      breakdown: {
        searchSuccess: Math.round(searchSuccessRate * 30),
        filterQuality: Math.round(qualitySourcePercentage * 20),
        extractionSuccess: Math.round(extractionSuccessRate * 20),
        summarizationQuality: Math.round(summarizationSuccessRate * 15) +
                              (avgKeyFactsPerSummary >= 5 ? 8 : avgKeyFactsPerSummary >= 3 ? 5 : 0) +
                              (avgStatsPerSummary >= 3 ? 7 : avgStatsPerSummary >= 1 ? 4 : 0)
      },
      metrics: {
        searchSuccessRate: Math.round(searchSuccessRate * 100),
        qualitySourcePercentage: Math.round(qualitySourcePercentage * 100),
        extractionSuccessRate: Math.round(extractionSuccessRate * 100),
        summarizationSuccessRate: Math.round(summarizationSuccessRate * 100),
        avgKeyFactsPerSummary: Math.round(avgKeyFactsPerSummary * 10) / 10,
        avgStatsPerSummary: Math.round(avgStatsPerSummary * 10) / 10
      }
    };
  }
}

export default Phase3Orchestrator;
