/**
 * Ultimate Research Agent System - Main Entry Point
 * Orchestrates all phases of the research pipeline
 */

import { Phase1Orchestrator } from './phase1/index.js';
import { Phase2Orchestrator } from './phase2/index.js';
import Phase3Orchestrator from './phase3/index.js';
import Phase4Orchestrator from './phase4/index.js';
import { createModuleLogger } from './utils/logger.js';
import chalk from 'chalk';
import ora from 'ora';

const logger = createModuleLogger('MainOrchestrator');

/**
 * Main Research Agent System
 */
class ResearchAgentSystem {
  constructor() {
    this.phase1 = new Phase1Orchestrator();
    this.phase2 = new Phase2Orchestrator();
    this.phase3 = new Phase3Orchestrator();
    this.phase4 = new Phase4Orchestrator();

    this.sessions = new Map();
  }

  /**
   * Execute a complete research pipeline
   * @param {string} query - The research query
   * @param {Object} options - Execution options
   * @returns {Object} Complete research results
   */
  async executeResearch(query, options = {}) {
    const startTime = Date.now();
    const sessionId = this.generateSessionId();

    logger.info('Starting research pipeline', { sessionId, query: query.substring(0, 100) });

    const session = {
      id: sessionId,
      query,
      startTime: new Date(),
      phases: {},
      status: 'running',
      currentPhase: null
    };

    this.sessions.set(sessionId, session);

    try {
      // PHASE 1: Query Processing & Intelligence
      console.log(chalk.bold.cyan('\n🚀 PHASE 1: Query Processing & Intelligence\n'));
      session.currentPhase = 'Phase 1';

      const phase1Result = await this.phase1.execute(query, options);
      session.phases.phase1 = phase1Result;

      if (!phase1Result.success) {
        throw new Error('Phase 1 failed: ' + phase1Result.error);
      }

      console.log(chalk.green('✅ Phase 1 Complete!'));
      console.log(chalk.gray(`  Quality Score: ${phase1Result.output.quality.overall}/100`));
      console.log(chalk.gray(`  Duration: ${phase1Result.metrics.duration}ms`));

      // Display Phase 1 Summary
      this.displayPhase1Summary(phase1Result);

      // PHASE 2: Search Strategy Generation
      console.log(chalk.bold.cyan('\n🚀 PHASE 2: Search Strategy Generation\n'));
      session.currentPhase = 'Phase 2';

      const phase2Result = await this.phase2.execute(phase1Result.output, options);
      session.phases.phase2 = phase2Result;

      if (!phase2Result.success) {
        throw new Error('Phase 2 failed: ' + phase2Result.error);
      }

      console.log(chalk.green('✅ Phase 2 Complete!'));
      console.log(chalk.gray(`  Quality Score: ${phase2Result.output.quality.overall}/100`));
      console.log(chalk.gray(`  Duration: ${phase2Result.metrics.duration}ms`));

      // Display Phase 2 Summary
      this.displayPhase2Summary(phase2Result);

      // PHASE 3: Intelligent Data Collection
      console.log(chalk.bold.cyan('\n🚀 PHASE 3: Intelligent Data Collection\n'));
      session.currentPhase = 'Phase 3';

      const phase3Result = await this.phase3.execute(
        phase2Result.output,
        phase1Result.output,
        options
      );
      session.phases.phase3 = phase3Result;

      console.log(chalk.green('✅ Phase 3 Complete!'));
      console.log(chalk.gray(`  Quality Score: ${phase3Result.quality.overall}/100`));
      console.log(chalk.gray(`  Duration: ${phase3Result.metrics.duration}ms`));

      // Display Phase 3 Summary
      this.displayPhase3Summary(phase3Result);

      // PHASE 4 & 5: Comprehensive Report Generation (Combined)
      console.log(chalk.bold.cyan('\n🚀 PHASE 4 & 5: Comprehensive Report Generation\n'));
      session.currentPhase = 'Phase 4 & 5';

      const phase4Result = await this.phase4.execute(
        phase3Result,
        phase2Result,
        phase1Result,
        options
      );
      session.phases.phase4 = phase4Result;

      if (!phase4Result.success) {
        throw new Error('Phase 4 failed: ' + phase4Result.error);
      }

      console.log(chalk.green('✅ Phase 4 & 5 Complete!'));
      console.log(chalk.gray(`  Quality Score: ${phase4Result.quality.overall}/100`));
      console.log(chalk.gray(`  Duration: ${phase4Result.metrics.totalDuration}ms`));

      // Display Phase 4 Summary
      this.displayPhase4Summary(phase4Result);

      // Update session
      session.status = 'completed';
      session.endTime = new Date();
      session.totalDuration = Date.now() - startTime;

      // Display final summary
      this.displayFinalSummary(phase1Result, phase2Result, phase3Result, phase4Result, session);

      // Return complete results
      return {
        success: true,
        sessionId,
        phases: {
          phase1: phase1Result,
          phase2: phase2Result,
          phase3: phase3Result,
          phase4: phase4Result
        },
        totalDuration: session.totalDuration,
        status: 'All Phases Complete - Reports Generated'
      };

    } catch (error) {
      logger.error('Research pipeline failed', { sessionId, phase: session.currentPhase, error: error.message });

      session.status = 'failed';
      session.error = error.message;
      session.endTime = new Date();

      throw error;
    }
  }

