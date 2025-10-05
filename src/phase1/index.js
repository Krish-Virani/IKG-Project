/**
 * Phase 1 Orchestrator
 * Coordinates all Phase 1 operations: Query Validation, Enhancement, and Scope Definition
 */

import { QueryValidator } from './queryValidator.js';
import { QueryEnhancer } from './queryEnhancer.js';
import { ScopeDefinition } from './scopeDefinition.js';
import { createModuleLogger, logPerformance } from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

const logger = createModuleLogger('Phase1Orchestrator');

/**
 * Phase 1 Orchestrator Class
 */
export class Phase1Orchestrator {
  constructor() {
    this.validator = new QueryValidator();
    this.enhancer = new QueryEnhancer();
    this.scopeDefiner = new ScopeDefinition();
    this.sessions = new Map(); // Track research sessions
  }

  /**
   * Execute complete Phase 1 pipeline
   * @param {string} rawQuery - The user's raw query
   * @param {Object} options - Additional options
   * @returns {Object} Complete Phase 1 output
   */
  async execute(rawQuery, options = {}) {
    const sessionId = uuidv4();
    const startTime = Date.now();

    logger.info('Starting Phase 1 execution', {
      sessionId,
      queryLength: rawQuery.length,
      options
    });

    try {
      // Initialize session tracking
      const session = {
        id: sessionId,
        startTime: new Date(),
        status: 'in_progress',
        currentStep: null,
        results: {},
        errors: [],
        metrics: {}
      };

      this.sessions.set(sessionId, session);

      // Step 1: Query Validation (Phase 1.1)
      session.currentStep = 'validation';
      logger.info('Executing Phase 1.1: Query Validation', { sessionId });

      const validatedQuery = await logPerformance(
        'Query Validation',
        () => this.validator.validate(rawQuery, options.userId)
      );

      session.results.validation = {
        success: true,
        output: validatedQuery,
        duration: Date.now() - startTime
      };

      // Quality gate: Check validation results
      this.performValidationQualityCheck(validatedQuery, session);

      // Step 2: Query Enhancement (Phase 1.2)
      session.currentStep = 'enhancement';
      logger.info('Executing Phase 1.2: Query Enhancement', { sessionId });

      const enhancementStart = Date.now();
      const enhancedQuery = await logPerformance(
        'Query Enhancement',
        () => this.enhancer.enhance(validatedQuery)
      );

      session.results.enhancement = {
        success: true,
        output: enhancedQuery,
        duration: Date.now() - enhancementStart
      };

      // Quality gate: Check enhancement results
      this.performEnhancementQualityCheck(enhancedQuery, session);

      // Step 3: Scope Definition (Phase 1.3)
      session.currentStep = 'scopeDefinition';
      logger.info('Executing Phase 1.3: Scope Definition', { sessionId });

      const scopeStart = Date.now();
      const scopeDefinition = await logPerformance(
        'Scope Definition',
        () => this.scopeDefiner.defineScope(enhancedQuery)
      );

      session.results.scopeDefinition = {
        success: true,
        output: scopeDefinition,
        duration: Date.now() - scopeStart
      };

      // Quality gate: Check scope definition results
      this.performScopeQualityCheck(scopeDefinition, session);

      // Step 4: Compile Phase 1 Output
      const phase1Output = this.compilePhase1Output(
        validatedQuery,
        enhancedQuery,
        scopeDefinition,
        session
      );

      // Step 5: Generate Phase 1 Report
      const report = this.generatePhase1Report(phase1Output);

      // Update session
      session.status = 'completed';
      session.endTime = new Date();
      session.totalDuration = Date.now() - startTime;
      session.results.finalOutput = phase1Output;
      session.results.report = report;

      // Log completion metrics
      logger.info('Phase 1 execution completed successfully', {
        sessionId,
        totalDuration: session.totalDuration,
        queryType: validatedQuery.type.primary,
        complexity: validatedQuery.complexity.level,
        estimatedQueries: scopeDefinition.resourceAllocation.totalQueries,
        phases: scopeDefinition.researchPhases.length
      });

      return {
        success: true,
        sessionId,
        output: phase1Output,
        report,
        metrics: {
          duration: session.totalDuration,
          steps: {
            validation: session.results.validation.duration,
            enhancement: session.results.enhancement.duration,
            scopeDefinition: session.results.scopeDefinition.duration
          },
          tokenUsage: enhancedQuery.metadata.tokenUsage,
          qualityScores: session.metrics.qualityScores
        }
      };

    } catch (error) {
      logger.error('Phase 1 execution failed', {
        sessionId,
        step: this.sessions.get(sessionId)?.currentStep,
        error: error.message
      });

      // Update session with error
      const session = this.sessions.get(sessionId);
      if (session) {
        session.status = 'failed';
        session.errors.push({
          step: session.currentStep,
          error: error.message,
          timestamp: new Date()
        });
      }

      throw new Error(`Phase 1 execution failed: ${error.message}`);
    }
  }

