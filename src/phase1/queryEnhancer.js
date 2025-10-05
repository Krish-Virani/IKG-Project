/**
 * Phase 1.2: Query Enhancement & Expansion
 * Transforms basic queries into comprehensive research frameworks using AI
 */

import OpenAI from 'openai';
import { createModuleLogger } from '../utils/logger.js';
import config from '../config/index.js';

const logger = createModuleLogger('QueryEnhancer');

/**
 * Main query enhancement class
 */
export class QueryEnhancer {
  constructor() {
    this.openai = new OpenAI({
      apiKey: config.api.openai,
    });

    this.enhancementPrompts = this.loadEnhancementPrompts();
    this.cache = new Map(); // Simple in-memory cache
  }

  /**
   * Load system prompts for query enhancement
   */
  loadEnhancementPrompts() {
    return {
      mainEnhancement: `You are a world-class research strategist with expertise in query optimization and research methodology. Your task is to transform a user query into a comprehensive research framework.

INSTRUCTIONS:
1. Expand the query to capture ALL relevant dimensions and perspectives
2. Consider multiple stakeholder viewpoints
3. Identify implicit questions that aren't directly asked
4. Add temporal and geographical context where relevant
5. Include related concepts and adjacent fields
6. Consider both theoretical and practical aspects
7. Add measurement criteria for evaluating findings
8. Think about potential edge cases and exceptions
9. Consider historical context and future implications
10. Include both quantitative and qualitative aspects

OUTPUT REQUIREMENTS:
- Enhanced query should be 3-5x more detailed than the original
- Include specific sub-questions that need to be answered
- Identify key concepts that need to be researched
- Suggest success metrics for the research
- Note any potential biases to be aware of
- Recommend data sources and types of evidence needed`,

      perspectiveExpansion: `Given this research query, identify ALL relevant perspectives and stakeholders that should be considered:

1. PRIMARY STAKEHOLDERS: Who is directly affected?
2. SECONDARY STAKEHOLDERS: Who is indirectly impacted?
3. EXPERT PERSPECTIVES: Which fields of expertise are relevant?
4. GEOGRAPHIC PERSPECTIVES: How might this vary by region/culture?
5. TEMPORAL PERSPECTIVES: Historical vs current vs future views
6. INDUSTRY PERSPECTIVES: Which industries/sectors are involved?
7. ACADEMIC PERSPECTIVES: What disciplines study this?
8. CONTRARIAN PERSPECTIVES: What are the opposing views?
9. ETHICAL PERSPECTIVES: What are the moral/ethical considerations?
10. PRACTICAL PERSPECTIVES: Implementation and real-world application`,

      implicitQuestions: `Analyze this query and identify all the implicit questions that aren't directly asked but are essential for comprehensive understanding:

Consider:
- Underlying assumptions that need validation
- Prerequisites that need to be established
- Context that needs to be understood
- Relationships that need to be explored
- Consequences that need to be examined
- Alternatives that need to be considered
- Limitations that need to be acknowledged
- Success criteria that need to be defined`,

      conceptMapping: `Create a comprehensive concept map for this research query:

1. CORE CONCEPTS: Central ideas directly mentioned
2. RELATED CONCEPTS: Connected ideas in the same domain
3. ADJACENT FIELDS: Concepts from neighboring disciplines
4. FOUNDATIONAL CONCEPTS: Underlying principles and theories
5. EMERGING CONCEPTS: New and developing ideas
6. TECHNICAL TERMS: Specialized vocabulary to research
7. METHODOLOGICAL CONCEPTS: Research methods and approaches
8. MEASUREMENT CONCEPTS: Metrics, KPIs, and evaluation criteria`,
    };
  }