  /**
   * Display Phase 1 summary
   */
  displayPhase1Summary(result) {
    console.log(chalk.bold('\n📊 Phase 1 Summary:'));
    console.log(chalk.gray('─'.repeat(40)));

    const output = result.output;

    // Query Info
    console.log(chalk.white('  Query Type: ') + chalk.cyan(output.query.type.primary));
    console.log(chalk.white('  Complexity: ') + chalk.yellow(output.query.complexity.level));

    // Enhancement
    console.log(chalk.white('  Research Objectives: ') + chalk.green(output.enhancement.objectives.length));
    console.log(chalk.white('  Perspectives: ') + chalk.green(Object.keys(output.enhancement.perspectives).length));

    // Scope
    console.log(chalk.white('  Primary Topics: ') + chalk.cyan(output.scope.boundaries.primary.length));
    console.log(chalk.white('  Total Topics: ') + chalk.yellow(output.scope.estimatedMetrics?.totalTopics || 0));

    // Resources
    console.log(chalk.white('  Estimated Queries: ') + chalk.magenta(output.executionPlan.estimatedQueries));
    console.log(chalk.white('  Estimated Duration: ') + chalk.magenta(output.executionPlan.estimatedDuration));

    // Phases
    console.log(chalk.white('  Research Phases: ') + chalk.green(output.executionPlan.phases.length));

    console.log(chalk.gray('─'.repeat(40)));
  }

  /**
   * Display Phase 2 summary
   */
  displayPhase2Summary(result) {
    console.log(chalk.bold('\n📊 Phase 2 Summary:'));
    console.log(chalk.gray('─'.repeat(40)));

    const output = result.output;

    // Query Generation
    console.log(chalk.white('  Total Queries Generated: ') + chalk.cyan(output.statistics.initialQueryCount));
    console.log(chalk.white('  Final Valid Queries: ') + chalk.green(output.statistics.finalQueryCount));
    console.log(chalk.white('  Average Priority: ') + chalk.yellow(output.statistics.averagePriority + '/10'));

    // Distribution
    console.log(chalk.white('  Factual Queries: ') + chalk.cyan(output.decomposition.byDimension.factual));
    console.log(chalk.white('  Analytical Queries: ') + chalk.cyan(output.decomposition.byDimension.analytical));
    console.log(chalk.white('  Contextual Queries: ') + chalk.cyan(output.decomposition.byDimension.contextual));
    console.log(chalk.white('  Expert Queries: ') + chalk.cyan(output.decomposition.byDimension.expert));
    console.log(chalk.white('  Contrarian Queries: ') + chalk.cyan(output.decomposition.byDimension.contrarian));

    // Next Phase
    console.log(chalk.white('  Expected Results: ') + chalk.magenta(output.executionPlan.totalExpectedResults));
    console.log(chalk.white('  Estimated Duration: ') + chalk.magenta(output.executionPlan.estimatedDuration));

    console.log(chalk.gray('─'.repeat(40)));
  }

