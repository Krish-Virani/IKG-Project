import { createModuleLogger } from '../utils/logger.js';

const logger = createModuleLogger('DataAnalysisGenerator');

/**
 * Data Analysis Generator
 *
 * Generates statistical summary with tables
 * - "By the numbers" overview
 * - Statistics organized by category
 * - Clean markdown tables
 * - Trends identified
 */
class DataAnalysisGenerator {
  constructor() {}

  async generate(dataPackage) {
    logger.info('Generating data analysis document...');

    try {
      const sections = [];

      // Title
      sections.push('# Statistical Summary & Data Analysis\n');
      sections.push(`**Research Query:** ${dataPackage.originalQuery}\n`);

      // By The Numbers section
      sections.push('## By The Numbers\n');
      sections.push(`- **Total Sources Analyzed:** ${dataPackage.metrics.totalSources}`);
      sections.push(`- **Total Key Facts:** ${dataPackage.metrics.totalFacts}`);
      sections.push(`- **Total Statistics:** ${dataPackage.metrics.totalStatistics}`);
      sections.push(`- **Total Expert Quotes:** ${dataPackage.metrics.totalQuotes}`);

      const tier1 = dataPackage.sources.filter(s => s.tier === 1).length;
      const tier2 = dataPackage.sources.filter(s => s.tier === 2).length;
      const tier3 = dataPackage.sources.filter(s => s.tier === 3).length;

      sections.push(`- **Source Quality Distribution:**`);
      sections.push(`  - Tier 1 (Academic/Government): ${tier1} (${Math.round(tier1 / dataPackage.sources.length * 100)}%)`);
      sections.push(`  - Tier 2 (Research/News): ${tier2} (${Math.round(tier2 / dataPackage.sources.length * 100)}%)`);
      sections.push(`  - Tier 3 (General): ${tier3} (${Math.round(tier3 / dataPackage.sources.length * 100)}%)`);

      const avgQualityScore = dataPackage.sources.reduce((sum, s) => sum + (s.qualityScore || 0), 0) / dataPackage.sources.length;
      sections.push(`- **Average Source Quality Score:** ${Math.round(avgQualityScore)}/100\n`);

      // Statistics organized by category
      const statsByCategory = this.organizeStatsByCategory(dataPackage.statistics);

      sections.push('## Key Statistics by Category\n');

      for (const [category, stats] of Object.entries(statsByCategory)) {
        sections.push(`### ${category}\n`);
        sections.push('| Statistic | Value | Context | Source |');
        sections.push('|-----------|-------|---------|--------|');

        stats.forEach((stat, index) => {
          const value = stat.value || 'N/A';
          const context = stat.context || 'No context';
          const source = stat.source || '-';
          sections.push(`| Stat ${index + 1} | ${value} | ${context} | [${source}] |`);
        });

        sections.push('');
      }

      // Source contribution analysis
      sections.push('## Source Contribution Analysis\n');
      sections.push('| Source | Facts | Statistics | Quotes | Total | Quality |');
      sections.push('|--------|-------|------------|--------|-------|---------|');

      dataPackage.sources.forEach(source => {
        const facts = source.contributions?.facts || 0;
        const stats = source.contributions?.statistics || 0;
        const quotes = source.contributions?.quotes || 0;
        const total = facts + stats + quotes;
        const quality = source.qualityScore || 0;

        sections.push(`| Source ${source.id} | ${facts} | ${stats} | ${quotes} | ${total} | ${quality}/100 |`);
      });

      sections.push('');

      // Confidence distribution
      sections.push('## Confidence Level Distribution\n');
      const highConfidence = dataPackage.facts.filter(f => f.confidence === 'high').length;
      const mediumConfidence = dataPackage.facts.filter(f => f.confidence === 'medium').length;
      const lowConfidence = dataPackage.facts.filter(f => f.confidence === 'low').length;

      sections.push('| Confidence Level | Count | Percentage |');
      sections.push('|------------------|-------|------------|');
      sections.push(`| High | ${highConfidence} | ${Math.round(highConfidence / dataPackage.facts.length * 100)}% |`);
      sections.push(`| Medium | ${mediumConfidence} | ${Math.round(mediumConfidence / dataPackage.facts.length * 100)}% |`);
      sections.push(`| Low | ${lowConfidence} | ${Math.round(lowConfidence / dataPackage.facts.length * 100)}% |`);

      const result = sections.join('\n');

      logger.info('Data analysis generated', {
        statisticsCategories: Object.keys(statsByCategory).length,
        totalTables: 4
      });

      return result;

    } catch (error) {
      logger.error('Failed to generate data analysis', { error: error.message });
      throw error;
    }
  }

  organizeStatsByCategory(statistics) {
    const categories = {};

    statistics.forEach(stat => {
      const category = this.categorizeStatistic(stat.context);
      if (!categories[category]) {
        categories[category] = [];
      }
      categories[category].push(stat);
    });

    return categories;
  }

  categorizeStatistic(context) {
    const contextLower = (context || '').toLowerCase();

    if (contextLower.includes('accuracy') || contextLower.includes('performance')) {
      return 'Performance Metrics';
    } else if (contextLower.includes('adoption') || contextLower.includes('usage') || contextLower.includes('rate')) {
      return 'Adoption & Usage';
    } else if (contextLower.includes('cost') || contextLower.includes('economic') || contextLower.includes('financial')) {
      return 'Economic Impact';
    } else if (contextLower.includes('risk') || contextLower.includes('safety') || contextLower.includes('error')) {
      return 'Risk & Safety';
    } else if (contextLower.includes('patient') || contextLower.includes('clinical')) {
      return 'Clinical Outcomes';
    }

    return 'General Statistics';
  }
}

export default DataAnalysisGenerator;
