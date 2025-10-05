import { createModuleLogger } from '../utils/logger.js';

const logger = createModuleLogger('KeyFindingsGenerator');

/**
 * Key Findings Generator
 *
 * Generates bullet-point quick reference document (2-3 pages)
 * - Pure bullet-point format
 * - All 50+ facts listed
 * - Organized by category
 * - Citations included
 * - Quick-scan friendly
 */
class KeyFindingsGenerator {
  constructor() {}

  async generate(dataPackage) {
    logger.info('Generating key findings document...');

    try {
      const sections = [];

      // Title
      sections.push('# Key Research Findings\n');
      sections.push(`**Research Query:** ${dataPackage.originalQuery}\n`);
      sections.push(`**Total Findings:** ${dataPackage.facts.length}\n`);
      sections.push(`**Sources Analyzed:** ${dataPackage.sources.length}\n`);

      // Organize facts by category
      const factsByCategory = this.organizeByCategory(dataPackage.facts);

      // Generate bullet points for each category
      for (const [category, facts] of Object.entries(factsByCategory)) {
        sections.push(`## ${category}\n`);

        facts.forEach(fact => {
          const confidence = fact.confidence ? ` *(${fact.confidence} confidence)*` : '';
          sections.push(`- ${fact.fact}${confidence} [${fact.source}]`);
        });

        sections.push(''); // Blank line between categories
      }

      // Add statistics section
      sections.push('## Key Statistics\n');
      dataPackage.statistics.forEach(stat => {
        sections.push(`- **${stat.value}**: ${stat.context} [${stat.source}]`);
      });

      sections.push(''); // Blank line

      // Add expert quotes section
      sections.push('## Expert Perspectives\n');
      dataPackage.quotes.forEach(quote => {
        sections.push(`- "${quote.quote}" — ${quote.expert} [${quote.source}]`);
      });

      const result = sections.join('\n');

      logger.info('Key findings generated', {
        categories: Object.keys(factsByCategory).length,
        totalFindings: dataPackage.facts.length
      });

      return result;

    } catch (error) {
      logger.error('Failed to generate key findings', { error: error.message });
      throw error;
    }
  }

  organizeByCategory(facts) {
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
}

export default KeyFindingsGenerator;