  /**
   * Display Phase 3 summary
   */
  displayPhase3Summary(result) {
    console.log(chalk.bold('\n📊 Phase 3 Summary:'));
    console.log(chalk.gray('─'.repeat(40)));

    const metrics = result.metrics;

    // Search Results
    console.log(chalk.white('  Searches Executed: ') + chalk.cyan(`${metrics.successfulSearches}/${metrics.totalSearches}`));
    console.log(chalk.white('  Total Results Found: ') + chalk.green(metrics.totalResults));
    console.log(chalk.white('  Results After Filtering: ') + chalk.yellow(metrics.filteredResults));

    // Content Extraction
    console.log(chalk.white('  Content Extracted: ') + chalk.cyan(metrics.extractedContent));
    console.log(chalk.white('  Summaries Created: ') + chalk.green(metrics.summaries));

    // Data Collected
    console.log(chalk.white('  Key Facts: ') + chalk.magenta(metrics.totalKeyFacts));
    console.log(chalk.white('  Statistics: ') + chalk.magenta(metrics.totalStatistics));
    console.log(chalk.white('  Expert Quotes: ') + chalk.magenta(metrics.totalQuotes));

    // Quality
    console.log(chalk.white('  Quality Metrics:'));
    console.log(chalk.white('    - Search Success: ') + chalk.green(result.quality.metrics.searchSuccessRate + '%'));
    console.log(chalk.white('    - Quality Sources: ') + chalk.green(result.quality.metrics.qualitySourcePercentage + '%'));
    console.log(chalk.white('    - Extraction Rate: ') + chalk.green(result.quality.metrics.extractionSuccessRate + '%'));

    console.log(chalk.gray('─'.repeat(40)));
  }

  /**
   * Display Phase 4 summary
   */
  displayPhase4Summary(result) {
    console.log(chalk.bold('\n📊 Phase 4 & 5 Summary:'));
    console.log(chalk.gray('─'.repeat(40)));

    // Files Generated
    console.log(chalk.white('  Files Generated: ') + chalk.cyan(result.metrics.filesGenerated));
    console.log(chalk.white('  Output Directory: ') + chalk.green(result.outputDirectory));

    // Report Details
    console.log(chalk.white('\n  Reports Created:'));
    console.log(chalk.gray('    ✓ main_report.md (20-30 page comprehensive report)'));
    console.log(chalk.gray('    ✓ executive_summary.md (1-page executive summary)'));
    console.log(chalk.gray('    ✓ key_findings.md (bullet-point quick reference)'));
    console.log(chalk.gray('    ✓ data_analysis.md (statistical tables)'));
    console.log(chalk.gray('    ✓ sources.md (clean bibliography)'));
    console.log(chalk.gray('    ✓ annotated_sources.md (detailed source analysis)'));
    console.log(chalk.gray('    ✓ report.tex + references.bib (LaTeX for PDF)'));
    console.log(chalk.gray('    ✓ complete_data.json (full structured data)'));
    console.log(chalk.gray('    ✓ metadata.json (research metadata)'));

    // Metrics
    console.log(chalk.white('\n  Content Metrics:'));
    console.log(chalk.white('    - Estimated Words: ') + chalk.magenta(result.metrics.totalWords));
    console.log(chalk.white('    - Total Citations: ') + chalk.magenta(result.metrics.totalCitations));

    // Quality
    console.log(chalk.white('\n  Quality Breakdown:'));
    console.log(chalk.white('    - Completeness: ') + chalk.green(result.quality.breakdown.completeness + '%'));
    console.log(chalk.white('    - Citation Density: ') + chalk.green(Math.round(result.quality.breakdown.citationDensity) + '%'));
    console.log(chalk.white('    - Source Quality: ') + chalk.green(Math.round(result.quality.breakdown.sourceQuality) + '%'));
    console.log(chalk.white('    - Structure Quality: ') + chalk.green(result.quality.breakdown.structureQuality + '%'));

    console.log(chalk.gray('─'.repeat(40)));
  }