  /**
   * Main enhancement method
   * @param {Object} validatedQuery - The validated query from Phase 1.1
   * @returns {Object} Enhanced query with comprehensive framework
   */
  async enhance(validatedQuery) {
    logger.info('Starting query enhancement', {
      queryType: validatedQuery.type.primary,
      complexity: validatedQuery.complexity.level
    });

    try {
      // Check cache first
      const cacheKey = validatedQuery.fingerprint;
      if (this.cache.has(cacheKey)) {
        logger.info('Returning cached enhancement');
        return this.cache.get(cacheKey);
      }

      // Step 1: Main query enhancement
      const enhancedCore = await this.performCoreEnhancement(validatedQuery);

      // Step 2: Perspective expansion
      const perspectives = await this.expandPerspectives(validatedQuery);

      // Step 3: Identify implicit questions
      const implicitQuestions = await this.identifyImplicitQuestions(validatedQuery);

      // Step 4: Concept mapping
      const conceptMap = await this.mapConcepts(validatedQuery);

      // Step 5: Generate research objectives
      const objectives = await this.generateResearchObjectives(validatedQuery, enhancedCore);

      // Step 6: Define success metrics
      const metrics = await this.defineSuccessMetrics(validatedQuery, objectives);

      // Step 7: Identify data requirements
      const dataRequirements = await this.identifyDataRequirements(validatedQuery, enhancedCore);

      // Step 8: Generate research hypotheses (if applicable)
      const hypotheses = await this.generateHypotheses(validatedQuery);

      // Compile enhanced query object
      const enhancedQuery = {
        original: validatedQuery.raw,
        enhanced: enhancedCore.enhanced,
        researchObjectives: objectives,
        perspectives,
        implicitQuestions,
        conceptMap,
        successMetrics: metrics,
        dataRequirements,
        hypotheses,
        potentialBiases: enhancedCore.biases,
        recommendedMethodology: enhancedCore.methodology,
        estimatedScope: this.estimateScope(enhancedCore),
        metadata: {
          enhancementModel: config.models.gpt4,
          enhancementTimestamp: new Date(),
          enhancementVersion: '1.0.0',
          tokenUsage: enhancedCore.tokenUsage
        }
      };

      // Cache the result
      this.cache.set(cacheKey, enhancedQuery);

      logger.info('Query enhancement completed successfully', {
        objectives: objectives.length,
        perspectives: Object.keys(perspectives).length,
        concepts: Object.keys(conceptMap).length
      });

      return enhancedQuery;
    } catch (error) {
      logger.error('Query enhancement failed', { error: error.message });
      throw new Error(`Query enhancement failed: ${error.message}`);
    }
  }

