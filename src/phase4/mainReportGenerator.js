import OpenAI from 'openai';
import { createModuleLogger } from '../utils/logger.js';

const logger = createModuleLogger('MainReportGenerator');

/**
 * Main Report Generator
 *
 * Generates comprehensive 20-30 page research report with:
 * - Professional academic structure
 * - Inline citations [1], [2], [3]
 * - All facts, statistics, and quotes integrated naturally
 * - Graduate-level writing but accessible
 * - Complete references section
 */
class MainReportGenerator {
  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });
  }

  /**
   * Generate comprehensive main report
   *
   * @param {Object} dataPackage - Complete data from Phase 1-3
   * @returns {String} Complete markdown report with inline citations
   */
  async generate(dataPackage) {
    logger.info('Starting main report generation', {
      totalFacts: dataPackage.facts.length,
      totalStats: dataPackage.statistics.length,
      totalQuotes: dataPackage.quotes.length,
      totalSources: dataPackage.sources.length
    });

    try {
      // Organize facts by category for better structure
      const factsByCategory = this.organizeFactsByCategory(dataPackage.facts);

      // Build the complete report
      const report = await this.buildCompleteReport(dataPackage, factsByCategory);

      logger.info('Main report generated successfully', {
        wordCount: report.split(/\s+/).length,
        citationCount: (report.match(/\[\d+\]/g) || []).length
      });

      return report;

    } catch (error) {
      logger.error('Failed to generate main report', {
        error: error.message,
        stack: error.stack
      });
      throw error;
    }
  }

  /**
   * Organize facts into categories for structured presentation
   */
  organizeFactsByCategory(facts) {
    const categories = {};

    facts.forEach(fact => {
      const category = fact.category || 'General';
      if (!categories[category]) {
        categories[category] = [];
      }
      categories[category].push(fact);
    });

    return categories;
  }

  /**
   * Build complete report with all sections
   */
  async buildCompleteReport(dataPackage, factsByCategory) {
    const sections = [];

    // Title and metadata
    sections.push(this.buildTitle(dataPackage));

    // Executive Summary
    sections.push(await this.buildExecutiveSummarySection(dataPackage));

    // Introduction & Background
    sections.push(await this.buildIntroduction(dataPackage));

    // Methodology
    sections.push(this.buildMethodology(dataPackage));

    // Key Findings (main content - organized by categories)
    sections.push(await this.buildKeyFindingsSection(dataPackage, factsByCategory));

    // Statistical Evidence & Data Analysis
    sections.push(await this.buildStatisticalEvidenceSection(dataPackage));

    // Expert Perspectives
    sections.push(await this.buildExpertPerspectivesSection(dataPackage));

    // Implications & Insights
    sections.push(await this.buildImplicationsSection(dataPackage));

    // Conclusion
    sections.push(await this.buildConclusion(dataPackage));

    // References
    sections.push(this.buildReferences(dataPackage));

    return sections.join('\n\n---\n\n');
  }

  /**
   * Build title and header
   */
  buildTitle(dataPackage) {
    const title = `# Comprehensive Research Report: ${dataPackage.originalQuery}`;
    const metadata = `
**Research Date:** ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}

**Total Sources Analyzed:** ${dataPackage.sources.length}

**Research Methodology:** Multi-phase AI-powered analysis combining GPT-4, Claude-3-Opus, Brave Search API, and Jina Reader API
`;

    return title + '\n' + metadata;
  }

  /**
   * Build executive summary section
   */
  async buildExecutiveSummarySection(dataPackage) {
    logger.info('Generating executive summary section...');

    const topFacts = dataPackage.facts.slice(0, 7);
    const topStats = dataPackage.statistics.slice(0, 5);

    const prompt = `You are an expert research report writer. Create a comprehensive Executive Summary section (2-3 paragraphs, ~400 words) for a research report on: "${dataPackage.originalQuery}"

Based on these key findings:
${topFacts.map((f, i) => `- ${f.fact} [${f.source}]`).join('\n')}

And these statistics:
${topStats.map((s, i) => `- ${s.value}: ${s.context} [${s.source}]`).join('\n')}

REQUIREMENTS:
- Write 2-3 comprehensive paragraphs
- Professional, academic tone
- Include inline citations like [1], [2], [3]
- Summarize the most critical findings
- Provide clear overview of the research landscape
- Be specific and data-driven

Write ONLY the executive summary content, starting with "## Executive Summary" heading.`;

    const response = await this.openai.chat.completions.create({
      model: 'gpt-4',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 2000
    });

    return response.choices[0].message.content.trim();
  }

  /**
   * Build introduction section
   */
  async buildIntroduction(dataPackage) {
    logger.info('Generating introduction section...');

    const prompt = `You are an expert research report writer. Create a comprehensive Introduction & Background section for a research report on: "${dataPackage.originalQuery}"

Research scope included:
- ${dataPackage.scope?.primaryTopics?.length || 0} primary research topics
- ${dataPackage.generatedQueries.length} search strategies
- ${dataPackage.sources.length} authoritative sources analyzed

REQUIREMENTS:
- 3-4 paragraphs (~600-800 words)
- Explain the importance and context of this research question
- Provide background on the topic
- Outline the scope of the research
- Establish why this research matters
- Professional, academic tone
- Graduate-level writing but accessible

Write ONLY the introduction content, starting with "## Introduction & Background" heading.`;

    const response = await this.openai.chat.completions.create({
      model: 'gpt-4',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 3500
    });

    return response.choices[0].message.content.trim();
  }

  /**
   * Build methodology section (template-based, no AI needed)
   */
  buildMethodology(dataPackage) {
    return `## Methodology

This research employed a systematic, multi-phase approach leveraging state-of-the-art AI models and premium data sources to ensure comprehensive coverage and analytical rigor.

### Data Collection Approach

**Phase 1: Query Processing & Intelligence**
- Advanced NLP validation using natural language processing libraries
- Query enhancement via GPT-4 to identify optimal research objectives
- Strategic scope definition using Claude-3-Opus (Anthropic) via OpenRouter API
- Generated ${dataPackage.scope?.researchObjectives?.length || 0} specific research objectives and ${dataPackage.scope?.perspectives?.length || 0} analytical perspectives

**Phase 2: Search Strategy Generation**
- Multi-dimensional query decomposition using GPT-4
- ${dataPackage.generatedQueries.length} targeted search queries generated across ${this.countQueryTypes(dataPackage.generatedQueries)} query types:
  - Factual queries (30%): Direct information retrieval
  - Analytical queries (25%): Pattern and relationship analysis
  - Contextual queries (20%): Background and environmental factors
  - Expert queries (15%): Authority perspectives and opinions
  - Contrarian queries (10%): Alternative viewpoints and criticisms

**Phase 3: Intelligent Data Collection**
- Brave Search API for comprehensive web search (${dataPackage.sources.length} searches executed)
- 3-tier source prioritization:
  - **Tier 1** (Premium): .edu, .gov domains, academic journals (${this.countTier(dataPackage.sources, 1)} sources)
  - **Tier 2** (High Quality): Major news outlets, research institutions (${this.countTier(dataPackage.sources, 2)} sources)
  - **Tier 3** (General): Other reputable sources (${this.countTier(dataPackage.sources, 3)} sources)
- Jina Reader API for clean content extraction
- GPT-3.5-Turbo for structured summarization with confidence scoring

### Source Selection Criteria

Sources were evaluated based on:
1. **Authority**: Domain reputation (.edu, .gov, academic institutions)
2. **Recency**: Publication and last-update dates
3. **Relevance**: Alignment with research objectives
4. **Quality**: Content depth, citations, expert authorship

### Analysis Framework

Each source was analyzed to extract:
- **Key Facts**: Verifiable claims with confidence levels (high/medium/low)
- **Statistics**: Quantitative data with context and dates
- **Expert Quotes**: Authoritative perspectives with attribution
- **Insights**: Analytical observations and implications

### Limitations & Disclaimers

- Research limited to publicly available web sources
- Analysis based on ${dataPackage.sources.length} sources; broader coverage may yield additional insights
- AI-generated summaries reviewed but not independently fact-checked
- Findings represent snapshot as of ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
- Source quality varies; tier 1 sources prioritized for critical claims`;
  }

  countQueryTypes(queries) {
    const types = new Set(queries.map(q => q.type));
    return types.size;
  }

  countTier(sources, tier) {
    return sources.filter(s => s.tier === tier).length;
  }

  /**
   * Build key findings section with AI-generated analysis
   */
  async buildKeyFindingsSection(dataPackage, factsByCategory) {
    logger.info('Generating key findings section...');

    const sections = ['## Key Findings\n'];

    // Process each category
    for (const [category, facts] of Object.entries(factsByCategory)) {
      logger.info(`Generating section for category: ${category}`);

      const categoryStats = dataPackage.statistics.filter(s =>
        facts.some(f => f.source === s.source)
      ).slice(0, 3);

      const categoryQuotes = dataPackage.quotes.filter(q =>
        facts.some(f => f.source === q.source)
      ).slice(0, 2);

      const prompt = `You are an expert research analyst. Write a comprehensive subsection about "${category}" for a research report on "${dataPackage.originalQuery}".

Key facts to integrate:
${facts.slice(0, 20).map(f => `- ${f.fact} [${f.source}]`).join('\n')}

${categoryStats.length > 0 ? `Relevant statistics:\n${categoryStats.map(s => `- ${s.value}: ${s.context} [${s.source}]`).join('\n')}` : ''}

${categoryQuotes.length > 0 ? `Expert perspectives:\n${categoryQuotes.map(q => `- "${q.quote}" - ${q.expert} [${q.source}]`).join('\n')}` : ''}

REQUIREMENTS:
- Write 2-3 comprehensive paragraphs (~400-600 words)
- Integrate ALL facts naturally with inline citations [1], [2], etc.
- Weave in statistics and quotes where relevant
- Professional, analytical tone
- Clear topic sentences and logical flow
- Explain significance and implications
- Use the EXACT citation numbers provided in brackets

Start with "### ${category}" heading.`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 3000
      });

      sections.push(response.choices[0].message.content.trim());

      // Rate limit: small delay between API calls
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    return sections.join('\n\n');
  }

  /**
   * Build statistical evidence section
   */
  async buildStatisticalEvidenceSection(dataPackage) {
    logger.info('Generating statistical evidence section...');

    const stats = dataPackage.statistics;

    // Group statistics by category
    const statsByCategory = {};
    stats.forEach(stat => {
      const category = this.categorizeStat(stat.context);
      if (!statsByCategory[category]) statsByCategory[category] = [];
      statsByCategory[category].push(stat);
    });

    const sections = ['## Statistical Evidence & Data Analysis\n'];

    sections.push('This section presents the quantitative findings from the research, organized by thematic area.\n');

    // Create table for each category
    for (const [category, categoryStats] of Object.entries(statsByCategory)) {
      sections.push(`### ${category}\n`);

      sections.push('| Statistic | Context | Source |');
      sections.push('|-----------|---------|--------|');

      categoryStats.forEach(stat => {
        sections.push(`| ${stat.value} | ${stat.context} | [${stat.source}] |`);
      });

      sections.push('');
    }

    return sections.join('\n');
  }

  categorizeStat(context) {
    const contextLower = context.toLowerCase();

    if (contextLower.includes('accuracy') || contextLower.includes('performance')) {
      return 'Performance Metrics';
    } else if (contextLower.includes('adoption') || contextLower.includes('usage')) {
      return 'Adoption & Usage';
    } else if (contextLower.includes('cost') || contextLower.includes('economic')) {
      return 'Economic Impact';
    } else if (contextLower.includes('risk') || contextLower.includes('safety')) {
      return 'Risk & Safety';
    }

    return 'General Statistics';
  }

  /**
   * Build expert perspectives section
   */
  async buildExpertPerspectivesSection(dataPackage) {
    logger.info('Generating expert perspectives section...');

    const quotes = dataPackage.quotes;

    const prompt = `You are an expert research writer. Create a comprehensive "Expert Perspectives" section for a research report on "${dataPackage.originalQuery}".

Expert quotes to integrate:
${quotes.map(q => `- "${q.quote}" - ${q.expert} [${q.source}]`).join('\n')}

REQUIREMENTS:
- Write 2-3 paragraphs (~500-700 words)
- Integrate ALL expert quotes naturally with inline citations
- Group similar perspectives together
- Highlight areas of consensus and divergence
- Professional, analytical tone
- Explain significance of expert opinions

Start with "## Expert Perspectives" heading.`;

    const response = await this.openai.chat.completions.create({
      model: 'gpt-4',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 3500
    });

    return response.choices[0].message.content.trim();
  }

  /**
   * Build implications section
   */
  async buildImplicationsSection(dataPackage) {
    logger.info('Generating implications section...');

    const topFacts = dataPackage.facts.filter(f => f.confidence === 'high').slice(0, 10);
    const topStats = dataPackage.statistics.slice(0, 5);

    const prompt = `You are an expert research analyst. Create a comprehensive "Implications & Insights" section for a research report on "${dataPackage.originalQuery}".

Based on these high-confidence findings:
${topFacts.map(f => `- ${f.fact} [${f.source}]`).join('\n')}

And key statistics:
${topStats.map(s => `- ${s.value}: ${s.context} [${s.source}]`).join('\n')}

REQUIREMENTS:
- Write 3-4 paragraphs (~700-1000 words)
- Discuss practical implications of the findings
- Provide theoretical insights
- Suggest recommendations where appropriate
- Connect findings to broader context
- Professional, forward-looking tone
- Include citations where relevant

Start with "## Implications & Insights" heading.`;

    const response = await this.openai.chat.completions.create({
      model: 'gpt-4',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 4000
    });

    return response.choices[0].message.content.trim();
  }

  /**
   * Build conclusion section
   */
  async buildConclusion(dataPackage) {
    logger.info('Generating conclusion section...');

    const prompt = `You are an expert research writer. Create a comprehensive "Conclusion" section for a research report on "${dataPackage.originalQuery}".

The research analyzed ${dataPackage.sources.length} sources and generated:
- ${dataPackage.facts.length} key facts
- ${dataPackage.statistics.length} statistics
- ${dataPackage.quotes.length} expert perspectives

REQUIREMENTS:
- Write 2-3 paragraphs (~400-600 words)
- Summarize main takeaways
- Acknowledge research limitations
- Suggest directions for future research
- Provide clear, actionable conclusions
- Professional, authoritative tone

Start with "## Conclusion" heading.`;

    const response = await this.openai.chat.completions.create({
      model: 'gpt-4',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 3000
    });

    return response.choices[0].message.content.trim();
  }

  /**
   * Build references section
   */
  buildReferences(dataPackage) {
    const sections = ['## References\n'];

    dataPackage.sources.forEach(source => {
      const tierLabel = source.tier === 1 ? '(Tier 1 - Academic/Government)' :
                       source.tier === 2 ? '(Tier 2 - Research/News)' :
                       '(Tier 3 - General)';

      sections.push(`[${source.id}] ${source.title} ${tierLabel}`);
      sections.push(`    ${source.url}`);
      sections.push(`    Accessed: ${source.accessed}`);
      sections.push(`    Quality Score: ${source.qualityScore}/100\n`);
    });

    return sections.join('\n');
  }
}

export default MainReportGenerator;
