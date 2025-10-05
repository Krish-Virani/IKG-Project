/**
 * PHASE 3.3: CONTENT EXTRACTION & PROCESSING
 * Jina Reader API integration for clean content extraction
 */

import axios from 'axios';
import config from '../config/index.js';
import { createModuleLogger } from '../utils/logger.js';

const logger = createModuleLogger('ContentExtractor');

class ContentExtractor {
  constructor() {
    this.apiKey = config.api.jina;
    this.baseUrl = 'https://r.jina.ai';
    this.maxContentLength = 100000; // 100k characters
    this.chunkSize = 15000; // 15k characters per chunk (approx 3000 tokens)
    this.retryAttempts = 3;
    this.retryDelay = 1000;
    this.batchSize = 5; // Process 5 URLs at a time
  }

  /**
   * Extract content from multiple URLs in parallel
   */
  async extractContent(urls) {
    const startTime = Date.now();

    logger.info('Starting content extraction', {
      totalUrls: urls.length,
      batchSize: this.batchSize
    });

    try {
      const results = [];

      // Process URLs in batches
      for (let i = 0; i < urls.length; i += this.batchSize) {
        const batch = urls.slice(i, i + this.batchSize);

        logger.info(`Processing batch ${Math.floor(i / this.batchSize) + 1}/${Math.ceil(urls.length / this.batchSize)}`, {
          batchSize: batch.length
        });

        // Execute batch in parallel
        const batchPromises = batch.map(url =>
          this.extractSingle(url)
        );

        const batchResults = await Promise.allSettled(batchPromises);

        // Process results
        batchResults.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            results.push(result.value);
          } else {
            logger.error('Content extraction failed for URL', {
              url: batch[index].url,
              error: result.reason.message
            });
            results.push({
              url: batch[index].url,
              urlData: batch[index],
              status: 'failed',
              error: result.reason.message
            });
          }
        });

