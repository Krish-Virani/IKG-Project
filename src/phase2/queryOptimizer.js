/**
 * Phase 2.2: Query Optimization for Search Engines
 * Optimizes queries with Boolean operators, site restrictions, and variations
 */

import { createModuleLogger } from '../utils/logger.js';

const logger = createModuleLogger('QueryOptimizer');

/**
 * Query Optimizer Class
 * Transforms decomposed queries into optimized search strings
 */
export class QueryOptimizer {
  constructor() {
    this.siteRestrictions = {
      academic: ['site:*.edu', 'site:*.ac.uk', 'site:scholar.google.com', 'site:researchgate.net'],
      government: ['site:*.gov', 'site:*.gov.uk', 'site:europa.eu'],
      news: ['site:reuters.com', 'site:ap.org', 'site:bbc.com', 'site:nytimes.com'],
      data: ['site:data.gov', 'site:worldbank.org', 'site:kaggle.com', 'site:statista.com'],
      industry: ['site:mckinsey.com', 'site:deloitte.com', 'site:gartner.com'],
      opinion: [] // No specific sites for general opinion
    };

    this.synonymExpansion = {
      'AI': ['artificial intelligence', 'machine learning', 'ML', 'neural networks'],
      'impact': ['effect', 'influence', 'consequence', 'implication'],
      'healthcare': ['medical', 'health', 'medicine', 'clinical'],
      'technology': ['tech', 'technological', 'digital'],
      'analysis': ['study', 'research', 'examination', 'investigation'],
      'data': ['statistics', 'metrics', 'numbers', 'figures'],
      'recent': ['latest', 'current', 'new', 'modern']
    };
  }

  /**
   * Main optimization method
   * @param {Array} decomposedQueries - Queries from decomposer
   * @returns {Array} Optimized search queries
   */
  optimize(decomposedQueries) {
    logger.info('Starting query optimization', {
      inputQueries: decomposedQueries.length
    });

    try {
      const optimized = decomposedQueries.map(query => {
        return {
          ...query,
          original: query.query,
          optimized: this.optimizeQuery(query),
          variations: this.createVariations(query),
          metadata: {
            optimizedAt: new Date(),
            variationCount: 0
          }
        };
      });

      // Update variation count
      optimized.forEach(q => {
        q.metadata.variationCount = q.variations.length;
      });

      logger.info('Query optimization completed', {
        outputQueries: optimized.length,
        totalVariations: optimized.reduce((sum, q) => sum + q.variations.length, 0)
      });

      return optimized;

    } catch (error) {
      logger.error('Query optimization failed', { error: error.message });
      throw new Error(`Query optimization failed: ${error.message}`);
    }
  }

  /**
   * Optimize a single query
   */
  optimizeQuery(query) {
    let optimized = query.query;

    // 1. Add Boolean operators for multi-word queries (disabled - too restrictive)
    // optimized = this.addBooleanOperators(optimized);

    // 2. Site restrictions DISABLED - causing 0 results with Brave Search
    // Brave Search doesn't support site:*.edu wildcards properly
    // Will filter by URL after getting results instead

    // 3. Temporal constraints DISABLED - too restrictive for Brave Search
    // Will filter by date after getting results instead

    // 4. Add exact phrase matching for key terms (disabled - too restrictive)
    // optimized = this.addPhraseMatching(optimized);

    // 5. Clean up and normalize
    optimized = this.cleanQuery(optimized);

    return optimized;
  }

  /**
   * Add Boolean operators (simplified - less aggressive)
   */
  addBooleanOperators(query) {
    // For queries with AND, OR, NOT already, leave them
    if (/\b(AND|OR|NOT)\b/.test(query)) {
      return query;
    }

    // Stop words to exclude from Boolean logic
    const stopWords = new Set([
      'what', 'are', 'the', 'is', 'how', 'do', 'does', 'can', 'will',
      'of', 'in', 'for', 'to', 'and', 'or', 'a', 'an', 'as', 'at',
      'by', 'from', 'on', 'with', 'this', 'that', 'these', 'those'
    ]);

    // Extract key terms (non-stop words)
    const words = query.split(' ').filter(word =>
      word.length > 2 && !stopWords.has(word.toLowerCase())
    );

    // Only add AND if we have 3+ key terms and it's a complex query
    if (words.length >= 5) {
      // Keep it simple - just return the query as-is for better results
      return query;
    }

    return query;
  }

  /**
   * Add phrase matching for important terms
   */
  addPhraseMatching(query) {
    // Identify technical terms or proper nouns (capitalized words)
    const technicalTermPattern = /\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+\b/g;
    const matches = query.match(technicalTermPattern);

    if (matches) {
      matches.forEach(match => {
        // Wrap in quotes for exact matching
        query = query.replace(match, `"${match}"`);
      });
    }

    return query;
  }

