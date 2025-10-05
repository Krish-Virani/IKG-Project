import { createModuleLogger } from '../utils/logger.js';

const logger = createModuleLogger('JSONExporter');

/**
 * JSON Exporter
 *
 * Generates complete_data.json with all structured data
 * - All Phase 3 data preserved
 * - Structured for programmatic access
 * - Metadata included
 */
class JSONExporter {
  constructor() {}

  async generate(dataPackage) {
    logger.info('Generating JSON export...');

    try {
      const jsonData = {
        metadata: {
          query: dataPackage.originalQuery,
          timestamp: new Date().toISOString(),
          total_sources: dataPackage.metrics.totalSources,
          total_facts: dataPackage.metrics.totalFacts,
          total_statistics: dataPackage.metrics.totalStatistics,
          total_quotes: dataPackage.metrics.totalQuotes,
          estimated_words: dataPackage.metrics.estimatedWords,
          phase_scores: dataPackage.phaseScores
        },

        enhanced_query: {
          original: dataPackage.originalQuery,
          enhanced: dataPackage.enhancedQuery,
          objectives: dataPackage.scope?.researchObjectives || [],
          perspectives: dataPackage.scope?.perspectives || []
        },

        search_strategy: {
          total_queries: dataPackage.generatedQueries.length,
          queries: dataPackage.generatedQueries.map(q => ({
            query: q.optimized || q.query || q,
            type: q.type || 'general',
            priority: q.priority || 5
          }))
        },

        sources: dataPackage.sources.map(source => ({
          id: source.id,
          title: source.title,
          url: source.url,
          type: source.type,
          tier: source.tier,
          quality_score: source.qualityScore,
          accessed: source.accessed,
          contributions: {
            facts: source.contributions.facts,
            statistics: source.contributions.statistics,
            quotes: source.contributions.quotes,
            total: source.contributions.facts + source.contributions.statistics + source.contributions.quotes
          },
          metadata: source.metadata || {}
        })),

        facts: dataPackage.facts.map(fact => ({
          id: fact.id,
          fact: fact.fact,
          confidence: fact.confidence,
          category: fact.category,
          source_id: fact.source,
          source_url: fact.sourceUrl
        })),

        statistics: dataPackage.statistics.map(stat => ({
          id: stat.id,
          value: stat.value,
          context: stat.context,
          date: stat.date || null,
          source_id: stat.source,
          source_url: stat.sourceUrl
        })),

        expert_quotes: dataPackage.quotes.map(quote => ({
          id: quote.id,
          quote: quote.quote,
          expert: quote.expert,
          affiliation: quote.affiliation || null,
          source_id: quote.source,
          source_url: quote.sourceUrl
        })),

        summaries: dataPackage.summaries.map((summary, index) => ({
          source_id: index + 1,
          url: summary.url,
          summary: summary.summary || '',
          metadata: summary.metadata || {},
          quality_score: summary.qualityScore || 0
        })),

        analysis: {
          facts_by_category: this.countByCategory(dataPackage.facts),
          facts_by_confidence: this.countByConfidence(dataPackage.facts),
          sources_by_tier: this.countByTier(dataPackage.sources),
          top_contributing_sources: this.getTopSources(dataPackage.sources, 5)
        }
      };

      logger.info('JSON export generated', {
        totalObjects: Object.keys(jsonData).length,
        sources: jsonData.sources.length,
        facts: jsonData.facts.length
      });

      return jsonData;

    } catch (error) {
      logger.error('Failed to generate JSON export', { error: error.message });
      throw error;
    }
  }

  countByCategory(facts) {
    const counts = {};
    facts.forEach(fact => {
      const category = fact.category || 'General';
      counts[category] = (counts[category] || 0) + 1;
    });
    return counts;
  }

  countByConfidence(facts) {
    const counts = { high: 0, medium: 0, low: 0 };
    facts.forEach(fact => {
      const confidence = fact.confidence || 'medium';
      counts[confidence] = (counts[confidence] || 0) + 1;
    });
    return counts;
  }

  countByTier(sources) {
    const counts = { tier1: 0, tier2: 0, tier3: 0 };
    sources.forEach(source => {
      if (source.tier === 1) counts.tier1++;
      else if (source.tier === 2) counts.tier2++;
      else counts.tier3++;
    });
    return counts;
  }

  getTopSources(sources, count) {
    return sources
      .map(source => ({
        id: source.id,
        url: source.url,
        total_contributions: source.contributions.facts + source.contributions.statistics + source.contributions.quotes,
        quality_score: source.qualityScore
      }))
      .sort((a, b) => b.total_contributions - a.total_contributions)
      .slice(0, count);
  }
}

export default JSONExporter;
