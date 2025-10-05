/**
 * Phase 2.1: Multi-Dimensional Query Decomposition
 * Generates 30-50 optimized search queries across multiple dimensions
 */

import OpenAI from 'openai';
import { createModuleLogger } from '../utils/logger.js';
import config from '../config/index.js';

const logger = createModuleLogger('QueryDecomposer');

// Query dimension types
export const QueryDimensions = {
  FACTUAL: 'factual',
  ANALYTICAL: 'analytical',
  CONTEXTUAL: 'contextual',
  EXPERT: 'expert',
  CONTRARIAN: 'contrarian'
};

// Source type mappings
export const SourceTypes = {
  ACADEMIC: 'academic',
  NEWS: 'news',
  DATA: 'data',
  OPINION: 'opinion',
  GOVERNMENT: 'government',
  INDUSTRY: 'industry'
};

/**
 * Query Decomposer Class
 * Breaks down enhanced queries into multiple search dimensions
 */
export class QueryDecomposer {
  constructor() {
    this.openai = new OpenAI({
      apiKey: config.api.openai,
    });
    this.cache = new Map();
  }

  /**
   * Main decomposition method
   * @param {Object} phase1Output - Complete Phase 1 output
   * @returns {Object} Decomposed search queries with metadata
   */
  async decompose(phase1Output) {
    const startTime = Date.now();

    logger.info('Starting query decomposition', {
      originalQuery: phase1Output.query.original,
      objectives: phase1Output.enhancement.objectives.length,
      scope: phase1Output.scope.estimatedMetrics?.totalTopics || 0
    });

    try {
      // Check cache
      const cacheKey = phase1Output.query.fingerprint;
      if (this.cache.has(cacheKey)) {
        logger.info('Returning cached decomposition');
        return this.cache.get(cacheKey);
      }

      // Step 1: Generate queries for each dimension
      const factualQueries = await this.generateFactualQueries(phase1Output);
      const analyticalQueries = await this.generateAnalyticalQueries(phase1Output);
      const contextualQueries = await this.generateContextualQueries(phase1Output);
      const expertQueries = await this.generateExpertQueries(phase1Output);
      const contrarianQueries = await this.generateContrarianQueries(phase1Output);

      // Step 2: Combine all queries
      const allQueries = [
        ...factualQueries,
        ...analyticalQueries,
        ...contextualQueries,
        ...expertQueries,
        ...contrarianQueries
      ];

      // Step 3: Score and prioritize queries
      const prioritizedQueries = this.prioritizeQueries(allQueries, phase1Output);

      // Step 4: Deduplicate and optimize
      const finalQueries = this.deduplicateQueries(prioritizedQueries);

      // Step 5: Ensure target count (30-50 queries)
      const targetedQueries = this.ensureTargetCount(finalQueries, phase1Output);

      // Compile decomposition result
      const decomposition = {
        originalQuery: phase1Output.query.original,
        searchQueries: targetedQueries,
        statistics: {
          total: targetedQueries.length,
          byDimension: {
            factual: targetedQueries.filter(q => q.type === QueryDimensions.FACTUAL).length,
            analytical: targetedQueries.filter(q => q.type === QueryDimensions.ANALYTICAL).length,
            contextual: targetedQueries.filter(q => q.type === QueryDimensions.CONTEXTUAL).length,
            expert: targetedQueries.filter(q => q.type === QueryDimensions.EXPERT).length,
            contrarian: targetedQueries.filter(q => q.type === QueryDimensions.CONTRARIAN).length
          },
          byPriority: {
            critical: targetedQueries.filter(q => q.priority >= 9).length,
            high: targetedQueries.filter(q => q.priority >= 7 && q.priority < 9).length,
            medium: targetedQueries.filter(q => q.priority >= 5 && q.priority < 7).length,
            low: targetedQueries.filter(q => q.priority < 5).length
          }
        },
        metadata: {
          decomposedAt: new Date(),
          model: config.models.gpt4,
          duration: Date.now() - startTime,
          version: '2.0.0'
        }
      };

      // Cache result
      this.cache.set(cacheKey, decomposition);

      logger.info('Query decomposition completed', {
        totalQueries: decomposition.statistics.total,
        duration: decomposition.metadata.duration
      });

      return decomposition;

    } catch (error) {
      logger.error('Query decomposition failed', { error: error.message });
      throw new Error(`Query decomposition failed: ${error.message}`);
    }
  }

