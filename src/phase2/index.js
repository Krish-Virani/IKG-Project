/**
 * Phase 2 Orchestrator
 * Coordinates Multi-Dimensional Query Decomposition and Optimization
 */

import { QueryDecomposer } from './queryDecomposer.js';
import { QueryOptimizer } from './queryOptimizer.js';
import { createModuleLogger, logPerformance } from '../utils/logger.js';
import { v4 as uuidv4 } from 'uuid';

const logger = createModuleLogger('Phase2Orchestrator');

/**
 * Phase 2 Orchestrator Class
 */
export class Phase2Orchestrator {
  constructor() {
    this.decomposer = new QueryDecomposer();
    this.optimizer = new QueryOptimizer();
    this.sessions = new Map();
  }

  /**
   * Execute complete Phase 2 pipeline
   * @param {Object} phase1Output - Complete Phase 1 output
   * @param {Object} options - Additional options
   * @returns {Object} Complete Phase 2 output
   */
  async execute(phase1Output, options = {}) {
    const sessionId = uuidv4();
    const startTime = Date.now();

    logger.info('Starting Phase 2 execution', {
      sessionId,
      originalQuery: phase1Output.query.original,
      phase1Objectives: phase1Output.enhancement.objectives.length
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

      // Step 1: Multi-Dimensional Query Decomposition (Phase 2.1)
      session.currentStep = 'decomposition';
      logger.info('Executing Phase 2.1: Query Decomposition', { sessionId });

      const decomposition = await logPerformance(
        'Query Decomposition',
        () => this.decomposer.decompose(phase1Output)
      );

      session.results.decomposition = {
        success: true,
        output: decomposition,
        duration: Date.now() - startTime
      };

      // Quality gate: Check decomposition results
      this.performDecompositionQualityCheck(decomposition, session);

      // Step 2: Query Optimization (Phase 2.2)
      session.currentStep = 'optimization';
      logger.info('Executing Phase 2.2: Query Optimization', { sessionId });

      const optimizationStart = Date.now();
      const optimizedQueries = await logPerformance(
        'Query Optimization',
        () => this.optimizer.optimize(decomposition.searchQueries)
      );

      session.results.optimization = {
        success: true,
        output: optimizedQueries,
        duration: Date.now() - optimizationStart
      };

      // Quality gate: Check optimization results
      this.performOptimizationQualityCheck(optimizedQueries, session);

      // Step 3: Add quality filters
      const filteredQueries = this.optimizer.addQualityFilters(optimizedQueries);

      // Step 4: Validate all queries
      const validatedQueries = this.optimizer.validateQueries(filteredQueries);

      // Step 5: Filter out invalid queries
      const finalQueries = validatedQueries.filter(q => q.validation.isValid);

      // Log warnings for invalid queries
      validatedQueries.filter(q => !q.validation.isValid).forEach(q => {
        logger.warn('Invalid query removed', {
          query: q.original,
          issues: q.validation.issues
        });
      });

      // Step 6: Compile Phase 2 Output
      const phase2Output = this.compilePhase2Output(
        phase1Output,
        decomposition,
        finalQueries,
        session
      );

      // Step 7: Generate Phase 2 Report
      const report = this.generatePhase2Report(phase2Output);

      // Update session
      session.status = 'completed';
      session.endTime = new Date();
      session.totalDuration = Date.now() - startTime;
      session.results.finalOutput = phase2Output;
      session.results.report = report;

      // Log completion metrics
      logger.info('Phase 2 execution completed successfully', {
        sessionId,
        totalDuration: session.totalDuration,
        totalQueries: phase2Output.statistics.finalQueryCount,
        validQueries: finalQueries.length,
        invalidQueries: validatedQueries.length - finalQueries.length
      });

      return {
        success: true,
        sessionId,
        output: phase2Output,
        report,
        metrics: {
          duration: session.totalDuration,
          steps: {
            decomposition: session.results.decomposition.duration,
            optimization: session.results.optimization.duration
          },
          qualityScores: session.metrics.qualityScores
        }
      };

    } catch (error) {
      logger.error('Phase 2 execution failed', {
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

      throw new Error(`Phase 2 execution failed: ${error.message}`);
    }
  }

  /**
   * Perform quality check on decomposition results
   */
  performDecompositionQualityCheck(decomposition, session) {
    const issues = [];

    // Check total query count
    if (decomposition.statistics.total < 30) {
      issues.push({
        level: 'warning',
        message: `Only ${decomposition.statistics.total} queries generated, target is 30-50`
      });
    }

    if (decomposition.statistics.total > 50) {
      issues.push({
        level: 'info',
        message: `${decomposition.statistics.total} queries generated, will be trimmed to 50`
      });
    }

    // Check dimension distribution
    const { byDimension } = decomposition.statistics;
    const total = decomposition.statistics.total;

    // Factual should be ~30%
    const factualPct = (byDimension.factual / total) * 100;
    if (factualPct < 20 || factualPct > 40) {
      issues.push({
        level: 'warning',
        message: `Factual queries at ${factualPct.toFixed(1)}%, target is 30%`
      });
    }

    session.metrics.decompositionQuality = {
      score: issues.length === 0 ? 100 : Math.max(70, 100 - (issues.length * 10)),
      queryCount: total,
      distribution: byDimension,
      issues
    };

    return issues.length === 0;
  }

  /**
   * Perform quality check on optimization results
   */
  performOptimizationQualityCheck(optimizedQueries, session) {
    const issues = [];

    // Check that all queries have optimized versions
    const unoptimized = optimizedQueries.filter(q => !q.optimized || q.optimized === q.original);
    if (unoptimized.length > optimizedQueries.length * 0.2) {
      issues.push({
        level: 'warning',
        message: `${unoptimized.length} queries not optimized`
      });
    }

    // Check variation count
    const avgVariations = optimizedQueries.reduce((sum, q) => sum + (q.variations?.length || 0), 0) / optimizedQueries.length;
    if (avgVariations < 2) {
      issues.push({
        level: 'info',
        message: 'Low variation count per query'
      });
    }

    session.metrics.optimizationQuality = {
      score: issues.length === 0 ? 100 : Math.max(80, 100 - (issues.length * 10)),
      optimizedCount: optimizedQueries.length - unoptimized.length,
      averageVariations: avgVariations.toFixed(2),
      issues
    };

    session.metrics.qualityScores = {
      decomposition: session.metrics.decompositionQuality.score,
      optimization: session.metrics.optimizationQuality.score,
      overall: Math.round(
        (session.metrics.decompositionQuality.score +
         session.metrics.optimizationQuality.score) / 2
      )
    };

    return issues.length === 0;
  }

  /**
   * Compile complete Phase 2 output
   */
  compilePhase2Output(phase1Output, decomposition, finalQueries, session) {
    return {
      sessionId: session.id,
      timestamp: new Date(),

      // Link to Phase 1
      phase1SessionId: phase1Output.sessionId,
      originalQuery: phase1Output.query.original,

      // Decomposition results
      decomposition: {
        totalGenerated: decomposition.statistics.total,
        byDimension: decomposition.statistics.byDimension,
        byPriority: decomposition.statistics.byPriority
      },

      // Final optimized queries
      searchQueries: finalQueries.map(q => ({
        id: uuidv4(),
        original: q.original,
        optimized: q.optimized,
        type: q.type,
        priority: q.priority,
        expected_source_type: q.expected_source_type,
        temporal_focus: q.temporal_focus,
        variations: q.variations,
        validation: q.validation
      })),

      // Statistics
      statistics: {
        initialQueryCount: decomposition.statistics.total,
        finalQueryCount: finalQueries.length,
        invalidRemoved: decomposition.statistics.total - finalQueries.length,
        averagePriority: (finalQueries.reduce((sum, q) => sum + q.priority, 0) / finalQueries.length).toFixed(2),
        totalVariations: finalQueries.reduce((sum, q) => sum + (q.variations?.length || 0), 0)
      },

      // Execution plan for next phase
      executionPlan: {
        estimatedSearchCalls: finalQueries.length,
        estimatedResultsPerQuery: 6,
        totalExpectedResults: finalQueries.length * 6,
        estimatedDuration: `${Math.ceil(finalQueries.length * 0.5)} minutes`,
        nextPhase: 'Phase 3: Intelligent Data Collection'
      },

      // Quality metrics
      quality: session.metrics.qualityScores,

      // Metadata
      metadata: {
        phase: 'Phase 2: Search Strategy Generation',
        version: '1.0.0',
        duration: session.totalDuration,
        models: {
          decomposition: decomposition.metadata.model,
          optimization: 'Rule-based system'
        }
      }
    };
  }

  /**
   * Generate human-readable Phase 2 report
   */
  generatePhase2Report(output) {
    const report = [];

    report.push('# PHASE 2 EXECUTION REPORT');
    report.push('=' .repeat(50));
    report.push('');

    // Executive Summary
    report.push('## EXECUTIVE SUMMARY');
    report.push('-'.repeat(30));
    report.push(`Session ID: ${output.sessionId}`);
    report.push(`Timestamp: ${output.timestamp.toISOString()}`);
    report.push(`Original Query: "${output.originalQuery}"`);
    report.push(`Quality Score: ${output.quality.overall}/100`);
    report.push('');

    // Query Generation
    report.push('## QUERY GENERATION');
    report.push('-'.repeat(30));
    report.push(`Total Queries Generated: ${output.statistics.initialQueryCount}`);
    report.push(`Final Valid Queries: ${output.statistics.finalQueryCount}`);
    report.push(`Invalid Queries Removed: ${output.statistics.invalidRemoved}`);
    report.push(`Average Priority: ${output.statistics.averagePriority}/10`);
    report.push('');

    // Distribution by Dimension
    report.push('## QUERY DISTRIBUTION');
    report.push('-'.repeat(30));
    Object.entries(output.decomposition.byDimension).forEach(([dimension, count]) => {
      const percentage = ((count / output.statistics.finalQueryCount) * 100).toFixed(1);
      report.push(`${dimension.toUpperCase()}: ${count} queries (${percentage}%)`);
    });
    report.push('');

    // Priority Breakdown
    report.push('## PRIORITY BREAKDOWN');
    report.push('-'.repeat(30));
    Object.entries(output.decomposition.byPriority).forEach(([priority, count]) => {
      report.push(`${priority.toUpperCase()}: ${count} queries`);
    });
    report.push('');

    // Sample Queries
    report.push('## SAMPLE QUERIES (Top 10 by Priority)');
    report.push('-'.repeat(30));
    output.searchQueries
      .sort((a, b) => b.priority - a.priority)
      .slice(0, 10)
      .forEach((q, index) => {
        report.push(`\n${index + 1}. [Priority ${q.priority}] [${q.type.toUpperCase()}]`);
        report.push(`   Original: "${q.original}"`);
        report.push(`   Optimized: "${q.optimized}"`);
        report.push(`   Source Type: ${q.expected_source_type}`);
        report.push(`   Variations: ${q.variations.length}`);
      });
    report.push('');

    // Next Phase
    report.push('## NEXT STEPS');
    report.push('-'.repeat(30));
    report.push(`Next Phase: ${output.executionPlan.nextPhase}`);
    report.push(`Estimated Search Calls: ${output.executionPlan.estimatedSearchCalls}`);
    report.push(`Expected Results: ${output.executionPlan.totalExpectedResults}`);
    report.push(`Estimated Duration: ${output.executionPlan.estimatedDuration}`);
    report.push('');

    // Footer
    report.push('-'.repeat(50));
    report.push(`Phase 2 Duration: ${output.metadata.duration}ms`);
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
export { QueryDecomposer } from './queryDecomposer.js';
export { QueryOptimizer } from './queryOptimizer.js';

export default Phase2Orchestrator;
