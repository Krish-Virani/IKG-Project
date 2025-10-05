/**
 * PHASE 3.2: INTELLIGENT URL FILTERING & PRIORITIZATION
 * Multi-tier source classification and quality scoring
 */

import { createModuleLogger } from '../utils/logger.js';

const logger = createModuleLogger('URLFilter');

// Tier 1: Highest Priority Sources (Academic, Government, Research)
const TIER_1_DOMAINS = [
  // Academic
  '.edu',
  'scholar.google.com',
  'pubmed.ncbi.nlm.nih.gov',
  'arxiv.org',
  'researchgate.net',
  'academia.edu',
  'jstor.org',
  'sciencedirect.com',
  'springer.com',
  'nature.com',
  'science.org',
  'cell.com',
  'plos.org',
  'frontiersin.org',
  'wiley.com',

  // Government
  '.gov',
  'who.int',
  'un.org',
  'worldbank.org',
  'imf.org',
  'oecd.org'
];

// Tier 2: High Priority Sources (Established News, Research Firms)
const TIER_2_DOMAINS = [
  // News Outlets
  'reuters.com',
  'bloomberg.com',
  'wsj.com',
  'nytimes.com',
  'economist.com',
  'ft.com',
  'apnews.com',
  'bbc.com',
  'theguardian.com',

  // Research & Think Tanks
  'mckinsey.com',
  'bcg.com',
  'deloitte.com',
  'pwc.com',
  'gartner.com',
  'forrester.com',
  'rand.org',
  'brookings.edu',
  'csis.org',

  // Organizations
  '.org' // General .org (lower than tier 1 .org)
];

// Tier 3: Medium Priority Sources
const TIER_3_DOMAINS = [
  'medium.com',
  'substack.com',
  'wikipedia.org',
  'investopedia.com',
  'techcrunch.com',
  'wired.com',
  'arstechnica.com',
  'technologyreview.com'
];

// Exclude List
const EXCLUDED_DOMAINS = [
  'pinterest.com',
  'instagram.com',
  'facebook.com',
  'twitter.com',
  'reddit.com', // Can be added back if needed for specific queries
  'quora.com',
  'yahoo.com',
  'ask.com'
];

class URLFilter {
  constructor() {
    this.tier1Domains = TIER_1_DOMAINS;
    this.tier2Domains = TIER_2_DOMAINS;
    this.tier3Domains = TIER_3_DOMAINS;
    this.excludedDomains = EXCLUDED_DOMAINS;
  }

  /**
   * Filter and prioritize URLs from search results
   */
  filterAndPrioritize(searchResults) {
    const startTime = Date.now();

    logger.info('Starting URL filtering and prioritization', {
      totalResults: searchResults.length
    });

    try {
      // Filter out excluded domains
      const filtered = searchResults.filter(result =>
        !this.isExcluded(result.url)
      );

      // Add quality scores and tier classifications
      const scored = filtered.map(result => this.scoreResult(result));

      // Sort by priority (tier first, then quality score)
      const prioritized = scored.sort((a, b) => {
        if (a.tier !== b.tier) {
          return a.tier - b.tier; // Lower tier number = higher priority
        }
        return b.qualityScore - a.qualityScore; // Higher score = higher priority
      });

      const duration = Date.now() - startTime;

      logger.info('URL filtering and prioritization completed', {
        originalCount: searchResults.length,
        filteredCount: filtered.length,
        excludedCount: searchResults.length - filtered.length,
        tier1Count: prioritized.filter(r => r.tier === 1).length,
        tier2Count: prioritized.filter(r => r.tier === 2).length,
        tier3Count: prioritized.filter(r => r.tier === 3).length,
        duration
      });

      return {
        results: prioritized,
        statistics: {
          originalCount: searchResults.length,
          filteredCount: filtered.length,
          excludedCount: searchResults.length - filtered.length,
          byTier: {
            tier1: prioritized.filter(r => r.tier === 1).length,
            tier2: prioritized.filter(r => r.tier === 2).length,
            tier3: prioritized.filter(r => r.tier === 3).length
          },
          averageQualityScore: this.calculateAverage(prioritized.map(r => r.qualityScore)),
          duration
        }
      };

    } catch (error) {
      logger.error('URL filtering failed', {
        error: error.message
      });
      throw new Error(`URL filtering failed: ${error.message}`);
    }
  }

