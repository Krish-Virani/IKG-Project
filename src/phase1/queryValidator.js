/**
 * Phase 1.1: Query Intake & Validation
 * Validates and preprocesses user queries with comprehensive checks
 */

import { z } from 'zod';
import natural from 'natural';
import compromise from 'compromise';
import crypto from 'crypto';
import { createModuleLogger } from '../utils/logger.js';
import config from '../config/index.js';

const logger = createModuleLogger('QueryValidator');

// Query type definitions
export const QueryType = {
  RESEARCH: 'research',
  ANALYSIS: 'analysis',
  COMPARISON: 'comparison',
  HISTORICAL: 'historical',
  PREDICTIVE: 'predictive',
  EXPLORATORY: 'exploratory',
  FACTUAL: 'factual',
  OPINION: 'opinion',
};

// Query schema for validation
const querySchema = z.object({
  raw: z.string().min(config.queryValidation.minLength).max(config.queryValidation.maxLength),
  timestamp: z.date(),
  userId: z.string().nullable().optional(),
});

// Simple language detection (default to English)
const detectLanguage = (text) => {
  // Simple heuristic - check for non-English characters
  const hasNonLatin = /[^\x00-\x7F]/.test(text);
  const confidence = hasNonLatin ? 0.5 : 0.95;

  return [
    ['english', confidence],
    ['unknown', 1 - confidence]
  ];
};

/**
 * Main query validation class
 */
export class QueryValidator {
  constructor() {
    this.tokenizer = new natural.WordTokenizer();
    this.sentiment = new natural.SentimentAnalyzer('English', natural.PorterStemmer, 'afinn');
    this.tfidf = new natural.TfIdf();
  }

  /**
   * Validate and process incoming query
   * @param {string} rawQuery - The raw user input
   * @param {string} userId - Optional user identifier
   * @returns {Object} Validated query object with metadata
   */
  async validate(rawQuery, userId = null) {
    logger.info('Starting query validation', { queryLength: rawQuery.length });

    try {
      // Step 1: Basic validation
      const basicValidation = this.performBasicValidation(rawQuery, userId);

      // Step 2: Language detection and validation
      const languageInfo = this.detectLanguage(basicValidation.raw);

      // Step 3: Query type identification
      const queryType = this.identifyQueryType(basicValidation.raw);

      // Step 4: Extract constraints and metadata
      const constraints = this.extractConstraints(basicValidation.raw);

      // Step 5: Detect potential biases
      const biases = this.detectBiases(basicValidation.raw);

      // Step 6: Extract key entities and topics
      const entities = this.extractEntities(basicValidation.raw);

      // Step 7: Generate query fingerprint for caching
      const fingerprint = this.generateFingerprint(basicValidation.raw);

      // Step 8: Assess query complexity
      const complexity = this.assessComplexity(basicValidation.raw);

      // Compile validated query object
      const validatedQuery = {
        ...basicValidation,
        language: languageInfo,
        type: queryType,
        constraints,
        biases,
        entities,
        fingerprint,
        complexity,
        metadata: {
          validatedAt: new Date(),
          validatorVersion: '1.0.0',
          processingTime: null, // Will be set at the end
        }
      };

      // Calculate processing time
      const endTime = Date.now();
      validatedQuery.metadata.processingTime = endTime - basicValidation.timestamp.getTime();

      logger.info('Query validation completed successfully', {
        queryType,
        complexity: complexity.score,
        processingTime: validatedQuery.metadata.processingTime
      });

      return validatedQuery;
    } catch (error) {
      logger.error('Query validation failed', { error: error.message });
      throw new Error(`Query validation failed: ${error.message}`);
    }
  }