  /**
   * Generate FACTUAL queries (30% target)
   */
  async generateFactualQueries(phase1Output) {
    const prompt = `Generate 12-15 FACTUAL search queries for comprehensive data gathering.

ORIGINAL QUERY: "${phase1Output.query.original}"

RESEARCH OBJECTIVES:
${phase1Output.enhancement.objectives.slice(0, 5).map(obj => `- ${obj.description}`).join('\n')}

PRIMARY TOPICS:
${phase1Output.scope.boundaries.primary.slice(0, 5).map(t => `- ${t.topic}`).join('\n')}

FACTUAL QUERY REQUIREMENTS:
1. Statistical data and metrics
2. Historical facts and timelines
3. Current state assessments
4. Definitions and specifications
5. Quantitative measurements
6. Official data sources

Return JSON array:
[{
  "query": "specific search query string",
  "type": "factual",
  "priority": 1-10,
  "expected_source_type": "data|academic|government",
  "temporal_focus": "recent|historical|all-time",
  "rationale": "why this query is important"
}]`;

    try {
      const response = await this.openai.chat.completions.create({
        model: config.models.gpt4,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens: 1500,
        response_format: { type: "json_object" }
      });

      const result = JSON.parse(response.choices[0].message.content);
      const queries = result.queries || result;

      return Array.isArray(queries) ? queries : Object.values(queries).flat();
    } catch (error) {
      logger.error('Factual query generation failed', { error: error.message });
      return this.generateFallbackQueries(phase1Output, QueryDimensions.FACTUAL, 12);
    }
  }

  /**
   * Generate ANALYTICAL queries (25% target)
   */
  async generateAnalyticalQueries(phase1Output) {
    const prompt = `Generate 10-12 ANALYTICAL search queries for deep analysis.

ORIGINAL QUERY: "${phase1Output.query.original}"

ENHANCED FRAMEWORK: "${phase1Output.enhancement.enhanced.substring(0, 500)}..."

ANALYTICAL QUERY REQUIREMENTS:
1. Cause-effect relationships
2. Trend analysis
3. Comparative studies
4. Pattern identification
5. Impact assessments
6. Correlation analysis

Return JSON array with same structure as before.`;

    try {
      const response = await this.openai.chat.completions.create({
        model: config.models.gpt4,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.8,
        max_tokens: 1500,
        response_format: { type: "json_object" }
      });

      const result = JSON.parse(response.choices[0].message.content);
      const queries = result.queries || result;

      return Array.isArray(queries) ? queries.map(q => ({ ...q, type: QueryDimensions.ANALYTICAL })) :
             Object.values(queries).flat().map(q => ({ ...q, type: QueryDimensions.ANALYTICAL }));
    } catch (error) {
      logger.error('Analytical query generation failed', { error: error.message });
      return this.generateFallbackQueries(phase1Output, QueryDimensions.ANALYTICAL, 10);
    }
  }

  /**
   * Generate CONTEXTUAL queries (20% target)
   */
  async generateContextualQueries(phase1Output) {
    const prompt = `Generate 8-10 CONTEXTUAL search queries for background understanding.

ORIGINAL QUERY: "${phase1Output.query.original}"

CONTEXTUAL QUERY REQUIREMENTS:
1. Background information
2. Historical development
3. Related fields and concepts
4. Geographic variations
5. Industry context
6. Cultural perspectives

Return JSON array with same structure.`;

    try {
      const response = await this.openai.chat.completions.create({
        model: config.models.gpt35, // Use GPT-3.5 for cost efficiency
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens: 1200,
        response_format: { type: "json_object" }
      });

      const result = JSON.parse(response.choices[0].message.content);
      const queries = result.queries || result;

      return Array.isArray(queries) ? queries.map(q => ({ ...q, type: QueryDimensions.CONTEXTUAL })) :
             Object.values(queries).flat().map(q => ({ ...q, type: QueryDimensions.CONTEXTUAL }));
    } catch (error) {
      logger.error('Contextual query generation failed', { error: error.message });
      return this.generateFallbackQueries(phase1Output, QueryDimensions.CONTEXTUAL, 8);
    }
  }

  /**
   * Generate EXPERT queries (15% target)
   */
  async generateExpertQueries(phase1Output) {
    const prompt = `Generate 6-8 EXPERT OPINION search queries.

ORIGINAL QUERY: "${phase1Output.query.original}"

EXPERT QUERY REQUIREMENTS:
1. Academic perspectives
2. Industry leader views
3. Research papers and studies
4. Expert interviews
5. Professional opinions
6. Case studies

Return JSON array with same structure.`;

    try {
      const response = await this.openai.chat.completions.create({
        model: config.models.gpt35,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens: 1000,
        response_format: { type: "json_object" }
      });

      const result = JSON.parse(response.choices[0].message.content);
      const queries = result.queries || result;

      return Array.isArray(queries) ? queries.map(q => ({ ...q, type: QueryDimensions.EXPERT })) :
             Object.values(queries).flat().map(q => ({ ...q, type: QueryDimensions.EXPERT }));
    } catch (error) {
      logger.error('Expert query generation failed', { error: error.message });
      return this.generateFallbackQueries(phase1Output, QueryDimensions.EXPERT, 6);
    }
  }