  /**
   * Score individual result with quality metrics
   */
  scoreResult(result) {
    const domain = this.extractDomain(result.url);
    const tier = this.classifyTier(domain);

    let qualityScore = 50; // Base score

    // Tier scoring
    if (tier === 1) qualityScore += 30;
    else if (tier === 2) qualityScore += 20;
    else if (tier === 3) qualityScore += 10;

    // Title quality
    if (result.title && result.title.length > 20) qualityScore += 5;
    if (result.title && !this.hasClickbait(result.title)) qualityScore += 5;

    // Description quality
    if (result.description && result.description.length > 100) qualityScore += 5;

    // Content freshness (if available)
    if (result.age) {
      const ageScore = this.calculateFreshnessScore(result.age);
      qualityScore += ageScore;
    }

    // Query alignment
    if (result.queryPriority) {
      qualityScore += Math.min(result.queryPriority, 10);
    }

    // Profile data (if available from Brave)
    if (result.profile && result.profile.name) {
      qualityScore += 5;
    }

    // Cap at 100
    qualityScore = Math.min(qualityScore, 100);

    return {
      ...result,
      domain,
      tier,
      qualityScore,
      filterMetadata: {
        tierReason: this.getTierReason(domain, tier),
        scoreBreakdown: {
          baseTier: tier === 1 ? 30 : tier === 2 ? 20 : 10,
          titleQuality: (result.title && result.title.length > 20 ? 5 : 0) +
                        (result.title && !this.hasClickbait(result.title) ? 5 : 0),
          descriptionQuality: result.description && result.description.length > 100 ? 5 : 0,
          queryAlignment: result.queryPriority ? Math.min(result.queryPriority, 10) : 0
        }
      }
    };
  }

  /**
   * Classify domain into tiers
   */
  classifyTier(domain) {
    // Check Tier 1
    for (const t1Domain of this.tier1Domains) {
      if (domain.includes(t1Domain) || domain.endsWith(t1Domain)) {
        return 1;
      }
    }

    // Check Tier 2
    for (const t2Domain of this.tier2Domains) {
      if (domain.includes(t2Domain) || domain.endsWith(t2Domain)) {
        return 2;
      }
    }

    // Check Tier 3
    for (const t3Domain of this.tier3Domains) {
      if (domain.includes(t3Domain)) {
        return 3;
      }
    }

    // Default: Tier 4 (unclassified)
    return 4;
  }

  /**
   * Check if URL should be excluded
   */
  isExcluded(url) {
    const domain = this.extractDomain(url);

    for (const excludedDomain of this.excludedDomains) {
      if (domain.includes(excludedDomain)) {
        return true;
      }
    }

    // Exclude PDFs over 50MB (can't determine size easily, so skip for now)
    // Exclude paywalled sites (complex detection, skip for now)

    return false;
  }

  /**
   * Extract domain from URL
   */
  extractDomain(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.toLowerCase();
    } catch (error) {
      return url.toLowerCase();
    }
  }

  /**
   * Check for clickbait indicators
   */
  hasClickbait(title) {
    const clickbaitPatterns = [
      /you won't believe/i,
      /shocking/i,
      /mind.?blown/i,
      /this one trick/i,
      /doctors hate/i,
      /number \d+ will/i
    ];

    return clickbaitPatterns.some(pattern => pattern.test(title));
  }

  /**
   * Calculate freshness score based on age
   */
  calculateFreshnessScore(age) {
    // Age is typically in format like "3 days ago", "2 months ago"
    if (!age) return 0;

    const ageLower = age.toLowerCase();

    if (ageLower.includes('hour') || ageLower.includes('today')) return 5;
    if (ageLower.includes('day') || ageLower.includes('yesterday')) return 4;
    if (ageLower.includes('week')) return 3;
    if (ageLower.includes('month')) return 2;
    if (ageLower.includes('year')) return 1;

    return 0;
  }

  /**
   * Get tier reason for transparency
   */
  getTierReason(domain, tier) {
    if (tier === 1) {
      if (domain.endsWith('.edu')) return 'Academic institution';
      if (domain.endsWith('.gov')) return 'Government source';
      if (domain.includes('scholar.google')) return 'Academic search engine';
      if (domain.includes('pubmed') || domain.includes('arxiv')) return 'Research database';
      return 'Tier 1 research/academic source';
    }
    if (tier === 2) {
      if (domain.includes('reuters') || domain.includes('bloomberg')) return 'Established news outlet';
      if (domain.includes('mckinsey') || domain.includes('gartner')) return 'Research firm';
      return 'Tier 2 credible source';
    }
    if (tier === 3) return 'Tier 3 general source';
    return 'Unclassified source';
  }

  /**
   * Calculate average
   */
  calculateAverage(numbers) {
    if (numbers.length === 0) return 0;
    return numbers.reduce((sum, n) => sum + n, 0) / numbers.length;
  }

  /**
   * Get filter statistics
   */
  getFilterStats() {
    return {
      tier1Domains: this.tier1Domains.length,
      tier2Domains: this.tier2Domains.length,
      tier3Domains: this.tier3Domains.length,
      excludedDomains: this.excludedDomains.length
    };
  }
}

export default URLFilter;