  /**
   * Perform core query enhancement
   */
  async performCoreEnhancement(validatedQuery) {
    const startTime = Date.now();

    const systemPrompt = this.enhancementPrompts.mainEnhancement;

    const userPrompt = `Original Query: "${validatedQuery.raw}"

Query Type: ${validatedQuery.type.primary}
Complexity: ${validatedQuery.complexity.level}
Detected Entities: ${JSON.stringify(validatedQuery.entities)}
Constraints: ${JSON.stringify(validatedQuery.constraints)}

Please enhance this query according to the instructions. Return a JSON object with the following structure:
{
  "enhanced": "The comprehensively enhanced query (3-5 paragraphs)",
  "subQuestions": ["List of specific sub-questions to answer"],
  "keyConcepts": ["List of key concepts to research"],
  "biases": ["Potential biases to be aware of"],
  "methodology": "Recommended research methodology",
  "dataSources": ["Recommended types of data sources"],
  "evidenceTypes": ["Types of evidence needed"]
}`;

    try {
      const response = await this.openai.chat.completions.create({
        model: config.models.gpt4,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 2000,
        response_format: { type: "json_object" }
      });

      const result = JSON.parse(response.choices[0].message.content);

      // Add token usage tracking
      result.tokenUsage = {
        prompt: response.usage.prompt_tokens,
        completion: response.usage.completion_tokens,
        total: response.usage.total_tokens
      };

      const duration = Date.now() - startTime;
      logger.debug('Core enhancement completed', { duration, tokensUsed: result.tokenUsage.total });

      return result;
    } catch (error) {
      logger.error('Core enhancement API call failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Expand perspectives on the query
   */
  async expandPerspectives(validatedQuery) {
    const prompt = `${this.enhancementPrompts.perspectiveExpansion}

Query: "${validatedQuery.raw}"

Return a JSON object with perspectives organized by category.`;

    try {
      const response = await this.openai.chat.completions.create({
        model: config.models.gpt4,
        messages: [
          { role: 'user', content: prompt }
        ],
        temperature: 0.8,
        max_tokens: 1500,
        response_format: { type: "json_object" }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      logger.error('Perspective expansion failed', { error: error.message });
      // Return default structure if API fails
      return {
        primary: [],
        secondary: [],
        expert: [],
        geographic: [],
        temporal: [],
        industry: [],
        academic: [],
        contrarian: [],
        ethical: [],
        practical: []
      };
    }
  }

  /**
   * Identify implicit questions
   */
  async identifyImplicitQuestions(validatedQuery) {
    const prompt = `${this.enhancementPrompts.implicitQuestions}

Query: "${validatedQuery.raw}"

Return a JSON array of implicit questions, each with:
{
  "question": "The implicit question",
  "category": "assumptions|prerequisites|context|relationships|consequences|alternatives|limitations|criteria",
  "importance": "high|medium|low",
  "rationale": "Why this question matters"
}`;

    try {
      const response = await this.openai.chat.completions.create({
        model: config.models.gpt35, // Use GPT-3.5 for cost efficiency
        messages: [
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 1000,
        response_format: { type: "json_object" }
      });

      const result = JSON.parse(response.choices[0].message.content);
      return result.questions || result; // Handle different response structures
    } catch (error) {
      logger.error('Implicit question identification failed', { error: error.message });
      return [];
    }
  }

  /**
   * Create comprehensive concept map
   */
  async mapConcepts(validatedQuery) {
    const prompt = `${this.enhancementPrompts.conceptMapping}

Query: "${validatedQuery.raw}"
Existing entities: ${JSON.stringify(validatedQuery.entities)}

Return a JSON object with concepts organized by category, each concept having:
{
  "term": "The concept",
  "definition": "Brief definition",
  "relevance": "How it relates to the query",
  "priority": "high|medium|low"
}`;

    try {
      const response = await this.openai.chat.completions.create({
        model: config.models.gpt35,
        messages: [
          { role: 'user', content: prompt }
        ],
        temperature: 0.6,
        max_tokens: 1200,
        response_format: { type: "json_object" }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      logger.error('Concept mapping failed', { error: error.message });
      return {
        core: [],
        related: [],
        adjacent: [],
        foundational: [],
        emerging: [],
        technical: [],
        methodological: [],
        measurement: []
      };
    }
  }

  /**
   * Generate specific research objectives
   */
  async generateResearchObjectives(validatedQuery, enhancedCore) {
    const objectives = [];

    // Primary objective from the main query
    objectives.push({
      id: 'OBJ-001',
      type: 'primary',
      description: `Comprehensively answer: ${validatedQuery.raw}`,
      measurable: true,
      timebound: false,
      priority: 'critical'
    });

    // Add objectives from sub-questions
    if (enhancedCore.subQuestions) {
      enhancedCore.subQuestions.forEach((question, index) => {
        objectives.push({
          id: `OBJ-${String(index + 2).padStart(3, '0')}`,
          type: 'secondary',
          description: question,
          measurable: true,
          timebound: false,
          priority: index < 3 ? 'high' : 'medium'
        });
      });
    }

    // Add methodology objectives
    objectives.push({
      id: `OBJ-${String(objectives.length + 1).padStart(3, '0')}`,
      type: 'methodological',
      description: 'Validate findings through cross-reference and triangulation',
      measurable: true,
      timebound: false,
      priority: 'high'
    });

    // Add quality objectives
    objectives.push({
      id: `OBJ-${String(objectives.length + 1).padStart(3, '0')}`,
      type: 'quality',
      description: 'Ensure minimum 80% of data comes from authoritative sources',
      measurable: true,
      timebound: false,
      priority: 'high'
    });

    return objectives;
  }

  /**
   * Define success metrics for the research
   */
  async defineSuccessMetrics(validatedQuery, objectives) {
    const metrics = [
      {
        name: 'Objective Completion Rate',
        description: 'Percentage of research objectives fully addressed',
        target: 95,
        unit: 'percentage',
        category: 'completeness'
      },
      {
        name: 'Source Quality Score',
        description: 'Average credibility rating of sources used',
        target: 8,
        unit: 'score (1-10)',
        category: 'quality'
      },
      {
        name: 'Cross-Validation Rate',
        description: 'Percentage of key facts verified across multiple sources',
        target: 90,
        unit: 'percentage',
        category: 'accuracy'
      },
      {
        name: 'Coverage Breadth',
        description: 'Number of different perspectives included',
        target: 5,
        unit: 'count',
        category: 'comprehensiveness'
      },
      {
        name: 'Data Recency',
        description: 'Percentage of sources from last 2 years',
        target: 70,
        unit: 'percentage',
        category: 'relevance'
      }
    ];

    // Add query-type specific metrics
    if (validatedQuery.type.primary === 'comparison') {
      metrics.push({
        name: 'Comparison Dimensions',
        description: 'Number of criteria used for comparison',
        target: 10,
        unit: 'count',
        category: 'analysis_depth'
      });
    }

    if (validatedQuery.type.primary === 'predictive') {
      metrics.push({
        name: 'Confidence Intervals',
        description: 'Percentage of predictions with confidence ranges',
        target: 100,
        unit: 'percentage',
        category: 'reliability'
      });
    }

    return metrics;
  }

  /**
   * Identify data requirements
   */
  async identifyDataRequirements(validatedQuery, enhancedCore) {
    const requirements = {
      quantitative: [],
      qualitative: [],
      primary: [],
      secondary: [],
      temporal: [],
      geographic: []
    };

    // Quantitative data needs
    if (enhancedCore.evidenceTypes?.includes('statistics') ||
        enhancedCore.evidenceTypes?.includes('metrics')) {
      requirements.quantitative = [
        'Statistical datasets',
        'Numerical trends and patterns',
        'Performance metrics',
        'Comparative figures',
        'Growth rates and projections'
      ];
    }

    // Qualitative data needs
    if (enhancedCore.evidenceTypes?.includes('case studies') ||
        enhancedCore.evidenceTypes?.includes('expert opinions')) {
      requirements.qualitative = [
        'Expert interviews and opinions',
        'Case study analyses',
        'Observational data',
        'Narrative descriptions',
        'Experiential accounts'
      ];
    }

    // Primary source needs
    requirements.primary = [
      'Original research papers',
      'Official reports and documents',
      'Raw datasets',
      'Direct observations',
      'First-hand accounts'
    ];

    // Secondary source needs
    requirements.secondary = [
      'Literature reviews',
      'Meta-analyses',
      'News articles',
      'Industry reports',
      'Academic textbooks'
    ];

    // Temporal requirements
    if (validatedQuery.constraints.temporal.length > 0) {
      requirements.temporal = [
        'Historical data for trend analysis',
        'Current state assessments',
        'Future projections and forecasts',
        'Time-series data',
        'Longitudinal studies'
      ];
    }

    // Geographic requirements
    if (validatedQuery.constraints.geographic.length > 0) {
      requirements.geographic = [
        'Regional comparative data',
        'Location-specific information',
        'Cultural context data',
        'Demographic information',
        'Geospatial data'
      ];
    }

    return requirements;
  }

  /**
   * Generate research hypotheses if applicable
   */
  async generateHypotheses(validatedQuery) {
    // Only generate hypotheses for certain query types
    const hypothesisTypes = ['research', 'analysis', 'predictive', 'comparison'];

    if (!hypothesisTypes.includes(validatedQuery.type.primary)) {
      return [];
    }

    const prompt = `Based on this research query, generate 3-5 testable hypotheses:

Query: "${validatedQuery.raw}"
Type: ${validatedQuery.type.primary}

Each hypothesis should be:
1. Testable with available data
2. Specific and measurable
3. Relevant to the query
4. Falsifiable

Return as JSON array with structure:
{
  "hypothesis": "The hypothesis statement",
  "type": "null|alternative|directional",
  "testMethod": "How to test it",
  "expectedOutcome": "What we expect to find"
}`;

    try {
      const response = await this.openai.chat.completions.create({
        model: config.models.gpt35,
        messages: [
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 800,
        response_format: { type: "json_object" }
      });

      const result = JSON.parse(response.choices[0].message.content);
      return result.hypotheses || result;
    } catch (error) {
      logger.error('Hypothesis generation failed', { error: error.message });
      return [];
    }
  }

  /**
   * Estimate research scope
   */
  estimateScope(enhancedCore) {
    const factors = {
      subQuestions: enhancedCore.subQuestions?.length || 0,
      concepts: enhancedCore.keyConcepts?.length || 0,
      dataSources: enhancedCore.dataSources?.length || 0,
      evidenceTypes: enhancedCore.evidenceTypes?.length || 0
    };

    // Calculate scope score
    const scopeScore =
      factors.subQuestions * 2 +
      factors.concepts * 1.5 +
      factors.dataSources * 1 +
      factors.evidenceTypes * 1;

    let scope;
    if (scopeScore < 20) scope = 'narrow';
    else if (scopeScore < 40) scope = 'moderate';
    else if (scopeScore < 60) scope = 'broad';
    else scope = 'extensive';

    return {
      level: scope,
      score: scopeScore,
      factors,
      estimatedSearchQueries: Math.ceil(scopeScore * 1.5),
      estimatedSources: Math.ceil(scopeScore * 2),
      estimatedProcessingTime: `${Math.ceil(scopeScore / 10)} minutes`
    };
  }
}

export default QueryEnhancer;