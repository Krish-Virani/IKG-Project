/**
 * PHASE 3.4: INCREMENTAL SUMMARIZATION
 * GPT-3.5-Turbo powered content summarization for cost efficiency
 */

import OpenAI from 'openai';
import config from '../config/index.js';
import { createModuleLogger } from '../utils/logger.js';

const logger = createModuleLogger('ContentSummarizer');

class ContentSummarizer {
  constructor() {
    this.openai = new OpenAI({
      apiKey: config.api.openai
    });
    this.model = config.models.gpt35;
    this.batchSize = 5; // Summarize 5 contents at a time
  }

  /**
   * Summarize multiple extracted contents
   */
  async summarizeContents(extractions, phase1Output) {
    const startTime = Date.now();

    logger.info('Starting content summarization', {
      totalContents: extractions.length,
      originalQuery: phase1Output.query.original
    });

    try {
      const summaries = [];

      // Process in batches
      for (let i = 0; i < extractions.length; i += this.batchSize) {
        const batch = extractions.slice(i, i + this.batchSize);

        logger.info(`Summarizing batch ${Math.floor(i / this.batchSize) + 1}/${Math.ceil(extractions.length / this.batchSize)}`, {
          batchSize: batch.length
        });

        // Summarize batch in parallel
        const batchPromises = batch.map(extraction =>
          this.summarizeSingle(extraction, phase1Output)
        );

        const batchResults = await Promise.allSettled(batchPromises);

        // Process results
        batchResults.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            summaries.push(result.value);
          } else {
            logger.error('Summarization failed for content', {
              url: batch[index].url,
              error: result.reason.message
            });
            summaries.push({
              url: batch[index].url,
              status: 'failed',
              error: result.reason.message,
              extraction: batch[index]
            });
          }
        });
      }

      const duration = Date.now() - startTime;
      const successfulSummaries = summaries.filter(s => s.status === 'success').length;

      logger.info('Content summarization completed', {
        totalContents: extractions.length,
        successfulSummaries,
        failedSummaries: extractions.length - successfulSummaries,
        duration
      });

      return {
        summaries,
        statistics: {
          totalContents: extractions.length,
          successfulSummaries,
          failedSummaries: extractions.length - successfulSummaries,
          totalKeyFacts: summaries
            .filter(s => s.status === 'success')
            .reduce((sum, s) => sum + (s.keyFacts?.length || 0), 0),
          totalStatistics: summaries
            .filter(s => s.status === 'success')
            .reduce((sum, s) => sum + (s.statistics?.length || 0), 0),
          totalQuotes: summaries
            .filter(s => s.status === 'success')
            .reduce((sum, s) => sum + (s.expertQuotes?.length || 0), 0),
          duration
        }
      };

    } catch (error) {
      logger.error('Content summarization failed', {
        error: error.message
      });
      throw new Error(`Content summarization failed: ${error.message}`);
    }
  }

  /**
   * Summarize single content
   */
  async summarizeSingle(extraction, phase1Output) {
    try {
      // Skip if extraction failed
      if (extraction.status === 'failed') {
        return {
          url: extraction.url,
          status: 'skipped',
          reason: 'Content extraction failed',
          extraction
        };
      }

      logger.info('Summarizing content', {
        url: extraction.url.substring(0, 50),
        contentLength: extraction.content.length,
        chunks: extraction.chunks.length
      });

      // Build context-aware prompt
      const prompt = this.buildSummarizationPrompt(
        extraction.content,
        phase1Output,
        extraction.metadata
      );

      // Call GPT-3.5
      const response = await this.openai.chat.completions.create({
        model: this.model,
        messages: [
          {
            role: 'system',
            content: 'You are a research analyst specializing in extracting key information from academic and professional sources. Your summaries are precise, fact-focused, and preserve all specific data points.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.3,
        max_tokens: 2000
      });

      const result = response.choices[0].message.content;

      // Parse structured summary
      const parsed = this.parseSummaryResponse(result);

      logger.info('Content summarized successfully', {
        url: extraction.url.substring(0, 50),
        keyFacts: parsed.keyFacts.length,
        statistics: parsed.statistics.length,
        quotes: parsed.expertQuotes.length
      });

      return {
        url: extraction.url,
        extraction,
        summary: parsed.summary,
        keyFacts: parsed.keyFacts,
        statistics: parsed.statistics,
        expertQuotes: parsed.expertQuotes,
        insights: parsed.insights,
        limitations: parsed.limitations,
        relevanceScore: this.calculateRelevanceScore(parsed, phase1Output),
        status: 'success'
      };

    } catch (error) {
      logger.error('Summarization failed for content', {
        url: extraction.url,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Build context-aware summarization prompt
   */
  buildSummarizationPrompt(content, phase1Output, metadata) {
    const researchObjectives = phase1Output.enhancement.objectives
      .slice(0, 5)
      .map(obj => obj.objective || obj.description || obj)
      .join('\n- ');

    // Truncate content if too long (max 12000 chars for GPT-3.5 context)
    const truncatedContent = content.length > 12000
      ? content.substring(0, 12000) + '\n\n[Content truncated...]'
      : content;

    return `Analyze this content in the context of the research question: "${phase1Output.query.original}"

Research Objectives:
- ${researchObjectives}

Source: ${metadata.sourceTitle || 'Unknown'}
Domain: ${metadata.sourceDomain || 'Unknown'}
Tier: ${metadata.sourceTier || 'Unknown'}

CONTENT:
${truncatedContent}

Provide a structured summary in the following format:

## SUMMARY
[2-3 paragraph comprehensive summary focusing on relevance to the research question]

## KEY FACTS
[List 5-10 key facts with specific numbers, dates, and data points]
Format each as: "- [Fact] (Confidence: high/medium/low)"

## STATISTICS
[List all quantitative data with context]
Format each as: "- [Value]: [Context] (Date: [if available])"

## EXPERT QUOTES
[List significant quotes from experts or authorities]
Format each as: "- "[Quote]" - [Author/Source]"

## UNIQUE INSIGHTS
[List 3-5 unique insights not commonly found elsewhere]

## LIMITATIONS
[Note any caveats, limitations, or methodological concerns mentioned]

Ensure ALL specific data points, statistics, dates, and quotes are preserved exactly.`;
  }

  /**
   * Parse structured summary response
   */
  parseSummaryResponse(response) {
    const sections = {
      summary: '',
      keyFacts: [],
      statistics: [],
      expertQuotes: [],
      insights: [],
      limitations: []
    };

    // Split by section headers
    const summaryMatch = response.match(/## SUMMARY\s*\n([\s\S]*?)(?=\n## |$)/i);
    if (summaryMatch) {
      sections.summary = summaryMatch[1].trim();
    }

    // Extract key facts
    const keyFactsMatch = response.match(/## KEY FACTS\s*\n([\s\S]*?)(?=\n## |$)/i);
    if (keyFactsMatch) {
      const facts = keyFactsMatch[1].match(/^- (.+)$/gm);
      if (facts) {
        sections.keyFacts = facts.map(fact => {
          const factText = fact.replace(/^- /, '').trim();
          const confidenceMatch = factText.match(/\(Confidence: (high|medium|low)\)/i);
          const confidence = confidenceMatch ? confidenceMatch[1].toLowerCase() : 'medium';
          const factWithoutConfidence = factText.replace(/\(Confidence: (high|medium|low)\)/i, '').trim();

          return {
            fact: factWithoutConfidence,
            confidence,
            directQuote: factText.includes('"')
          };
        });
      }
    }

    // Extract statistics
    const statisticsMatch = response.match(/## STATISTICS\s*\n([\s\S]*?)(?=\n## |$)/i);
    if (statisticsMatch) {
      const stats = statisticsMatch[1].match(/^- (.+)$/gm);
      if (stats) {
        sections.statistics = stats.map(stat => {
          const statText = stat.replace(/^- /, '').trim();
          const parts = statText.split(':');
          const dateMatch = statText.match(/\(Date: ([^)]+)\)/);

          return {
            value: parts[0].trim(),
            context: parts[1] ? parts[1].replace(/\(Date: [^)]+\)/, '').trim() : '',
            date: dateMatch ? dateMatch[1] : null
          };
        });
      }
    }

    // Extract expert quotes
    const quotesMatch = response.match(/## EXPERT QUOTES\s*\n([\s\S]*?)(?=\n## |$)/i);
    if (quotesMatch) {
      const quotes = quotesMatch[1].match(/^- (.+)$/gm);
      if (quotes) {
        sections.expertQuotes = quotes.map(quote => {
          const quoteText = quote.replace(/^- /, '').trim();
          const quoteMatch = quoteText.match(/"([^"]+)"\s*-?\s*(.+)?/);

          if (quoteMatch) {
            return {
              quote: quoteMatch[1],
              source: quoteMatch[2] ? quoteMatch[2].trim() : 'Unknown'
            };
          }
          return { quote: quoteText, source: 'Unknown' };
        });
      }
    }

    // Extract insights
    const insightsMatch = response.match(/## UNIQUE INSIGHTS\s*\n([\s\S]*?)(?=\n## |$)/i);
    if (insightsMatch) {
      const insights = insightsMatch[1].match(/^- (.+)$/gm);
      if (insights) {
        sections.insights = insights.map(insight => insight.replace(/^- /, '').trim());
      }
    }

    // Extract limitations
    const limitationsMatch = response.match(/## LIMITATIONS\s*\n([\s\S]*?)(?=\n## |$)/i);
    if (limitationsMatch) {
      const limitations = limitationsMatch[1].match(/^- (.+)$/gm);
      if (limitations) {
        sections.limitations = limitations.map(limitation => limitation.replace(/^- /, '').trim());
      }
    }

    return sections;
  }

  /**
   * Calculate relevance score based on summary content
   */
  calculateRelevanceScore(parsedSummary, phase1Output) {
    let score = 50; // Base score

    // Key facts quality
    if (parsedSummary.keyFacts.length >= 5) score += 10;
    const highConfidenceFacts = parsedSummary.keyFacts.filter(f => f.confidence === 'high').length;
    score += Math.min(highConfidenceFacts * 2, 10);

    // Statistics presence
    if (parsedSummary.statistics.length > 0) score += 10;
    if (parsedSummary.statistics.length >= 3) score += 5;

    // Expert quotes
    if (parsedSummary.expertQuotes.length > 0) score += 10;

    // Unique insights
    if (parsedSummary.insights.length >= 3) score += 10;

    // Summary quality
    if (parsedSummary.summary.length > 200) score += 5;

    return Math.min(score, 100);
  }
}

export default ContentSummarizer;
