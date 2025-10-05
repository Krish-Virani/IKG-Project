/**
 * Phase 1.3: Research Scope Definition
 * Defines boundaries and depth of research using Claude-3-Opus
 */

import axios from 'axios';
import { createModuleLogger } from '../utils/logger.js';
import config from '../config/index.js';

const logger = createModuleLogger('ScopeDefinition');

/**
 * Research scope definition class
 */
export class ScopeDefinition {
  constructor() {
    this.claudeClient = this.initializeClaudeClient();
    this.scopeTemplates = this.loadScopeTemplates();
    this.cache = new Map();
  }

  /**
   * Initialize Claude client via OpenRouter
   */
  initializeClaudeClient() {
    return axios.create({
      baseURL: config.endpoints.openrouter,
      headers: {
        'Authorization': `Bearer ${config.api.openrouter}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://ultimate-research-agent.com',
        'X-Title': 'Ultimate Research Agent'
      },
      timeout: config.system.requestTimeout
    });
  }

  /**
   * Load scope definition templates
   */
  loadScopeTemplates() {
    return {
      boundaryDefinition: `You are an expert research strategist specializing in scope definition and boundary setting.

Given a research query and its enhancement, define clear boundaries for the research:

REQUIRED OUTPUTS:
1. PRIMARY SCOPE: What MUST be included (core topics, essential questions)
2. SECONDARY SCOPE: What SHOULD be included if resources permit
3. TERTIARY SCOPE: Nice-to-have additions that add value
4. OUT OF SCOPE: What should explicitly NOT be included
5. EDGE CASES: Borderline topics that need careful consideration

CONSIDERATIONS:
- Resource constraints (time, API calls, processing)
- Query complexity and breadth
- User intent and priorities
- Practical feasibility
- Diminishing returns on expanded scope

Be specific and actionable. Each item should be clearly defined.`,

      depthAnalysis: `Analyze the appropriate depth level for each topic in this research:

DEPTH LEVELS:
- SURFACE (1-2 paragraphs): Basic overview, definitions, key facts
- MODERATE (3-5 paragraphs): Detailed explanation, multiple perspectives, examples
- DEEP (full section): Comprehensive analysis, extensive evidence, nuanced discussion
- EXPERT (multiple sections): Exhaustive coverage, primary sources, methodological details

FACTORS TO CONSIDER:
1. Relevance to main query
2. Complexity of topic
3. Available information quality
4. User sophistication level
5. Practical application needs
6. Time and resource constraints

Assign depth levels strategically to maximize value within constraints.`,

      priorityMatrix: `Create a priority matrix for research topics:

PRIORITY LEVELS:
- CRITICAL: Must have for query to be answered
- HIGH: Significantly enhances understanding
- MEDIUM: Adds valuable context
- LOW: Nice to have but not essential

SCORING CRITERIA:
1. Direct relevance (0-10)
2. User value (0-10)
3. Uniqueness (0-10)
4. Feasibility (0-10)
5. Time sensitivity (0-10)

Provide clear rationale for each priority assignment.`,

      resourceAllocation: `Recommend resource allocation for this research:

RESOURCES TO ALLOCATE:
1. Search queries (total budget: 50)
2. Source evaluations (total budget: 100)
3. Deep analysis calls (total budget: 20)
4. Synthesis iterations (total budget: 10)

ALLOCATION STRATEGY:
- Front-load critical topics
- Reserve buffer for unexpected findings
- Balance breadth vs depth
- Ensure cross-validation capacity
- Plan for iterative refinement

Provide specific numbers and rationale.`,

      interdependencyMapping: `Map the interdependencies between research topics:

DEPENDENCY TYPES:
1. PREREQUISITE: Must be understood first
2. COMPLEMENTARY: Better understood together
3. VALIDATING: Confirms or challenges findings
4. EXTENDING: Builds upon base knowledge
5. CONTEXTUAL: Provides background

ANALYSIS REQUIRED:
- Identify knowledge dependencies
- Suggest optimal research sequence
- Flag circular dependencies
- Note parallel research opportunities
- Highlight critical paths

Output as a dependency graph structure.`
    };
  }

  /**
   * Main scope definition method
   * @param {Object} enhancedQuery - The enhanced query from Phase 1.2
   * @returns {Object} Comprehensive scope definition
   */
  async defineScope(enhancedQuery) {
    logger.info('Starting scope definition', {
      objectives: enhancedQuery.researchObjectives.length,
      estimatedScope: enhancedQuery.estimatedScope.level
    });

    try {
      // Check cache
      const cacheKey = `scope_${enhancedQuery.original}`;
      if (this.cache.has(cacheKey)) {
        logger.info('Returning cached scope definition');
        return this.cache.get(cacheKey);
      }

      // Step 1: Define boundaries
      const boundaries = await this.defineBoundaries(enhancedQuery);

      // Step 2: Analyze depth requirements
      const depthMatrix = await this.analyzeDepth(enhancedQuery, boundaries);

      // Step 3: Create priority matrix
      const priorities = await this.createPriorityMatrix(enhancedQuery, boundaries);

      // Step 4: Allocate resources
      const resourcePlan = await this.allocateResources(enhancedQuery, priorities);

      // Step 5: Map interdependencies
      const dependencies = await this.mapInterdependencies(enhancedQuery, priorities);

      // Step 6: Generate research phases
      const phases = this.generateResearchPhases(priorities, dependencies);

      // Step 7: Define quality criteria
      const qualityCriteria = this.defineQualityCriteria(enhancedQuery);

      // Step 8: Create exclusion list
      const exclusions = this.createExclusionList(enhancedQuery, boundaries);

      // Compile scope definition
      const scopeDefinition = {
        boundaries: {
          primary: boundaries.primary,
          secondary: boundaries.secondary,
          tertiary: boundaries.tertiary,
          outOfScope: boundaries.outOfScope,
          edgeCases: boundaries.edgeCases
        },
        depthMatrix,
        priorities,
        resourceAllocation: resourcePlan,
        dependencies,
        researchPhases: phases,
        qualityCriteria,
        exclusions,
        estimatedMetrics: {
          totalTopics: boundaries.primary.length + boundaries.secondary.length,
          criticalTopics: priorities.filter(p => p.level === 'CRITICAL').length,
          estimatedQueries: resourcePlan.totalQueries,
          estimatedSources: resourcePlan.totalSources,
          estimatedDuration: resourcePlan.estimatedDuration
        },
        metadata: {
          definitionModel: config.models.claude,
          definitionTimestamp: new Date(),
          scopeVersion: '1.0.0'
        }
      };

      // Cache result
      this.cache.set(cacheKey, scopeDefinition);

      logger.info('Scope definition completed', {
        primaryTopics: boundaries.primary.length,
        totalQueries: resourcePlan.totalQueries,
        phases: phases.length
      });

      return scopeDefinition;
    } catch (error) {
      logger.error('Scope definition failed', { error: error.message });
      throw new Error(`Scope definition failed: ${error.message}`);
    }
  }

  /**
   * Define research boundaries
   */
  async defineBoundaries(enhancedQuery) {
    const prompt = `${this.scopeTemplates.boundaryDefinition}

ORIGINAL QUERY: "${enhancedQuery.original}"

ENHANCED QUERY: "${enhancedQuery.enhanced}"

RESEARCH OBJECTIVES:
${enhancedQuery.researchObjectives.map(obj => `- ${obj.description}`).join('\n')}

KEY CONCEPTS:
${JSON.stringify(enhancedQuery.conceptMap.core)}

Please provide a comprehensive boundary definition in JSON format:
{
  "primary": [{"topic": "", "description": "", "justification": ""}],
  "secondary": [{"topic": "", "description": "", "justification": ""}],
  "tertiary": [{"topic": "", "description": "", "justification": ""}],
  "outOfScope": [{"topic": "", "reason": ""}],
  "edgeCases": [{"topic": "", "consideration": "", "recommendation": ""}]
}`;

    try {
      const response = await this.claudeClient.post('/chat/completions', {
        model: 'anthropic/claude-3-opus',
        messages: [
          { role: 'user', content: prompt }
        ],
        temperature: 0.3, // Lower temperature for more consistent boundaries
        max_tokens: 2000
      });

      const content = response.data.choices[0].message.content;

      // Parse JSON from response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }

      // Fallback structure if parsing fails
      logger.warn('Boundary definition parsing failed, using fallback');
      return this.generateFallbackBoundaries(enhancedQuery);
    } catch (error) {
      logger.error('Claude API call failed for boundaries', { error: error.message });
      return this.generateFallbackBoundaries(enhancedQuery);
    }
  }

  /**
   * Analyze appropriate depth for each topic
   */
  async analyzeDepth(enhancedQuery, boundaries) {
    const allTopics = [
      ...boundaries.primary.map(t => ({ ...t, scope: 'primary' })),
      ...boundaries.secondary.map(t => ({ ...t, scope: 'secondary' })),
      ...boundaries.tertiary.map(t => ({ ...t, scope: 'tertiary' }))
    ];

    const prompt = `${this.scopeTemplates.depthAnalysis}

QUERY COMPLEXITY: ${enhancedQuery.estimatedScope.level}

TOPICS TO ANALYZE:
${allTopics.map(t => `- ${t.topic} (${t.scope} scope)`).join('\n')}

Assign appropriate depth levels and provide rationale. Return as JSON:
{
  "depthAssignments": [
    {
      "topic": "",
      "depth": "surface|moderate|deep|expert",
      "rationale": "",
      "estimatedParagraphs": 0,
      "keyPoints": []
    }
  ]
}`;

    try {
      const response = await this.claudeClient.post('/chat/completions', {
        model: 'anthropic/claude-3-opus',
        messages: [
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 1500
      });

      const content = response.data.choices[0].message.content;
      const jsonMatch = content.match(/\{[\s\S]*\}/);

      if (jsonMatch) {
        const result = JSON.parse(jsonMatch[0]);
        return result.depthAssignments;
      }

      // Fallback depth assignment
      return this.generateFallbackDepthMatrix(allTopics);
    } catch (error) {
      logger.error('Depth analysis failed', { error: error.message });
      return this.generateFallbackDepthMatrix(allTopics);
    }
  }

  /**
   * Create priority matrix for topics
   */
  async createPriorityMatrix(enhancedQuery, boundaries) {
    const allTopics = [
      ...boundaries.primary.map(t => ({ ...t, scope: 'primary' })),
      ...boundaries.secondary.map(t => ({ ...t, scope: 'secondary' }))
    ];

    const prompt = `${this.scopeTemplates.priorityMatrix}

MAIN OBJECTIVE: "${enhancedQuery.researchObjectives[0].description}"

TOPICS TO PRIORITIZE:
${allTopics.map(t => `- ${t.topic}: ${t.description}`).join('\n')}

Score each topic and assign priority. Return as JSON:
{
  "priorities": [
    {
      "topic": "",
      "level": "CRITICAL|HIGH|MEDIUM|LOW",
      "scores": {
        "relevance": 0,
        "userValue": 0,
        "uniqueness": 0,
        "feasibility": 0,
        "timeSensitivity": 0
      },
      "totalScore": 0,
      "rationale": ""
    }
  ]
}`;

    try {
      const response = await this.claudeClient.post('/chat/completions', {
        model: 'anthropic/claude-3-opus',
        messages: [
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 1500
      });

      const content = response.data.choices[0].message.content;
      const jsonMatch = content.match(/\{[\s\S]*\}/);

      if (jsonMatch) {
        const result = JSON.parse(jsonMatch[0]);
        return result.priorities.sort((a, b) => b.totalScore - a.totalScore);
      }

      return this.generateFallbackPriorities(allTopics);
    } catch (error) {
      logger.error('Priority matrix creation failed', { error: error.message });
      return this.generateFallbackPriorities(allTopics);
    }
  }

  /**
   * Allocate resources based on priorities
   */
  async allocateResources(enhancedQuery, priorities) {
    const criticalCount = priorities.filter(p => p.level === 'CRITICAL').length;
    const highCount = priorities.filter(p => p.level === 'HIGH').length;
    const mediumCount = priorities.filter(p => p.level === 'MEDIUM').length;

    const prompt = `${this.scopeTemplates.resourceAllocation}

PRIORITY BREAKDOWN:
- Critical topics: ${criticalCount}
- High priority: ${highCount}
- Medium priority: ${mediumCount}
- Total topics: ${priorities.length}

SCOPE LEVEL: ${enhancedQuery.estimatedScope.level}

Allocate resources optimally. Return as JSON:
{
  "queries": {
    "critical": 0,
    "high": 0,
    "medium": 0,
    "buffer": 0,
    "total": 0
  },
  "sources": {
    "critical": 0,
    "high": 0,
    "medium": 0,
    "validation": 0,
    "total": 0
  },
  "analysis": {
    "deep": 0,
    "standard": 0,
    "quick": 0,
    "total": 0
  },
  "estimatedDuration": "X minutes",
  "rationale": ""
}`;

    try {
      const response = await this.claudeClient.post('/chat/completions', {
        model: 'anthropic/claude-3-opus',
        messages: [
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 1000
      });

      const content = response.data.choices[0].message.content;
      const jsonMatch = content.match(/\{[\s\S]*\}/);

      if (jsonMatch) {
        const result = JSON.parse(jsonMatch[0]);
        return {
          ...result,
          totalQueries: result.queries.total,
          totalSources: result.sources.total,
          totalAnalysisCalls: result.analysis.total
        };
      }

      return this.generateFallbackResourcePlan(priorities);
    } catch (error) {
      logger.error('Resource allocation failed', { error: error.message });
      return this.generateFallbackResourcePlan(priorities);
    }
  }

  /**
   * Map interdependencies between topics
   */
  async mapInterdependencies(enhancedQuery, priorities) {
    const topicNames = priorities.map(p => p.topic);

    const prompt = `${this.scopeTemplates.interdependencyMapping}

TOPICS:
${topicNames.map((t, i) => `${i + 1}. ${t}`).join('\n')}

Map all dependencies. Return as JSON:
{
  "dependencies": [
    {
      "from": "topic name",
      "to": "topic name",
      "type": "prerequisite|complementary|validating|extending|contextual",
      "strength": "strong|moderate|weak",
      "description": ""
    }
  ],
  "researchSequence": ["ordered list of topics"],
  "parallelGroups": [["topics that can be researched together"]],
  "criticalPath": ["topics that must be done in sequence"]
}`;

    try {
      const response = await this.claudeClient.post('/chat/completions', {
        model: 'anthropic/claude-3-opus',
        messages: [
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 1500
      });

      const content = response.data.choices[0].message.content;
      const jsonMatch = content.match(/\{[\s\S]*\}/);

      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }

      return this.generateFallbackDependencies(topicNames);
    } catch (error) {
      logger.error('Dependency mapping failed', { error: error.message });
      return this.generateFallbackDependencies(topicNames);
    }
  }

  /**
   * Generate research phases based on priorities and dependencies
   */
  generateResearchPhases(priorities, dependencies) {
    const phases = [];

    // Phase 1: Critical prerequisites
    const criticalTopics = priorities
      .filter(p => p.level === 'CRITICAL')
      .map(p => p.topic);

    const phase1Topics = dependencies.criticalPath
      .filter(topic => criticalTopics.includes(topic))
      .slice(0, Math.ceil(criticalTopics.length / 2));

    if (phase1Topics.length > 0) {
      phases.push({
        id: 'PHASE_1',
        name: 'Foundation & Prerequisites',
        description: 'Establish fundamental understanding and gather essential data',
        topics: phase1Topics,
        objective: 'Build knowledge foundation',
        estimatedDuration: '2-3 minutes'
      });
    }

    // Phase 2: Core research
    const remainingCritical = criticalTopics
      .filter(t => !phase1Topics.includes(t));

    const highPriorityTopics = priorities
      .filter(p => p.level === 'HIGH')
      .map(p => p.topic)
      .slice(0, 5);

    phases.push({
      id: 'PHASE_2',
      name: 'Core Research & Analysis',
      description: 'Deep dive into primary research questions',
      topics: [...remainingCritical, ...highPriorityTopics],
      objective: 'Answer primary research questions',
      estimatedDuration: '3-4 minutes'
    });

    // Phase 3: Expansion and validation
    const mediumTopics = priorities
      .filter(p => p.level === 'MEDIUM')
      .map(p => p.topic)
      .slice(0, 5);

    if (mediumTopics.length > 0) {
      phases.push({
        id: 'PHASE_3',
        name: 'Expansion & Cross-Validation',
        description: 'Broaden perspective and validate findings',
        topics: mediumTopics,
        objective: 'Ensure comprehensive coverage',
        estimatedDuration: '2-3 minutes'
      });
    }

    // Phase 4: Synthesis
    phases.push({
      id: 'PHASE_4',
      name: 'Synthesis & Integration',
      description: 'Integrate findings and generate insights',
      topics: ['All topics'],
      objective: 'Create coherent narrative',
      estimatedDuration: '1-2 minutes'
    });

    return phases;
  }

  /**
   * Define quality criteria for the research
   */
  defineQualityCriteria(enhancedQuery) {
    return {
      sourceQuality: {
        minimumCredibilityScore: 7,
        requiredSourceTypes: ['academic', 'government', 'established media'],
        preferredDomains: ['.edu', '.gov', '.org'],
        minimumSourcesPerClaim: 2
      },
      contentQuality: {
        factAccuracy: 'All statistics must be sourced',
        currentness: 'Prefer sources from last 2 years',
        comprehensiveness: 'Cover at least 3 perspectives per topic',
        objectivity: 'Include contrarian views where relevant'
      },
      analysisQuality: {
        evidenceRequirement: 'Every conclusion must be evidence-based',
        logicalCoherence: 'Clear cause-effect relationships',
        uncertaintyAcknowledgment: 'Explicitly state confidence levels',
        biasControl: 'Acknowledge and mitigate identified biases'
      },
      outputQuality: {
        clarity: 'Graduate-level but accessible',
        structure: 'Logical flow with clear sections',
        citations: 'Every claim must be cited',
        visualizations: 'Include data visualizations where helpful'
      }
    };
  }

  /**
   * Create exclusion list
   */
  createExclusionList(enhancedQuery, boundaries) {
    const exclusions = {
      topics: boundaries.outOfScope.map(item => item.topic),
      sourceTypes: [],
      domains: [],
      contentTypes: [],
      temporalExclusions: [],
      geographicExclusions: []
    };

    // Add source type exclusions
    exclusions.sourceTypes = [
      'social media posts (unless from official accounts)',
      'personal blogs without credentials',
      'sites with domain authority < 30',
      'paywalled content without abstracts'
    ];

    // Add domain exclusions
    exclusions.domains = [
      'known misinformation sites',
      'content farms',
      'sites with excessive ads/popups'
    ];

    // Add content type exclusions
    exclusions.contentTypes = [
      'videos without transcripts',
      'podcasts without summaries',
      'images without context',
      'PDFs over 100 pages'
    ];

    // Add temporal exclusions if needed
    if (enhancedQuery.dataRequirements?.temporal?.length > 0) {
      exclusions.temporalExclusions.push('Content older than 5 years (unless historical context)');
    }

    return exclusions;
  }

  /**
   * Generate fallback boundaries if API fails
   */
  generateFallbackBoundaries(enhancedQuery) {
    return {
      primary: enhancedQuery.researchObjectives
        .filter(obj => obj.priority === 'critical' || obj.priority === 'high')
        .map(obj => ({
          topic: obj.description,
          description: obj.description,
          justification: 'Core research objective'
        })),
      secondary: enhancedQuery.researchObjectives
        .filter(obj => obj.priority === 'medium')
        .map(obj => ({
          topic: obj.description,
          description: obj.description,
          justification: 'Supporting objective'
        })),
      tertiary: [],
      outOfScope: [],
      edgeCases: []
    };
  }

  /**
   * Generate fallback depth matrix
   */
  generateFallbackDepthMatrix(topics) {
    return topics.map(topic => ({
      topic: topic.topic,
      depth: topic.scope === 'primary' ? 'deep' : topic.scope === 'secondary' ? 'moderate' : 'surface',
      rationale: `Based on ${topic.scope} scope classification`,
      estimatedParagraphs: topic.scope === 'primary' ? 5 : topic.scope === 'secondary' ? 3 : 1,
      keyPoints: []
    }));
  }

  /**
   * Generate fallback priorities
   */
  generateFallbackPriorities(topics) {
    return topics.map((topic, index) => ({
      topic: topic.topic,
      level: topic.scope === 'primary' ? 'CRITICAL' : 'HIGH',
      scores: {
        relevance: topic.scope === 'primary' ? 10 : 7,
        userValue: topic.scope === 'primary' ? 9 : 6,
        uniqueness: 5,
        feasibility: 8,
        timeSensitivity: 5
      },
      totalScore: topic.scope === 'primary' ? 37 : 31,
      rationale: `Based on ${topic.scope} scope`
    }));
  }

  /**
   * Generate fallback resource plan
   */
  generateFallbackResourcePlan(priorities) {
    const critical = priorities.filter(p => p.level === 'CRITICAL').length;
    const high = priorities.filter(p => p.level === 'HIGH').length;
    const medium = priorities.filter(p => p.level === 'MEDIUM').length;

    return {
      queries: {
        critical: critical * 5,
        high: high * 3,
        medium: medium * 2,
        buffer: 5,
        total: critical * 5 + high * 3 + medium * 2 + 5
      },
      sources: {
        critical: critical * 10,
        high: high * 6,
        medium: medium * 3,
        validation: 10,
        total: critical * 10 + high * 6 + medium * 3 + 10
      },
      analysis: {
        deep: critical,
        standard: high,
        quick: medium,
        total: critical + high + medium
      },
      totalQueries: critical * 5 + high * 3 + medium * 2 + 5,
      totalSources: critical * 10 + high * 6 + medium * 3 + 10,
      totalAnalysisCalls: critical + high + medium,
      estimatedDuration: `${Math.ceil((critical + high + medium) * 2)} minutes`,
      rationale: 'Resource allocation based on priority distribution'
    };
  }

  /**
   * Generate fallback dependencies
   */
  generateFallbackDependencies(topicNames) {
    return {
      dependencies: [],
      researchSequence: topicNames,
      parallelGroups: [topicNames.slice(0, Math.ceil(topicNames.length / 2))],
      criticalPath: topicNames.slice(0, 3)
    };
  }
}

export default ScopeDefinition;