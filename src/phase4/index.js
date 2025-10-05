import MainReportGenerator from './mainReportGenerator.js';
import ExecutiveSummaryGenerator from './executiveSummaryGenerator.js';
import KeyFindingsGenerator from './keyFindingsGenerator.js';
import DataAnalysisGenerator from './dataAnalysisGenerator.js';
import SourcesDocumentationGenerator from './sourcesDocumentationGenerator.js';
import LaTeXGenerator from './latexGenerator.js';
import JSONExporter from './jsonExporter.js';
import { createModuleLogger } from '../utils/logger.js';
import fs from 'fs/promises';
import path from 'path';

const logger = createModuleLogger('Phase4Orchestrator');

/**
 * Phase 4: Comprehensive Report Generation & Synthesis
 *
 * Takes Phase 3 output and generates professional research reports in multiple formats:
 * - main_report.md (20-30 pages with inline citations)
 * - executive_summary.md (1-page standalone)
 * - key_findings.md (bullet-point quick reference)
 * - data_analysis.md (statistical tables)
 * - sources.md + annotated_sources.md (bibliography)
 * - report.tex + references.bib (LaTeX for PDF)
 * - complete_data.json (full structured data)
 * - metadata.json (research metadata)
 */
class Phase4Orchestrator {
  constructor() {
    this.sessionId = this.generateSessionId();
    this.mainReportGenerator = new MainReportGenerator();
    this.executiveSummaryGenerator = new ExecutiveSummaryGenerator();
    this.keyFindingsGenerator = new KeyFindingsGenerator();
    this.dataAnalysisGenerator = new DataAnalysisGenerator();
    this.sourcesDocumentationGenerator = new SourcesDocumentationGenerator();
    this.latexGenerator = new LaTeXGenerator();
    this.jsonExporter = new JSONExporter();
  }