  /**
   * Display final summary
   */
  displayFinalSummary(phase1Result, phase2Result, phase3Result, phase4Result, session) {
    console.log(chalk.bold.green('\n╔════════════════════════════════════════════════════════╗'));
    console.log(chalk.bold.green('║          🎉 RESEARCH PIPELINE COMPLETE! 🎉             ║'));
    console.log(chalk.bold.green('╚════════════════════════════════════════════════════════╝\n'));

    // Overall Stats
    console.log(chalk.bold('📊 Overall Statistics:'));
    console.log(chalk.gray('─'.repeat(60)));

    // Phase Quality Scores
    console.log(chalk.white('  Phase Quality Scores:'));
    console.log(chalk.white('    Phase 1 (Query Processing): ') + chalk.cyan(phase1Result.output.quality.overall + '/100'));
    console.log(chalk.white('    Phase 2 (Search Strategy): ') + chalk.cyan(phase2Result.output.quality.overall + '/100'));
    console.log(chalk.white('    Phase 3 (Data Collection): ') + chalk.cyan(phase3Result.quality.overall + '/100'));
    console.log(chalk.white('    Phase 4 (Report Generation): ') + chalk.cyan(phase4Result.quality.overall + '/100'));

    const avgQuality = Math.round(
      (phase1Result.output.quality.overall +
       phase2Result.output.quality.overall +
       phase3Result.quality.overall +
       phase4Result.quality.overall) / 4
    );
    console.log(chalk.white('    Average Quality: ') + chalk.bold.green(avgQuality + '/100'));

    // Data Collection
    console.log(chalk.white('\n  Data Collected:'));
    console.log(chalk.white('    Sources Analyzed: ') + chalk.magenta(phase3Result.metrics.extractedContent));
    console.log(chalk.white('    Key Facts: ') + chalk.magenta(phase3Result.metrics.totalKeyFacts));
    console.log(chalk.white('    Statistics: ') + chalk.magenta(phase3Result.metrics.totalStatistics));
    console.log(chalk.white('    Expert Quotes: ') + chalk.magenta(phase3Result.metrics.totalQuotes));

    // Performance
    console.log(chalk.white('\n  Performance:'));
    const totalMinutes = Math.floor(session.totalDuration / 60000);
    const totalSeconds = Math.floor((session.totalDuration % 60000) / 1000);
    console.log(chalk.white('    Total Duration: ') + chalk.yellow(`${totalMinutes}m ${totalSeconds}s`));
    console.log(chalk.white('    Phase 1: ') + chalk.gray(Math.round(phase1Result.metrics.duration / 1000) + 's'));
    console.log(chalk.white('    Phase 2: ') + chalk.gray(Math.round(phase2Result.metrics.duration / 1000) + 's'));
    console.log(chalk.white('    Phase 3: ') + chalk.gray(Math.round(phase3Result.metrics.duration / 1000) + 's'));
    console.log(chalk.white('    Phase 4 & 5: ') + chalk.gray(Math.round(phase4Result.metrics.totalDuration / 1000) + 's'));

    // Output Location
    console.log(chalk.white('\n  📁 Output Location:'));
    console.log(chalk.bold.green('    ' + phase4Result.outputDirectory));

    console.log(chalk.gray('\n' + '─'.repeat(60)));
    console.log(chalk.bold.cyan('\n🚀 All reports generated and ready for use!'));
    console.log(chalk.gray('Open the output directory to view your comprehensive research reports.\n'));
  }

