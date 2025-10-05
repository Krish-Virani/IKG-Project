import OpenAI from 'openai';
import { createModuleLogger } from '../utils/logger.js';

const logger = createModuleLogger('ExecutiveSummaryGenerator');

/**
 * Executive Summary Generator
 *
 * Generates standalone 1-page executive summary (500-800 words)
 * - Can be read independently
 * - Top 5-7 critical findings
 * - 3-5 most impactful statistics
 * - Clear conclusions
 * - Decision-maker focused
 */
class ExecutiveSummaryGenerator {
  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });
  }

  async generate(dataPackage) {
    logger.info('Generating executive summary...');

    try {
      const topFacts = this.selectTopFindings(dataPackage.facts, 7);
      const topStats = dataPackage.statistics.slice(0, 5);

      const prompt = `You are an expert executive report writer. Create a STANDALONE 1-page Executive Summary (500-800 words) for a research report on: "${dataPackage.originalQuery}"

This summary will be read by decision-makers who may NOT read the full report.

KEY FINDINGS (integrate naturally):
${topFacts.map((f, i) => `${i + 1}. ${f.fact}`).join('\n')}

CRITICAL STATISTICS (integrate naturally):
${topStats.map((s, i) => `${i + 1}. ${s.value}: ${s.context}`).join('\n')}

TOTAL RESEARCH SCOPE:
- ${dataPackage.sources.length} authoritative sources analyzed
- ${dataPackage.facts.length} key facts identified
- ${dataPackage.statistics.length} statistics collected
- ${dataPackage.quotes.length} expert perspectives

REQUIREMENTS:
- MINIMUM 800-1200 words (2+ pages) - BE COMPREHENSIVE!
- Start with "# Executive Summary" heading
- Write 5-7 detailed paragraphs
- First paragraph: High-level overview and context
- Middle paragraphs: ALL top findings and statistics in detail
- Final paragraph: Comprehensive conclusions and recommendations
- Professional, executive-level tone
- No citations needed (standalone document)
- Be specific, detailed, and actionable
- Focus on "so what?" - why this matters
- This is a COMPREHENSIVE executive summary, not brief!

Write a DETAILED, compelling, complete summary that stands alone.`;

      const response = await this.openai.chat.completions.create({
        model: 'gpt-4',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
        max_tokens: 3000
      });

      const summary = response.choices[0].message.content.trim();

      logger.info('Executive summary generated', {
        wordCount: summary.split(/\s+/).length
      });

      return summary;

    } catch (error) {
      logger.error('Failed to generate executive summary', { error: error.message });
      throw error;
    }
  }

  selectTopFindings(facts, count) {
    // Prioritize high-confidence facts
    const highConfidence = facts.filter(f => f.confidence === 'high');
    const mediumConfidence = facts.filter(f => f.confidence === 'medium');

    return [...highConfidence, ...mediumConfidence].slice(0, count);
  }
}

export default ExecutiveSummaryGenerator;