  generateSessionId() {
    return `phase4_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Execute Phase 4: Generate all research reports
   *
   * @param {Object} phase3Output - Complete Phase 3 output with summaries, facts, stats, quotes
   * @param {Object} phase2Output - Phase 2 output with queries
   * @param {Object} phase1Output - Phase 1 output with enhanced query and scope
   * @param {Object} options - Generation options
   * @returns {Object} Phase 4 output with all generated reports
   */
  async execute(phase3Output, phase2Output, phase1Output, options = {}) {
    const startTime = Date.now();

    logger.info('Starting Phase 4 execution', {
      sessionId: this.sessionId,
      totalSources: phase3Output.summaries?.length || 0,
      totalFacts: this.countTotalFacts(phase3Output),
      totalStats: this.countTotalStatistics(phase3Output),
      totalQuotes: this.countTotalQuotes(phase3Output)
    });

    try {
      // Create output directory
      const outputDir = await this.createOutputDirectory();

      // Prepare comprehensive data package
      const dataPackage = this.prepareDataPackage(phase3Output, phase2Output, phase1Output);

      // Generate all reports in parallel where possible
      logger.info('Generating all report files...');

      // Phase 4.1-4.2: Main Report (takes longest, start first)
      const mainReportPromise = this.generateMainReport(dataPackage, outputDir);

      // Phase 4.3: Executive Summary (can run in parallel)
      const executiveSummaryPromise = this.generateExecutiveSummary(dataPackage, outputDir);

      // Phase 4.4: Key Findings (fast, run in parallel)
      const keyFindingsPromise = this.generateKeyFindings(dataPackage, outputDir);

      // Phase 4.5: Data Analysis (fast, run in parallel)
      const dataAnalysisPromise = this.generateDataAnalysis(dataPackage, outputDir);

      // Phase 4.6: Sources Documentation (fast, run in parallel)
      const sourcesPromise = this.generateSourcesDocumentation(dataPackage, outputDir);

      // Wait for main content to be generated
      await Promise.all([
        mainReportPromise,
        executiveSummaryPromise,
        keyFindingsPromise,
        dataAnalysisPromise,
        sourcesPromise
      ]);

      // Phase 4.7: LaTeX & JSON (need main report content)
      logger.info('Generating LaTeX and JSON outputs...');

      const latexPromise = this.generateLaTeX(dataPackage, outputDir);
      const jsonPromise = this.generateJSON(dataPackage, outputDir);
      const metadataPromise = this.generateMetadata(dataPackage, phase3Output, phase2Output, phase1Output, outputDir, startTime);

      await Promise.all([latexPromise, jsonPromise, metadataPromise]);

      const totalDuration = Date.now() - startTime;

      logger.info('Phase 4 execution completed successfully', {
        sessionId: this.sessionId,
        totalDuration,
        outputDirectory: outputDir
      });

      const qualityScore = this.calculatePhase4Quality(dataPackage);

      return {
        success: true,
        sessionId: this.sessionId,
        outputDirectory: outputDir,
        files: {
          mainReport: path.join(outputDir, 'main_report.md'),
          executiveSummary: path.join(outputDir, 'executive_summary.md'),
          keyFindings: path.join(outputDir, 'key_findings.md'),
          dataAnalysis: path.join(outputDir, 'data_analysis.md'),
          sources: path.join(outputDir, 'sources.md'),
          annotatedSources: path.join(outputDir, 'annotated_sources.md'),
          latex: path.join(outputDir, 'report.tex'),
          bibtex: path.join(outputDir, 'references.bib'),
          json: path.join(outputDir, 'complete_data.json'),
          metadata: path.join(outputDir, 'metadata.json')
        },
        metrics: {
          totalDuration,
          filesGenerated: 10,
          totalWords: dataPackage.metrics.estimatedWords,
          totalCitations: dataPackage.sources.length,
          qualityScore
        },
        quality: {
          overall: qualityScore,
          breakdown: {
            completeness: this.calculateCompleteness(dataPackage),
            citationDensity: this.calculateCitationDensity(dataPackage),
            sourceQuality: this.calculateSourceQuality(dataPackage),
            structureQuality: 95 // Based on template quality
          }
        }
      };

    } catch (error) {
      logger.error('Phase 4 execution failed', {
        sessionId: this.sessionId,
        error: error.message,
        stack: error.stack
      });

      throw error;
    }
  }

  /**
   * Create timestamped output directory
   */
  async createOutputDirectory() {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').split('T')[0];
    const timeStr = new Date().toTimeString().split(' ')[0].replace(/:/g, '-');
    const dirName = `research_output_${timestamp}_${timeStr}`;
    const outputDir = path.join(process.cwd(), dirName);

    await fs.mkdir(outputDir, { recursive: true });

    logger.info('Created output directory', { path: outputDir });

    return outputDir;
  }

  /**
   * Prepare comprehensive data package for all generators
   */
  prepareDataPackage(phase3Output, phase2Output, phase1Output) {
    // Phase 3 output structure: output.summaries.summaries
    const summaries = phase3Output.output?.summaries?.summaries || phase3Output.summaries || [];
    const sources = this.extractSources(phase3Output);
    const allFacts = this.extractAllFacts(summaries);
    const allStatistics = this.extractAllStatistics(summaries);
    const allQuotes = this.extractAllQuotes(summaries);

    return {
      // Original query and enhanced versions
      originalQuery: phase1Output.input?.query || phase1Output.query || 'Research Query',
      enhancedQuery: phase1Output.output?.enhanced || phase1Output.output?.enhancement || {},
      scope: phase1Output.output?.scope || {},

      // Phase 2 queries
      generatedQueries: phase2Output.output.queries || [],

      // Phase 3 complete data
      summaries,
      sources,

      // Extracted and organized data
      facts: allFacts,
      statistics: allStatistics,
      quotes: allQuotes,

      // Metadata
      metrics: {
        totalSources: sources.length,
        totalFacts: allFacts.length,
        totalStatistics: allStatistics.length,
        totalQuotes: allQuotes.length,
        estimatedWords: this.estimateWordCount(allFacts, allStatistics, allQuotes)
      },

      // Quality scores
      phaseScores: {
        phase1: phase1Output.quality?.overall || 0,
        phase2: phase2Output.quality?.overall || 0,
        phase3: phase3Output.quality?.overall || 0
      }
    };
  }

  /**
   * Extract sources from Phase 3 output
   */
  extractSources(phase3Output) {
    const sources = [];
    // FIX: Use correct nested structure from Phase 3
    const summaries = phase3Output.output?.summaries?.summaries || phase3Output.summaries || [];

    summaries.forEach((summary, index) => {
      sources.push({
        id: index + 1,
        url: summary.url,
        title: summary.metadata?.title || 'Source Document',
        type: this.determineSourceType(summary.url),
        tier: summary.tier || 3,
        qualityScore: summary.qualityScore || 0,
        accessed: new Date().toISOString().split('T')[0],
        metadata: summary.metadata || {},
        contributions: {
          facts: summary.keyFacts?.length || 0,
          statistics: summary.statistics?.length || 0,
          quotes: summary.expertQuotes?.length || 0
        }
      });
    });

    return sources;
  }

  determineSourceType(url) {
    if (url.includes('.edu') || url.includes('.gov') || url.includes('pubmed') || url.includes('arxiv')) {
      return 'academic';
    } else if (url.includes('reuters') || url.includes('bloomberg') || url.includes('wsj')) {
      return 'news';
    } else if (url.includes('mit.edu') || url.includes('harvard.edu') || url.includes('stanford.edu')) {
      return 'research_institution';
    }
    return 'general';
  }

  /**
   * Extract all facts from summaries
   */
  extractAllFacts(summaries) {
    const facts = [];
    let factId = 1;

    summaries.forEach((summary, sourceIndex) => {
      const keyFacts = summary.keyFacts || [];
      keyFacts.forEach(factObj => {
        facts.push({
          id: factId++,
          fact: factObj.fact || factObj,
          confidence: factObj.confidence || 'medium',
          source: sourceIndex + 1,
          sourceUrl: summary.url,
          category: this.categorizeContent(factObj.fact || factObj)
        });
      });
    });

    return facts;
  }

  /**
   * Extract all statistics from summaries
   */
  extractAllStatistics(summaries) {
    const statistics = [];
    let statId = 1;

    summaries.forEach((summary, sourceIndex) => {
      const stats = summary.statistics || [];
      stats.forEach(statObj => {
        statistics.push({
          id: statId++,
          value: statObj.value || statObj,
          context: statObj.context || '',
          date: statObj.date || '',
          source: sourceIndex + 1,
          sourceUrl: summary.url
        });
      });
    });

    return statistics;
  }

  /**
   * Extract all quotes from summaries
   */
  extractAllQuotes(summaries) {
    const quotes = [];
    let quoteId = 1;

    summaries.forEach((summary, sourceIndex) => {
      const expertQuotes = summary.expertQuotes || [];
      expertQuotes.forEach(quoteObj => {
        quotes.push({
          id: quoteId++,
          quote: quoteObj.quote || quoteObj,
          expert: quoteObj.source || quoteObj.expert || 'Expert',
          affiliation: quoteObj.affiliation || '',
          source: sourceIndex + 1,
          sourceUrl: summary.url
        });
      });
    });

    return quotes;
  }

  categorizeContent(content) {
    const contentLower = content.toLowerCase();

    if (contentLower.includes('accuracy') || contentLower.includes('diagnostic') || contentLower.includes('performance')) {
      return 'Performance & Accuracy';
    } else if (contentLower.includes('privacy') || contentLower.includes('data') || contentLower.includes('security')) {
      return 'Privacy & Security';
    } else if (contentLower.includes('bias') || contentLower.includes('discrimination') || contentLower.includes('fairness')) {
      return 'Bias & Fairness';
    } else if (contentLower.includes('ethical') || contentLower.includes('moral') || contentLower.includes('responsibility')) {
      return 'Ethics & Responsibility';
    } else if (contentLower.includes('patient') || contentLower.includes('doctor') || contentLower.includes('relationship')) {
      return 'Clinical Relationships';
    } else if (contentLower.includes('regulation') || contentLower.includes('policy') || contentLower.includes('law')) {
      return 'Regulation & Policy';
    }

    return 'General';
  }

  estimateWordCount(facts, statistics, quotes) {
    // Estimate words in final report
    const factsWords = facts.length * 50; // ~50 words per fact with context
    const statsWords = statistics.length * 40;
    const quotesWords = quotes.length * 30;
    const structureWords = 2000; // Intro, conclusion, transitions, etc.

    return factsWords + statsWords + quotesWords + structureWords;
  }

  countTotalFacts(phase3Output) {
    return (phase3Output.summaries || []).reduce((sum, s) => sum + (s.keyFacts?.length || 0), 0);
  }

  countTotalStatistics(phase3Output) {
    return (phase3Output.summaries || []).reduce((sum, s) => sum + (s.statistics?.length || 0), 0);
  }

  countTotalQuotes(phase3Output) {
    return (phase3Output.summaries || []).reduce((sum, s) => sum + (s.expertQuotes?.length || 0), 0);
  }

  /**
   * Generate main comprehensive report
   */
  async generateMainReport(dataPackage, outputDir) {
    logger.info('Phase 4.1-4.2: Generating main report...');
    const startTime = Date.now();

    const reportContent = await this.mainReportGenerator.generate(dataPackage);
    const filePath = path.join(outputDir, 'main_report.md');
    await fs.writeFile(filePath, reportContent, 'utf-8');

    const duration = Date.now() - startTime;
    logger.info('Main report generated successfully', {
      path: filePath,
      duration,
      wordCount: reportContent.split(/\s+/).length
    });
  }

  /**
   * Generate executive summary
   */
  async generateExecutiveSummary(dataPackage, outputDir) {
    logger.info('Phase 4.3: Generating executive summary...');
    const startTime = Date.now();

    const summaryContent = await this.executiveSummaryGenerator.generate(dataPackage);
    const filePath = path.join(outputDir, 'executive_summary.md');
    await fs.writeFile(filePath, summaryContent, 'utf-8');

    const duration = Date.now() - startTime;
    logger.info('Executive summary generated successfully', {
      path: filePath,
      duration
    });
  }

  /**
   * Generate key findings
   */
  async generateKeyFindings(dataPackage, outputDir) {
    logger.info('Phase 4.4: Generating key findings...');
    const startTime = Date.now();

    const findingsContent = await this.keyFindingsGenerator.generate(dataPackage);
    const filePath = path.join(outputDir, 'key_findings.md');
    await fs.writeFile(filePath, findingsContent, 'utf-8');

    const duration = Date.now() - startTime;
    logger.info('Key findings generated successfully', {
      path: filePath,
      duration
    });
  }

  /**
   * Generate data analysis
   */
  async generateDataAnalysis(dataPackage, outputDir) {
    logger.info('Phase 4.5: Generating data analysis...');
    const startTime = Date.now();

    const analysisContent = await this.dataAnalysisGenerator.generate(dataPackage);
    const filePath = path.join(outputDir, 'data_analysis.md');
    await fs.writeFile(filePath, analysisContent, 'utf-8');

    const duration = Date.now() - startTime;
    logger.info('Data analysis generated successfully', {
      path: filePath,
      duration
    });
  }

  /**
   * Generate sources documentation
   */
  async generateSourcesDocumentation(dataPackage, outputDir) {
    logger.info('Phase 4.6: Generating sources documentation...');
    const startTime = Date.now();

    const { sources, annotatedSources } = await this.sourcesDocumentationGenerator.generate(dataPackage);

    const sourcesPath = path.join(outputDir, 'sources.md');
    const annotatedPath = path.join(outputDir, 'annotated_sources.md');

    await fs.writeFile(sourcesPath, sources, 'utf-8');
    await fs.writeFile(annotatedPath, annotatedSources, 'utf-8');

    const duration = Date.now() - startTime;
    logger.info('Sources documentation generated successfully', {
      sourcesPath,
      annotatedPath,
      duration
    });
  }

  /**
   * Generate LaTeX files
   */
  async generateLaTeX(dataPackage, outputDir) {
    logger.info('Phase 4.7: Generating LaTeX files...');
    const startTime = Date.now();

    const { latex, bibtex } = await this.latexGenerator.generate(dataPackage);

    const latexPath = path.join(outputDir, 'report.tex');
    const bibtexPath = path.join(outputDir, 'references.bib');

    await fs.writeFile(latexPath, latex, 'utf-8');
    await fs.writeFile(bibtexPath, bibtex, 'utf-8');

    const duration = Date.now() - startTime;
    logger.info('LaTeX files generated successfully', {
      latexPath,
      bibtexPath,
      duration
    });
  }

  /**
   * Generate complete JSON export
   */
  async generateJSON(dataPackage, outputDir) {
    logger.info('Phase 4.7: Generating JSON export...');
    const startTime = Date.now();

    const jsonData = await this.jsonExporter.generate(dataPackage);
    const filePath = path.join(outputDir, 'complete_data.json');
    await fs.writeFile(filePath, JSON.stringify(jsonData, null, 2), 'utf-8');

    const duration = Date.now() - startTime;
    logger.info('JSON export generated successfully', {
      path: filePath,
      duration
    });
  }

  /**
   * Generate metadata file
   */
  async generateMetadata(dataPackage, phase3Output, phase2Output, phase1Output, outputDir, startTime) {
    const metadata = {
      generation_timestamp: new Date().toISOString(),
      original_query: dataPackage.originalQuery,
      total_sources_analyzed: dataPackage.metrics.totalSources,
      total_facts: dataPackage.metrics.totalFacts,
      total_statistics: dataPackage.metrics.totalStatistics,
      total_quotes: dataPackage.metrics.totalQuotes,
      processing_time: `${Math.round((Date.now() - startTime) / 1000)} seconds`,
      phase_quality_scores: dataPackage.phaseScores,
      source_breakdown: this.getSourceBreakdown(dataPackage.sources)
    };

    const filePath = path.join(outputDir, 'metadata.json');
    await fs.writeFile(filePath, JSON.stringify(metadata, null, 2), 'utf-8');

    logger.info('Metadata generated successfully', { path: filePath });
  }

  getSourceBreakdown(sources) {
    const breakdown = {
      tier1_academic_gov: 0,
      tier2_research_news: 0,
      tier3_general: 0
    };

    sources.forEach(source => {
      if (source.tier === 1) breakdown.tier1_academic_gov++;
      else if (source.tier === 2) breakdown.tier2_research_news++;
      else breakdown.tier3_general++;
    });

    return breakdown;
  }

  calculatePhase4Quality(dataPackage) {
    let score = 0;

    // Completeness (40 points)
    const completeness = this.calculateCompleteness(dataPackage);
    score += Math.round(completeness * 0.4);

    // Citation density (20 points)
    const citationDensity = this.calculateCitationDensity(dataPackage);
    score += Math.round(citationDensity * 0.2);

    // Source quality (20 points)
    const sourceQuality = this.calculateSourceQuality(dataPackage);
    score += Math.round(sourceQuality * 0.2);

    // Structure quality (20 points) - based on template quality
    score += 19; // High quality templates

    return Math.min(score, 100);
  }

  calculateCompleteness(dataPackage) {
    let score = 100;

    if (dataPackage.metrics.totalFacts < 30) score -= 20;
    if (dataPackage.metrics.totalStatistics < 10) score -= 15;
    if (dataPackage.metrics.totalQuotes < 8) score -= 15;
    if (dataPackage.metrics.totalSources < 8) score -= 20;

    return Math.max(score, 0);
  }

  calculateCitationDensity(dataPackage) {
    const totalCitations = dataPackage.metrics.totalFacts +
                          dataPackage.metrics.totalStatistics +
                          dataPackage.metrics.totalQuotes;
    const estimatedWords = dataPackage.metrics.estimatedWords;

    if (estimatedWords === 0) return 0;

    const citationsPerHundredWords = (totalCitations / estimatedWords) * 100;

    // Target: >= 1 citation per 100 words = 100 score
    return Math.min(citationsPerHundredWords * 100, 100);
  }

  calculateSourceQuality(dataPackage) {
    const totalSources = dataPackage.sources.length;
    if (totalSources === 0) return 0;

    const tier1Count = dataPackage.sources.filter(s => s.tier === 1).length;
    const tier2Count = dataPackage.sources.filter(s => s.tier === 2).length;

    const qualityPercentage = ((tier1Count + tier2Count) / totalSources) * 100;

    return qualityPercentage;
  }
}

export default Phase4Orchestrator;