  /**
   * Perform quality check on validation results
   */
  performValidationQualityCheck(validatedQuery, session) {
    const issues = [];

    // Check language
    if (!validatedQuery.language.isEnglish && validatedQuery.language.confidence < 0.7) {
      issues.push({
        level: 'warning',
        message: 'Query language uncertain, may affect results'
      });
    }

    // Check for significant biases
    if (validatedQuery.biases.some(b => b.severity === 'high')) {
      issues.push({
        level: 'warning',
        message: 'High bias detected in query, results will account for this'
      });
    }

    // Check query complexity
    if (validatedQuery.complexity.score < 2) {
      issues.push({
        level: 'info',
        message: 'Simple query detected, considering expansion'
      });
    }

    session.metrics.validationQuality = {
      score: issues.length === 0 ? 100 : Math.max(60, 100 - (issues.length * 10)),
      issues
    };

    return issues.length === 0;
  }

  /**
   * Perform quality check on enhancement results
   */
  performEnhancementQualityCheck(enhancedQuery, session) {
    const issues = [];

    // Check enhancement effectiveness
    const expansionRatio = enhancedQuery.enhanced.length / enhancedQuery.original.length;
    if (expansionRatio < 2) {
      issues.push({
        level: 'warning',
        message: 'Limited query expansion achieved'
      });
    }

    // Check objectives
    if (enhancedQuery.researchObjectives.length < 3) {
      issues.push({
        level: 'warning',
        message: 'Few research objectives generated'
      });
    }

    // Check concept coverage
    if (Object.values(enhancedQuery.conceptMap).flat().length < 10) {
      issues.push({
        level: 'info',
        message: 'Limited concept mapping'
      });
    }

    session.metrics.enhancementQuality = {
      score: issues.length === 0 ? 100 : Math.max(70, 100 - (issues.length * 10)),
      expansionRatio,
      objectiveCount: enhancedQuery.researchObjectives.length,
      issues
    };

    return issues.length === 0;
  }

  /**
   * Perform quality check on scope definition
   */
  performScopeQualityCheck(scopeDefinition, session) {
    const issues = [];

    // Check boundary definition
    if (scopeDefinition.boundaries.primary.length === 0) {
      issues.push({
        level: 'error',
        message: 'No primary scope defined'
      });
    }

    // Check resource allocation
    if (scopeDefinition.resourceAllocation.totalQueries > 100) {
      issues.push({
        level: 'warning',
        message: 'High query count may exceed API limits'
      });
    }

    // Check phase definition
    if (scopeDefinition.researchPhases.length < 2) {
      issues.push({
        level: 'warning',
        message: 'Limited research phases defined'
      });
    }

    session.metrics.scopeQuality = {
      score: issues.length === 0 ? 100 : Math.max(70, 100 - (issues.length * 15)),
      primaryTopics: scopeDefinition.boundaries.primary.length,
      totalTopics: scopeDefinition.estimatedMetrics.totalTopics,
      issues
    };

    session.metrics.qualityScores = {
      validation: session.metrics.validationQuality.score,
      enhancement: session.metrics.enhancementQuality.score,
      scope: session.metrics.scopeQuality.score,
      overall: Math.round(
        (session.metrics.validationQuality.score +
         session.metrics.enhancementQuality.score +
         session.metrics.scopeQuality.score) / 3
      )
    };

    return issues.length === 0;
  }