  /**
   * Generate CONTRARIAN queries (10% target)
   */
  async generateContrarianQueries(phase1Output) {
    const prompt = `Generate 4-6 CONTRARIAN search queries for balanced perspective.

ORIGINAL QUERY: "${phase1Output.query.original}"

CONTRARIAN QUERY REQUIREMENTS:
1. Opposing viewpoints
2. Criticisms and limitations
3. Failed attempts or negative results
4. Alternative theories
5. Skeptical analyses
6. Counterarguments

Return JSON array with same structure.`;

    try {
      const response = await this.openai.chat.completions.create({
        model: config.models.gpt35,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.8,
        max_tokens: 800,
        response_format: { type: "json_object" }
      });

      const result = JSON.parse(response.choices[0].message.content);
      const queries = result.queries || result;

      return Array.isArray(queries) ? queries.map(q => ({ ...q, type: QueryDimensions.CONTRARIAN })) :
             Object.values(queries).flat().map(q => ({ ...q, type: QueryDimensions.CONTRARIAN }));
    } catch (error) {
      logger.error('Contrarian query generation failed', { error: error.message });
      return this.generateFallbackQueries(phase1Output, QueryDimensions.CONTRARIAN, 4);
    }
  }

  /**
   * Prioritize queries based on Phase 1 priorities
   */
  prioritizeQueries(queries, phase1Output) {
    const scopePriorities = phase1Output.scope.priorities || [];

    return queries.map(query => {
      // Safety check for query.query
      if (!query || !query.query) {
        return query;
      }

      // Find matching topics from Phase 1 scope
      const matchingTopics = scopePriorities.filter(p =>
        query.query.toLowerCase().includes(p.topic.toLowerCase()) ||
        p.topic.toLowerCase().includes(query.query.toLowerCase())
      );

      // Adjust priority based on Phase 1 scope
      if (matchingTopics.length > 0) {
        const avgPriority = matchingTopics.reduce((sum, t) => {
          const priorityMap = { CRITICAL: 10, HIGH: 8, MEDIUM: 6, LOW: 4 };
          return sum + (priorityMap[t.level] || 5);
        }, 0) / matchingTopics.length;

        query.priority = Math.round((query.priority + avgPriority) / 2);
      }

      return query;
    });
  }

  /**
   * Remove duplicate and similar queries
   */
  deduplicateQueries(queries) {
    const unique = [];
    const seen = new Set();

    for (const query of queries) {
      // Safety check for query.query
      if (!query || !query.query) {
        continue;
      }

      const normalized = query.query.toLowerCase().replace(/[^\w\s]/g, '');
      const words = new Set(normalized.split(/\s+/));

      // Check for duplicates or very similar queries
      let isDuplicate = false;
      for (const seenQuery of seen) {
        const seenWords = new Set(seenQuery.split(/\s+/));
        const intersection = new Set([...words].filter(x => seenWords.has(x)));
        const similarity = intersection.size / Math.max(words.size, seenWords.size);

        if (similarity > 0.8) {
          isDuplicate = true;
          break;
        }
      }

      if (!isDuplicate) {
        unique.push(query);
        seen.add(normalized);
      }
    }

    return unique;
  }

  /**
   * Ensure we have 30-50 queries total
   */
  ensureTargetCount(queries, phase1Output) {
    const sorted = queries.sort((a, b) => b.priority - a.priority);

    if (sorted.length < 30) {
      // Add more queries if needed
      const additional = this.generateAdditionalQueries(phase1Output, 30 - sorted.length);
      return [...sorted, ...additional];
    } else if (sorted.length > 50) {
      // Trim to top 50
      return sorted.slice(0, 50);
    }

    return sorted;
  }

  /**
   * Generate additional queries if needed
   */
  generateAdditionalQueries(phase1Output, count) {
    const additional = [];
    const topics = phase1Output.scope.boundaries.primary;

    for (let i = 0; i < count && i < topics.length; i++) {
      additional.push({
        query: `${topics[i].topic} ${phase1Output.query.original}`,
        type: QueryDimensions.CONTEXTUAL,
        priority: 5,
        expected_source_type: SourceTypes.ACADEMIC,
        temporal_focus: 'recent',
        rationale: 'Additional query to reach target count'
      });
    }

    return additional;
  }

  /**
   * Generate fallback queries if API fails
   */
  generateFallbackQueries(phase1Output, type, count) {
    logger.warn(`Generating ${count} fallback queries for ${type}`);

    const fallbacks = [];
    const objectives = phase1Output.enhancement.objectives.slice(0, count);

    for (let i = 0; i < count; i++) {
      const obj = objectives[i] || objectives[0];
      const description = obj?.description || obj?.objective || obj || '';
      const priority = obj?.priority || 'medium';

      fallbacks.push({
        query: `${description} ${phase1Output.query.original}`.substring(0, 150),
        type,
        priority: priority === 'critical' ? 9 : priority === 'high' ? 7 : 5,
        expected_source_type: type === QueryDimensions.FACTUAL ? SourceTypes.DATA : SourceTypes.ACADEMIC,
        temporal_focus: 'recent',
        rationale: 'Fallback query generated from research objective'
      });
    }

    return fallbacks;
  }
}

export default QueryDecomposer;