  /**
   * Create query variations
   */
  createVariations(query) {
    const variations = [];

    // 1. Synonym variations
    const synonymVar = this.createSynonymVariation(query.query);
    if (synonymVar !== query.query) {
      variations.push({
        query: synonymVar,
        type: 'synonym',
        purpose: 'Capture alternative terminology'
      });
    }

    // 2. Site-specific variations DISABLED - causing 0 results
    // Brave Search doesn't support site: filters properly
    // Will filter by URL domain after getting results instead

    // 3. Temporal variations DISABLED - too restrictive
    // Will filter by date after getting results instead

    // 4. Specificity variations (add or remove details)
    const specificVar = this.createSpecificVariation(query.query);
    if (specificVar) {
      variations.push({
        query: specificVar,
        type: 'specific',
        purpose: 'More targeted results'
      });
    }

    // Limit to top 5 variations
    return variations.slice(0, 5);
  }

  /**
   * Create synonym variation
   */
  createSynonymVariation(query) {
    let variation = query;

    // Replace known terms with synonyms
    Object.entries(this.synonymExpansion).forEach(([term, synonyms]) => {
      const regex = new RegExp(`\\b${term}\\b`, 'gi');
      if (regex.test(variation)) {
        // Use first synonym
        variation = variation.replace(regex, synonyms[0]);
      }
    });

    return variation;
  }

  /**
   * Create more specific variation
   */
  createSpecificVariation(query) {
    // Add specificity keywords
    const specificity = ['detailed', 'comprehensive', 'in-depth', 'analysis'];
    const randomSpecific = specificity[Math.floor(Math.random() * specificity.length)];

    return `${randomSpecific} ${query}`;
  }

  /**
   * Clean and normalize query
   */
  cleanQuery(query) {
    // Remove extra spaces
    query = query.replace(/\s+/g, ' ').trim();

    // Remove duplicate site restrictions
    query = query.replace(/(site:[^\s]+)\s+\1/g, '$1');

    // Remove duplicate time restrictions
    query = query.replace(/(after:\d{4})\s+\1/g, '$1');
    query = query.replace(/(before:\d{4})\s+\1/g, '$1');

    return query;
  }

  /**
   * Generate search engine specific versions
   */
  generateEngineSpecific(optimizedQueries) {
    return optimizedQueries.map(query => {
      return {
        ...query,
        engineVersions: {
          brave: this.optimizeForBrave(query.optimized),
          google: this.optimizeForGoogle(query.optimized),
          bing: this.optimizeForBing(query.optimized)
        }
      };
    });
  }

  /**
   * Optimize for Brave Search
   */
  optimizeForBrave(query) {
    // Brave supports standard Boolean operators
    return query;
  }

  /**
   * Optimize for Google
   */
  optimizeForGoogle(query) {
    // Google has specific advanced operators
    // Convert site:*.edu to site:edu (Google doesn't support wildcards)
    let googleQuery = query.replace(/site:\*\./g, 'site:');

    return googleQuery;
  }

  /**
   * Optimize for Bing
   */
  optimizeForBing(query) {
    // Bing has its own operator syntax
    // Similar to Google but with some differences
    return query;
  }

  /**
   * Add quality filters
   */
  addQualityFilters(queries) {
    return queries.map(query => {
      const filters = [];

      // Exclude low-quality sites
      filters.push('-site:pinterest.com');
      filters.push('-site:quora.com');
      filters.push('-site:reddit.com'); // Can be noisy

      // Add quality indicators based on source type
      if (query.expected_source_type === 'academic') {
        filters.push('pdf OR doi');
      }

      if (query.expected_source_type === 'data') {
        filters.push('dataset OR statistics OR data');
      }

      // Combine filters with query
      const filterString = filters.join(' ');
      return {
        ...query,
        optimized: `${query.optimized} ${filterString}`.trim()
      };
    });
  }

  /**
   * Validate optimized queries
   */
  validateQueries(queries) {
    return queries.map(query => {
      const validation = {
        isValid: true,
        issues: [],
        warnings: []
      };

      // Check query length
      if (query.optimized.length > 500) {
        validation.warnings.push('Query is very long, may be truncated by search engine');
      }

      if (query.optimized.length < 10) {
        validation.issues.push('Query is too short, may return too broad results');
        validation.isValid = false;
      }

      // Check for too many operators
      const operatorCount = (query.optimized.match(/\b(AND|OR|NOT|site:|after:|before:)\b/g) || []).length;
      if (operatorCount > 10) {
        validation.warnings.push('Too many operators, query may be overly complex');
      }

      // Check for balanced quotes
      const quoteCount = (query.optimized.match(/"/g) || []).length;
      if (quoteCount % 2 !== 0) {
        validation.issues.push('Unbalanced quotes in query');
        validation.isValid = false;
      }

      return {
        ...query,
        validation
      };
    });
  }
}

export default QueryOptimizer;