        // Wait between batches
        if (i + this.batchSize < urls.length) {
          await this.sleep(500); // 500ms between batches
        }
      }

      const duration = Date.now() - startTime;
      const successfulExtractions = results.filter(r => r.status === 'success').length;
      const totalContentLength = results
        .filter(r => r.status === 'success')
        .reduce((sum, r) => sum + (r.content?.length || 0), 0);

      logger.info('Content extraction completed', {
        totalUrls: urls.length,
        successfulExtractions,
        failedExtractions: urls.length - successfulExtractions,
        totalContentLength,
        averageContentLength: totalContentLength / successfulExtractions,
        duration
      });

      return {
        extractions: results,
        statistics: {
          totalUrls: urls.length,
          successfulExtractions,
          failedExtractions: urls.length - successfulExtractions,
          totalContentLength,
          averageContentLength: Math.round(totalContentLength / successfulExtractions),
          totalChunks: results
            .filter(r => r.status === 'success')
            .reduce((sum, r) => sum + (r.chunks?.length || 0), 0),
          duration
        }
      };

    } catch (error) {
      logger.error('Content extraction failed', {
        error: error.message
      });
      throw new Error(`Content extraction failed: ${error.message}`);
    }
  }

  /**
   * Extract content from single URL with retry logic
   */
  async extractSingle(urlData, attempt = 1) {
    try {
      const url = typeof urlData === 'string' ? urlData : urlData.url;
      const jinaUrl = `${this.baseUrl}/${url}`;

      logger.info('Extracting content', {
        url: url.substring(0, 50),
        attempt
      });

      const response = await axios.get(jinaUrl, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'X-Return-Format': 'markdown',
          'X-With-Generated-Alt': 'true'
        },
        timeout: 30000, // 30 second timeout
        maxContentLength: this.maxContentLength
      });

      // Process the extracted content
      const processed = this.processContent(response.data, urlData, url);

      logger.info('Content extracted successfully', {
        url: url.substring(0, 50),
        contentLength: processed.content.length,
        wordCount: processed.metadata.wordCount,
        qualityScore: processed.metadata.qualityScore
      });

      return processed;

    } catch (error) {
      if (attempt < this.retryAttempts) {
        const delay = this.retryDelay * Math.pow(2, attempt - 1);
        const url = typeof urlData === 'string' ? urlData : urlData.url;

        logger.warn(`Content extraction failed, retrying in ${delay}ms (attempt ${attempt}/${this.retryAttempts})`, {
          url: url.substring(0, 50),
          error: error.message
        });

        await this.sleep(delay);
        return this.extractSingle(urlData, attempt + 1);
      }

      logger.error('Content extraction failed after all retries', {
        url: typeof urlData === 'string' ? urlData : urlData.url,
        error: error.message
      });
      throw error;
    }
  }

  /**
   * Process and clean extracted content
   */
  processContent(rawContent, urlData, url) {
    // Clean content
    let content = this.cleanContent(rawContent);

    // Extract metadata
    const metadata = this.extractMetadata(content, urlData);

    // Chunk content if needed
    const chunks = this.chunkContent(content);

    // Calculate quality score
    const qualityScore = this.calculateQualityScore(content, metadata, urlData);

    return {
      url,
      urlData: urlData || {},
      content,
      chunks,
      metadata: {
        ...metadata,
        qualityScore,
        extractedAt: new Date().toISOString()
      },
      status: 'success'
    };
  }

  /**
   * Clean and format content
   */
  cleanContent(content) {
    if (typeof content !== 'string') {
      content = JSON.stringify(content);
    }

    // Remove excessive newlines
    content = content.replace(/\n{4,}/g, '\n\n\n');

    // Fix encoding issues
    content = content.replace(/â€™/g, "'");
    content = content.replace(/â€œ/g, '"');
    content = content.replace(/â€/g, '"');
    content = content.replace(/â€"/g, '—');

    // Remove ads and navigation patterns (common patterns)
    const adsPatterns = [
      /Advertisement\s*\n/gi,
      /Skip to (content|main|navigation)\s*\n/gi,
      /Share on (Facebook|Twitter|LinkedIn)\s*\n/gi,
      /Click here to subscribe\s*\n/gi
    ];

    for (const pattern of adsPatterns) {
      content = content.replace(pattern, '');
    }

    // Trim whitespace
    content = content.trim();

    return content;
  }

  /**
   * Extract metadata from content
   */
  extractMetadata(content, urlData) {
    const metadata = {};

    // Word count
    metadata.wordCount = content.split(/\s+/).length;

    // Extract date from content (simple heuristic)
    const datePattern = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4}\b/i;
    const dateMatch = content.match(datePattern);
    metadata.publicationDate = dateMatch ? dateMatch[0] : null;

    // Extract author (look for "By [Name]" pattern)
    const authorPattern = /\bBy ([A-Z][a-z]+ [A-Z][a-z]+(?:,? (?:and|&) [A-Z][a-z]+ [A-Z][a-z]+)?)\b/;
    const authorMatch = content.match(authorPattern);
    metadata.author = authorMatch ? authorMatch[1] : null;

    // Count headings
    metadata.headingCount = (content.match(/^#{1,6} /gm) || []).length;

    // Count lists
    metadata.listCount = (content.match(/^[-*+] /gm) || []).length;

    // Count tables
    metadata.tableCount = (content.match(/\|.*\|/g) || []).length;

    // Has code blocks
    metadata.hasCodeBlocks = content.includes('```');

    // Incorporate urlData metadata if available
    if (urlData) {
      metadata.sourceTitle = urlData.title;
      metadata.sourceDomain = urlData.domain;
      metadata.sourceTier = urlData.tier;
      metadata.sourceDescription = urlData.description;
    }

    return metadata;
  }

  /**
   * Chunk content into smaller segments
   */
  chunkContent(content) {
    if (content.length <= this.chunkSize) {
      return [{ index: 0, content, length: content.length }];
    }

    const chunks = [];
    let currentChunk = '';
    let chunkIndex = 0;

    // Split by paragraphs
    const paragraphs = content.split('\n\n');

    for (const paragraph of paragraphs) {
      if (currentChunk.length + paragraph.length > this.chunkSize) {
        // Save current chunk
        if (currentChunk.trim()) {
          chunks.push({
            index: chunkIndex++,
            content: currentChunk.trim(),
            length: currentChunk.length
          });
        }
        // Start new chunk
        currentChunk = paragraph;
      } else {
        currentChunk += '\n\n' + paragraph;
      }
    }

    // Add final chunk
    if (currentChunk.trim()) {
      chunks.push({
        index: chunkIndex,
        content: currentChunk.trim(),
        length: currentChunk.length
      });
    }

    return chunks;
  }

  /**
   * Calculate content quality score
   */
  calculateQualityScore(content, metadata, urlData) {
    let score = 50; // Base score

    // Word count (ideal range: 500-5000 words)
    if (metadata.wordCount >= 500 && metadata.wordCount <= 5000) {
      score += 15;
    } else if (metadata.wordCount > 200 && metadata.wordCount < 10000) {
      score += 10;
    } else if (metadata.wordCount < 200) {
      score -= 10; // Too short
    }

    // Structure quality
    if (metadata.headingCount > 0) score += 5;
    if (metadata.headingCount >= 3) score += 5;
    if (metadata.listCount > 0) score += 3;
    if (metadata.tableCount > 0) score += 3;

    // Metadata completeness
    if (metadata.author) score += 5;
    if (metadata.publicationDate) score += 5;

    // Source tier (from URL filter)
    if (urlData && urlData.tier) {
      if (urlData.tier === 1) score += 10;
      else if (urlData.tier === 2) score += 7;
      else if (urlData.tier === 3) score += 4;
    }

    // Content density (avoid mostly whitespace)
    const contentDensity = content.replace(/\s/g, '').length / content.length;
    if (contentDensity > 0.7) score += 5;

    return Math.min(Math.max(score, 0), 100);
  }

  /**
   * Sleep utility
   */
  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export default ContentExtractor;