  /**
   * Perform basic structural validation
   */
  performBasicValidation(rawQuery, userId) {
    // Trim and clean the query
    const cleanedQuery = rawQuery.trim().replace(/\s+/g, ' ');

    // Validate against schema
    const validated = querySchema.parse({
      raw: cleanedQuery,
      timestamp: new Date(),
      userId
    });

    // Additional checks
    if (cleanedQuery.split(' ').length < 3) {
      throw new Error('Query too short. Please provide more context (minimum 3 words).');
    }

    // Check for SQL injection patterns
    const sqlInjectionPattern = /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|UNION|CREATE|ALTER)\b)/gi;
    if (sqlInjectionPattern.test(cleanedQuery)) {
      logger.warn('Potential SQL injection pattern detected', { query: cleanedQuery });
    }

    return validated;
  }

  /**
   * Detect and validate language
   */
  detectLanguage(query) {
    const languages = detectLanguage(query);
    const primaryLanguage = languages[0];

    // Check if English or needs translation
    const isEnglish = primaryLanguage[0] === 'english' && primaryLanguage[1] > 0.8;

    return {
      detected: primaryLanguage[0],
      confidence: primaryLanguage[1],
      isEnglish,
      requiresTranslation: !isEnglish,
      alternatives: languages.slice(1).map(l => ({ language: l[0], confidence: l[1] }))
    };
  }

  /**
   * Identify the type of query
   */
  identifyQueryType(query) {
    const lowerQuery = query.toLowerCase();
    const doc = compromise(query);

    // Check for different query patterns
    const patterns = {
      [QueryType.COMPARISON]: /\b(compare|versus|vs|difference between|better than|worse than)\b/i,
      [QueryType.HISTORICAL]: /\b(history|historical|evolution|timeline|development|past|previously)\b/i,
      [QueryType.PREDICTIVE]: /\b(predict|forecast|future|will|projection|trend|outlook|expectation)\b/i,
      [QueryType.ANALYSIS]: /\b(analyze|analysis|examine|investigate|study|assess|evaluate)\b/i,
      [QueryType.FACTUAL]: /\b(what is|define|explain|how does|fact|statistic|data)\b/i,
      [QueryType.OPINION]: /\b(opinion|think|believe|should|recommendation|best|worst)\b/i,
      [QueryType.RESEARCH]: /\b(research|study|paper|article|publication|literature)\b/i,
    };

    // Score each type
    const scores = {};
    for (const [type, pattern] of Object.entries(patterns)) {
      const matches = query.match(pattern);
      scores[type] = matches ? matches.length : 0;
    }

    // Find the highest scoring type
    let primaryType = QueryType.EXPLORATORY; // default
    let maxScore = 0;

    for (const [type, score] of Object.entries(scores)) {
      if (score > maxScore) {
        maxScore = score;
        primaryType = type;
      }
    }

    // Check for question words
    const hasQuestion = doc.has('#QuestionWord');

    return {
      primary: primaryType,
      secondary: Object.entries(scores)
        .filter(([type, score]) => score > 0 && type !== primaryType)
        .map(([type]) => type),
      isQuestion: hasQuestion,
      confidence: maxScore > 0 ? 'high' : 'medium'
    };
  }

  /**
   * Extract explicit constraints from query
   */
  extractConstraints(query) {
    const doc = compromise(query);
    const constraints = {
      temporal: [],
      geographic: [],
      domain: [],
      quantitative: [],
      excludes: []
    };

    // Temporal constraints
    const dates = doc.dates ? doc.dates().out('array') : [];
    const timePatterns = /\b(recent|latest|current|last \d+ (years|months|days)|since \d{4}|between \d{4} and \d{4}|20\d{2})\b/gi;
    const timeMatches = query.match(timePatterns);

    constraints.temporal = [
      ...dates,
      ...(timeMatches || [])
    ];

    // Geographic constraints
    const places = doc.places().out('array');
    const geoPatterns = /\b(global|worldwide|international|national|regional|local)\b/gi;
    const geoMatches = query.match(geoPatterns);

    constraints.geographic = [
      ...places,
      ...(geoMatches || [])
    ];

    // Domain constraints
    const domainPatterns = /\b(technology|healthcare|finance|education|environment|politics|science|business)\b/gi;
    const domainMatches = query.match(domainPatterns);
    constraints.domain = domainMatches || [];

    // Quantitative constraints
    const numbers = doc.values().out('array');
    const quantPatterns = /\b(top \d+|bottom \d+|at least|at most|minimum|maximum|between .* and)\b/gi;
    const quantMatches = query.match(quantPatterns);

    constraints.quantitative = [
      ...numbers,
      ...(quantMatches || [])
    ];

    // Exclusion patterns
    const excludePatterns = /\b(except|excluding|without|not including|avoid)\s+(\w+)/gi;
    let excludeMatch;
    while ((excludeMatch = excludePatterns.exec(query)) !== null) {
      constraints.excludes.push(excludeMatch[2]);
    }

    return constraints;
  }

  /**
   * Detect potential biases in the query
   */
  detectBiases(query) {
    const biases = [];
    const lowerQuery = query.toLowerCase();

    // Loaded language patterns
    const loadedPatterns = [
      { pattern: /\b(always|never|all|none|every|no one)\b/gi, type: 'absolute_language' },
      { pattern: /\b(obviously|clearly|undoubtedly|definitely|certainly)\b/gi, type: 'assumption_language' },
      { pattern: /\b(best|worst|greatest|terrible|amazing|horrible)\b/gi, type: 'emotional_language' },
      { pattern: /\b(should|must|need to|have to|ought to)\b/gi, type: 'prescriptive_language' },
    ];

    for (const { pattern, type } of loadedPatterns) {
      const matches = query.match(pattern);
      if (matches) {
        biases.push({
          type,
          indicators: matches,
          severity: matches.length > 2 ? 'high' : 'medium'
        });
      }
    }

    // Check sentiment
    const tokens = this.tokenizer.tokenize(query);
    const sentimentScore = this.sentiment.getSentiment(tokens);

    if (Math.abs(sentimentScore) > 0.5) {
      biases.push({
        type: 'sentiment_bias',
        indicators: [`Sentiment score: ${sentimentScore}`],
        severity: Math.abs(sentimentScore) > 0.8 ? 'high' : 'medium'
      });
    }

    // Leading question detection
    if (/\b(isn't it|don't you think|wouldn't you agree|surely)\b/gi.test(query)) {
      biases.push({
        type: 'leading_question',
        indicators: ['Query contains leading language'],
        severity: 'high'
      });
    }

    return biases;
  }

  /**
   * Extract named entities and key topics
   */
  extractEntities(query) {
    const doc = compromise(query);

    const entities = {
      people: doc.people ? doc.people().out('array') : [],
      organizations: doc.organizations ? doc.organizations().out('array') : [],
      places: doc.places ? doc.places().out('array') : [],
      dates: doc.dates ? doc.dates().out('array') : [],
      topics: doc.topics ? doc.topics().out('array') : [],
      acronyms: [],
      technicalTerms: [],
      keywords: []
    };

    // Extract acronyms
    const acronymPattern = /\b[A-Z]{2,}\b/g;
    entities.acronyms = query.match(acronymPattern) || [];

    // Extract technical terms (capitalized phrases)
    const techTermPattern = /\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g;
    entities.technicalTerms = query.match(techTermPattern) || [];

    // Extract keywords using TF-IDF
    this.tfidf.addDocument(query);
    const keywords = [];
    this.tfidf.listTerms(0).forEach(item => {
      if (item.tfidf > 0.1) {
        keywords.push({ term: item.term, score: item.tfidf });
      }
    });
    entities.keywords = keywords.slice(0, 10); // Top 10 keywords

    return entities;
  }

  /**
   * Generate a unique fingerprint for caching
   */
  generateFingerprint(query) {
    const normalizedQuery = query.toLowerCase().replace(/[^\w\s]/g, '').trim();
    return crypto.createHash('sha256').update(normalizedQuery).digest('hex');
  }

  /**
   * Assess query complexity
   */
  assessComplexity(query) {
    const doc = compromise(query);
    const tokens = this.tokenizer.tokenize(query);

    const factors = {
      wordCount: tokens.length,
      uniqueWords: new Set(tokens.map(t => t.toLowerCase())).size,
      sentenceCount: doc.sentences().length,
      averageWordLength: tokens.reduce((sum, word) => sum + word.length, 0) / tokens.length,
      hasMultipleConcepts: doc.topics().length > 2,
      hasTemporalConstraints: doc.dates ? doc.dates().length > 0 : false,
      hasComparison: /\b(compare|versus|vs|difference)\b/i.test(query),
      hasAnalysis: /\b(analyze|investigate|examine)\b/i.test(query),
    };

    // Calculate complexity score (0-10)
    let score = 0;
    if (factors.wordCount > 20) score += 2;
    if (factors.uniqueWords > 15) score += 2;
    if (factors.sentenceCount > 1) score += 1;
    if (factors.averageWordLength > 5) score += 1;
    if (factors.hasMultipleConcepts) score += 1;
    if (factors.hasTemporalConstraints) score += 1;
    if (factors.hasComparison) score += 1;
    if (factors.hasAnalysis) score += 1;

    score = Math.min(score, 10);

    return {
      score,
      level: score < 3 ? 'simple' : score < 6 ? 'moderate' : 'complex',
      factors
    };
  }
}

export default QueryValidator;