  /**
   * Generate unique session ID
   */
  generateSessionId() {
    return `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Get session status
   */
  getSessionStatus(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return null;
    }

    return {
      id: session.id,
      status: session.status,
      currentPhase: session.currentPhase,
      startTime: session.startTime,
      endTime: session.endTime,
      totalDuration: session.totalDuration,
      phasesCompleted: Object.keys(session.phases)
    };
  }

  /**
   * Clean up old sessions
   */
  cleanupSessions(maxAge = 3600000) { // 1 hour
    const now = Date.now();
    let cleaned = 0;

    for (const [sessionId, session] of this.sessions.entries()) {
      if (now - session.startTime.getTime() > maxAge) {
        this.sessions.delete(sessionId);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.info(`Cleaned up ${cleaned} old sessions`);
    }
  }
}

/**
 * CLI Interface
 */
async function runCLI() {
  console.log(chalk.bold.cyan('\n╔════════════════════════════════════════════════════════╗'));
  console.log(chalk.bold.cyan('║     🚀 ULTIMATE RESEARCH AGENT SYSTEM v1.0.0 🚀       ║'));
  console.log(chalk.bold.cyan('╚════════════════════════════════════════════════════════╝\n'));

  console.log(chalk.gray('The most comprehensive research automation tool ever built'));
  console.log(chalk.gray('─'.repeat(60)));

  // Check for command line arguments
  const args = process.argv.slice(2);

  if (args[0] === '--help' || args[0] === '-h') {
    displayHelp();
    process.exit(0);
  }

  if (args[0] === '--version' || args[0] === '-v') {
    console.log('Version: 1.0.0');
    process.exit(0);
  }

  // Get query from command line or prompt
  let query;

  if (args.length > 0 && !args[0].startsWith('--')) {
    query = args.join(' ');
  } else {
    query = await promptForQuery();
  }

  if (!query || query.trim() === '') {
    console.log(chalk.red('No query provided. Exiting.'));
    process.exit(1);
  }

  // Execute research
  const system = new ResearchAgentSystem();
  const spinner = ora('Initializing research pipeline...').start();

  try {
    spinner.text = 'Executing research pipeline...';
    const result = await system.executeResearch(query);

    spinner.succeed('Research pipeline completed!');

    // Display results
    console.log(chalk.bold.green('\n✨ Research Complete!\n'));
    console.log(chalk.gray('─'.repeat(60)));
    console.log(chalk.white('Session ID: ') + chalk.cyan(result.sessionId));
    console.log(chalk.white('Total Duration: ') + chalk.yellow(result.totalDuration + 'ms'));
    console.log(chalk.white('Status: ') + chalk.green(result.status));

    // Save results
    await saveResults(result);

    console.log(chalk.gray('\n─'.repeat(60)));
    console.log(chalk.bold.green('Thank you for using Ultimate Research Agent!'));

  } catch (error) {
    spinner.fail('Research pipeline failed');
    console.error(chalk.red('\n❌ Error:'), error.message);
    process.exit(1);
  }
}

/**
 * Display help information
 */
function displayHelp() {
  console.log(chalk.bold('Usage:'));
  console.log('  node src/index.js [query]');
  console.log('  node src/index.js [options]\n');

  console.log(chalk.bold('Options:'));
  console.log('  -h, --help     Show help');
  console.log('  -v, --version  Show version\n');

  console.log(chalk.bold('Examples:'));
  console.log('  node src/index.js "What are the impacts of AI on healthcare?"');
  console.log('  node src/index.js  # Interactive mode\n');

  console.log(chalk.bold('Phases:'));
  console.log('  Phase 1: Query Processing & Intelligence ✅');
  console.log('  Phase 2: Search Strategy Generation (Coming Soon)');
  console.log('  Phase 3: Intelligent Data Collection (Coming Soon)');
  console.log('  Phase 4: Deep Analysis & Synthesis (Coming Soon)');
  console.log('  Phase 5: Report Generation (Coming Soon)');
  console.log('  Phase 6: Enhanced Output Generation (Coming Soon)');
  console.log('  Phase 7: Output Package Assembly (Coming Soon)');
}

/**
 * Prompt for query interactively
 */
async function promptForQuery() {
  const readline = await import('readline');

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    console.log(chalk.bold.cyan('\n💭 Enter your research query:'));
    console.log(chalk.gray('(Type your query and press Enter)\n'));

    rl.question('> ', (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

/**
 * Save results to file
 */
async function saveResults(result) {
  const fs = await import('fs/promises');
  const path = await import('path');

  const outputDir = './output';
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `research-results-${timestamp}.json`;
  const filepath = path.join(outputDir, filename);

  try {
    await fs.mkdir(outputDir, { recursive: true });
    await fs.writeFile(filepath, JSON.stringify(result, null, 2), 'utf8');
    console.log(chalk.green('\n💾 Results saved to: ') + chalk.gray(filepath));

    // Also save Phase 1 report if available
    if (result.phases.phase1?.report) {
      const reportPath = path.join(outputDir, `phase1-report-${timestamp}.md`);
      await fs.writeFile(reportPath, result.phases.phase1.report, 'utf8');
      console.log(chalk.green('📄 Phase 1 Report saved to: ') + chalk.gray(reportPath));
    }
  } catch (error) {
    console.error(chalk.red('Failed to save results:'), error.message);
  }
}

// Export for programmatic use
export { ResearchAgentSystem };
export default ResearchAgentSystem;

// Run CLI if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runCLI().catch(console.error);
}