  /**
   * Compile complete Phase 1 output
   */
  compilePhase1Output(validatedQuery, enhancedQuery, scopeDefinition, session) {
    return {
      sessionId: session.id,
      timestamp: new Date(),

      // Original query information
      query: {
        original: validatedQuery.raw,
        fingerprint: validatedQuery.fingerprint,
        type: validatedQuery.type,
        complexity: validatedQuery.complexity,
        language: validatedQuery.language
      },

      // Validation results
      validation: {
        entities: validatedQuery.entities,
        constraints: validatedQuery.constraints,
        biases: validatedQuery.biases
      },

      // Enhancement results
      enhancement: {
        enhanced: enhancedQuery.enhanced,
        objectives: enhancedQuery.researchObjectives,
        perspectives: enhancedQuery.perspectives,
        implicitQuestions: enhancedQuery.implicitQuestions,
        conceptMap: enhancedQuery.conceptMap,
        successMetrics: enhancedQuery.successMetrics,
        dataRequirements: enhancedQuery.dataRequirements,
        hypotheses: enhancedQuery.hypotheses
      },

      // Scope definition
      scope: {
        boundaries: scopeDefinition.boundaries,
        depthMatrix: scopeDefinition.depthMatrix,
        priorities: scopeDefinition.priorities,
        resourceAllocation: scopeDefinition.resourceAllocation,
        dependencies: scopeDefinition.dependencies,
        phases: scopeDefinition.researchPhases,
        qualityCriteria: scopeDefinition.qualityCriteria,
        exclusions: scopeDefinition.exclusions
      },

      // Execution plan for next phases
      executionPlan: {
        estimatedQueries: scopeDefinition.resourceAllocation.totalQueries,
        estimatedSources: scopeDefinition.resourceAllocation.totalSources,
        estimatedDuration: scopeDefinition.resourceAllocation.estimatedDuration,
        phases: scopeDefinition.researchPhases,
        nextPhase: 'Phase 2: Search Strategy Generation'
      },

      // Quality metrics
      quality: session.metrics.qualityScores,

      // Metadata
      metadata: {
        phase: 'Phase 1: Query Processing & Intelligence',
        version: '1.0.0',
        duration: session.totalDuration,
        models: {
          validation: 'Natural Language Processing',
          enhancement: enhancedQuery.metadata.enhancementModel,
          scope: scopeDefinition.metadata.definitionModel
        }
      }
    };
  }

