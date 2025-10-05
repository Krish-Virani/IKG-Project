import { createModuleLogger } from '../utils/logger.js';

const logger = createModuleLogger('SourcesDocumentationGenerator');

/**
 * Sources Documentation Generator
 *
 * Generates two files:
 * 1. sources.md - Clean bibliography with all URLs
 * 2. annotated_sources.md - Detailed source analysis with contributions
 */
class SourcesDocumentationGenerator {
  constructor() {}

  async generate(dataPackage) {
    logger.info('Generating sources documentation...');

    try {
      const sources = await this.generateSourcesList(dataPackage);
      const annotatedSources = await this.generateAnnotatedSources(dataPackage);

      logger.info('Sources documentation generated', {
        totalSources: dataPackage.sources.length
      });

      return { sources, annotatedSources };

    } catch (error) {
      logger.error('Failed to generate sources documentation', { error: error.message });
      throw error;
    }
  }

  /**
   * Generate clean sources.md bibliography
   */
  async generateSourcesList(dataPackage) {
    const sections = [];

    sections.push('# Research Sources\n');
    sections.push(`**Total Sources:** ${dataPackage.sources.length}\n`);
    sections.push(`**Research Query:** ${dataPackage.originalQuery}\n`);

    // Group by tier
    const tier1 = dataPackage.sources.filter(s => s.tier === 1);
    const tier2 = dataPackage.sources.filter(s => s.tier === 2);
    const tier3 = dataPackage.sources.filter(s => s.tier === 3);

    if (tier1.length > 0) {
      sections.push('## Academic & Government Sources (Tier 1)\n');
      tier1.forEach(source => {
        sections.push(`**[${source.id}]** ${source.title}`);
        sections.push(`- **URL:** ${source.url}`);
        sections.push(`- **Type:** ${source.type}`);
        sections.push(`- **Accessed:** ${source.accessed}`);
        sections.push(`- **Quality Score:** ${source.qualityScore}/100\n`);
      });
    }

    if (tier2.length > 0) {
      sections.push('## Research Institutions & News (Tier 2)\n');
      tier2.forEach(source => {
        sections.push(`**[${source.id}]** ${source.title}`);
        sections.push(`- **URL:** ${source.url}`);
        sections.push(`- **Type:** ${source.type}`);
        sections.push(`- **Accessed:** ${source.accessed}`);
        sections.push(`- **Quality Score:** ${source.qualityScore}/100\n`);
      });
    }

    if (tier3.length > 0) {
      sections.push('## General Sources (Tier 3)\n');
      tier3.forEach(source => {
        sections.push(`**[${source.id}]** ${source.title}`);
        sections.push(`- **URL:** ${source.url}`);
        sections.push(`- **Type:** ${source.type}`);
        sections.push(`- **Accessed:** ${source.accessed}`);
        sections.push(`- **Quality Score:** ${source.qualityScore}/100\n`);
      });
    }

    return sections.join('\n');
  }

  /**
   * Generate annotated_sources.md with detailed analysis
   */
  async generateAnnotatedSources(dataPackage) {
    const sections = [];

    sections.push('# Annotated Bibliography\n');
    sections.push(`**Research Query:** ${dataPackage.originalQuery}\n`);
    sections.push('This document provides detailed information about each source and its contributions to the research.\n');

    dataPackage.sources.forEach(source => {
      sections.push(`## Source [${source.id}]: ${source.title}\n`);

      // Metadata
      sections.push(`**URL:** ${source.url}\n`);
      sections.push(`**Type:** ${this.getSourceTypeDescription(source.type)}\n`);
      sections.push(`**Tier:** ${source.tier} (${this.getTierDescription(source.tier)})\n`);
      sections.push(`**Accessed:** ${source.accessed}\n`);
      sections.push(`**Quality Score:** ${source.qualityScore}/100\n`);

      // Contributions
      sections.push(`**Key Contributions to Research:**`);
      sections.push(`- Contributed ${source.contributions.facts} key facts`);
      sections.push(`- Provided ${source.contributions.statistics} statistics`);
      sections.push(`- Included ${source.contributions.quotes} expert quotes`);
      sections.push(`- **Total Data Points:** ${source.contributions.facts + source.contributions.statistics + source.contributions.quotes}\n`);

      // Relevance assessment
      const relevance = this.assessRelevance(source);
      sections.push(`**Relevance:** ${relevance}\n`);

      // Summary if available
      const summary = dataPackage.summaries.find(s => s.url === source.url);
      if (summary && summary.summary) {
        const summaryText = summary.summary.substring(0, 300);
        sections.push(`**Summary:** ${summaryText}${summary.summary.length > 300 ? '...' : ''}\n`);
      }

      // Specific contributions
      if (source.contributions.facts > 0 || source.contributions.statistics > 0 || source.contributions.quotes > 0) {
        sections.push(`**Specific Contributions:**\n`);

        // List facts from this source
        const sourceFacts = dataPackage.facts.filter(f => f.source === source.id).slice(0, 3);
        if (sourceFacts.length > 0) {
          sections.push('*Key Facts:*');
          sourceFacts.forEach(fact => {
            sections.push(`- ${fact.fact}`);
          });
          sections.push('');
        }

        // List statistics from this source
        const sourceStats = dataPackage.statistics.filter(s => s.source === source.id).slice(0, 2);
        if (sourceStats.length > 0) {
          sections.push('*Statistics:*');
          sourceStats.forEach(stat => {
            sections.push(`- ${stat.value}: ${stat.context}`);
          });
          sections.push('');
        }

        // List quotes from this source
        const sourceQuotes = dataPackage.quotes.filter(q => q.source === source.id).slice(0, 1);
        if (sourceQuotes.length > 0) {
          sections.push('*Expert Quotes:*');
          sourceQuotes.forEach(quote => {
            sections.push(`- "${quote.quote}" — ${quote.expert}`);
          });
          sections.push('');
        }
      }

      sections.push('---\n');
    });

    return sections.join('\n');
  }

  getSourceTypeDescription(type) {
    const descriptions = {
      'academic': 'Peer-reviewed academic source',
      'news': 'News outlet',
      'research_institution': 'Research institution',
      'general': 'General web source'
    };

    return descriptions[type] || 'Web source';
  }

  getTierDescription(tier) {
    if (tier === 1) return 'Premium - Academic/Government';
    if (tier === 2) return 'High Quality - Research/News';
    return 'General';
  }

  assessRelevance(source) {
    const totalContributions = source.contributions.facts + source.contributions.statistics + source.contributions.quotes;

    if (totalContributions >= 10) return 'Very High - Major contributor to research findings';
    if (totalContributions >= 5) return 'High - Significant contributor with multiple data points';
    if (totalContributions >= 2) return 'Medium - Provided supporting evidence';
    return 'Low - Minimal contribution';
  }
}

export default SourcesDocumentationGenerator;