  /**
   * Generate human-readable Phase 1 report
   */
  generatePhase1Report(output) {
    const report = [];

    report.push('# PHASE 1 EXECUTION REPORT');
    report.push('=' .repeat(50));
    report.push('');

    // Executive Summary
    report.push('## EXECUTIVE SUMMARY');
    report.push('-'.repeat(30));
    report.push(`Session ID: ${output.sessionId}`);
    report.push(`Timestamp: ${output.timestamp.toISOString()}`);
    report.push(`Original Query: "${output.query.original}"`);
    report.push(`Query Type: ${output.query.type.primary}`);
    report.push(`Complexity: ${output.query.complexity.level} (Score: ${output.query.complexity.score}/10)`);
    report.push(`Quality Score: ${output.quality.overall}/100`);
    report.push('');

    // Enhanced Query
    report.push('## ENHANCED QUERY');
    report.push('-'.repeat(30));
    report.push(output.enhancement.enhanced);
    report.push('');

    // Research Objectives
    report.push('## RESEARCH OBJECTIVES');
    report.push('-'.repeat(30));
    output.enhancement.objectives.forEach((obj, index) => {
      report.push(`${index + 1}. [${obj.priority.toUpperCase()}] ${obj.description}`);
    });
    report.push('');

    // Scope Definition
    report.push('## SCOPE DEFINITION');
    report.push('-'.repeat(30));
    report.push(`Primary Topics: ${output.scope.boundaries.primary.length}`);
    report.push(`Secondary Topics: ${output.scope.boundaries.secondary.length}`);
    report.push(`Out of Scope: ${output.scope.boundaries.outOfScope.length} items excluded`);
    report.push('');

    report.push('### Primary Research Areas:');
    output.scope.boundaries.primary.forEach((topic, index) => {
      report.push(`  ${index + 1}. ${topic.topic}`);
    });
    report.push('');

    // Resource Allocation
    report.push('## RESOURCE ALLOCATION');
    report.push('-'.repeat(30));
    report.push(`Total Search Queries: ${output.executionPlan.estimatedQueries}`);
    report.push(`Total Sources to Analyze: ${output.executionPlan.estimatedSources}`);
    report.push(`Estimated Duration: ${output.executionPlan.estimatedDuration}`);
    report.push('');

    // Research Phases
    report.push('## RESEARCH PHASES');
    report.push('-'.repeat(30));
    output.executionPlan.phases.forEach(phase => {
      report.push(`\n### ${phase.id}: ${phase.name}`);
      report.push(`Description: ${phase.description}`);
      report.push(`Topics: ${Array.isArray(phase.topics) ? phase.topics.join(', ') : phase.topics}`);
      report.push(`Duration: ${phase.estimatedDuration}`);
    });
    report.push('');

    // Key Insights
    report.push('## KEY INSIGHTS');
    report.push('-'.repeat(30));

    // Biases
    if (output.validation.biases.length > 0) {
      report.push('### Detected Biases:');
      output.validation.biases.forEach(bias => {
        report.push(`  - ${bias.type}: ${bias.severity} severity`);
      });
      report.push('');
    }

    // Implicit Questions
    if (output.enhancement.implicitQuestions.length > 0) {
      report.push('### Implicit Questions Identified:');
      output.enhancement.implicitQuestions
        .filter(q => q.importance === 'high')
        .slice(0, 5)
        .forEach(q => {
          report.push(`  - ${q.question}`);
        });
      report.push('');
    }

    // Success Metrics
    report.push('## SUCCESS METRICS');
    report.push('-'.repeat(30));
    output.enhancement.successMetrics.slice(0, 5).forEach(metric => {
      report.push(`- ${metric.name}: Target ${metric.target} ${metric.unit}`);
    });
    report.push('');

    // Quality Criteria
    report.push('## QUALITY CRITERIA');
    report.push('-'.repeat(30));
    report.push(`Minimum Source Credibility: ${output.scope.qualityCriteria.sourceQuality.minimumCredibilityScore}/10`);
    report.push(`Required Source Types: ${output.scope.qualityCriteria.sourceQuality.requiredSourceTypes.join(', ')}`);
    report.push(`Minimum Sources per Claim: ${output.scope.qualityCriteria.sourceQuality.minimumSourcesPerClaim}`);
    report.push('');

    // Next Steps
    report.push('## NEXT STEPS');
    report.push('-'.repeat(30));
    report.push(`Next Phase: ${output.executionPlan.nextPhase}`);
    report.push('Ready to proceed with search strategy generation');
    report.push('');

    // Footer
    report.push('-'.repeat(50));
    report.push(`Phase 1 Duration: ${output.metadata.duration}ms`);
    report.push(`Report Generated: ${new Date().toISOString()}`);

    return report.join('\n');
  }

  /**
   * Get session information
   */
  getSession(sessionId) {
    return this.sessions.get(sessionId);
  }

  /**
   * Clean up old sessions
   */
  cleanupSessions(maxAge = 3600000) { // 1 hour default
    const now = Date.now();
    for (const [sessionId, session] of this.sessions.entries()) {
      if (now - session.startTime.getTime() > maxAge) {
        this.sessions.delete(sessionId);
        logger.debug('Cleaned up old session', { sessionId });
      }
    }
  }
}

// Export main orchestrator and individual components
export { QueryValidator } from './queryValidator.js';
export { QueryEnhancer } from './queryEnhancer.js';
export { ScopeDefinition } from './scopeDefinition.js';

export default Phase1Orchestrator;