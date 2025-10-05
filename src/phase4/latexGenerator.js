import OpenAI from 'openai';
import { createModuleLogger } from '../utils/logger.js';

const logger = createModuleLogger('LaTeXGenerator');

/**
 * LaTeX Generator
 *
 * Generates professional LaTeX files:
 * 1. report.tex - Main LaTeX document (compile-ready)
 * 2. references.bib - BibTeX bibliography
 */
class LaTeXGenerator {
  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });
  }

  async generate(dataPackage) {
    logger.info('Generating LaTeX files...');

    try {
      const latex = await this.generateLaTeX(dataPackage);
      const bibtex = this.generateBibTeX(dataPackage);

      logger.info('LaTeX files generated successfully');

      return { latex, bibtex };

    } catch (error) {
      logger.error('Failed to generate LaTeX files', { error: error.message });
      throw error;
    }
  }

  /**
   * Generate main LaTeX document
   */
  async generateLaTeX(dataPackage) {
    const sections = [];

    // Document preamble
    sections.push(`\\documentclass[12pt,a4paper]{article}

% Packages
\\usepackage[utf8]{inputenc}
\\usepackage[margin=1in]{geometry}
\\usepackage{booktabs}
\\usepackage{graphicx}
\\usepackage{hyperref}
\\usepackage{cite}
\\usepackage{amsmath}
\\usepackage{longtable}

% Hyperref setup
\\hypersetup{
    colorlinks=true,
    linkcolor=blue,
    filecolor=magenta,
    urlcolor=cyan,
    citecolor=blue
}

% Title and metadata
\\title{Comprehensive Research Report: ${this.escapeLatex(dataPackage.originalQuery)}}
\\author{AI Research Agent}
\\date{${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}}

\\begin{document}

\\maketitle
\\tableofcontents
\\newpage
`);

    // Abstract/Executive Summary
    sections.push(`\\section{Executive Summary}

This research analyzed ${dataPackage.sources.length} authoritative sources to investigate ${this.escapeLatex(dataPackage.originalQuery)}. The study employed a multi-phase AI-powered methodology combining GPT-4, Claude-3-Opus, Brave Search API, and Jina Reader API to ensure comprehensive coverage and analytical rigor.

\\textbf{Key Findings:} ${dataPackage.facts.length} facts identified, ${dataPackage.statistics.length} statistics collected, and ${dataPackage.quotes.length} expert perspectives analyzed.

\\textbf{Source Quality:} ${Math.round(dataPackage.sources.filter(s => s.tier <= 2).length / dataPackage.sources.length * 100)}\\% of sources from premium academic, government, and research institutions.

\\newpage
`);

    // Introduction
    sections.push(`\\section{Introduction}

This comprehensive research report presents findings on ${this.escapeLatex(dataPackage.originalQuery)}. The research employed systematic data collection and analysis methods to ensure thorough coverage of the topic.

\\subsection{Research Scope}

\\begin{itemize}
\\item \\textbf{Total Sources:} ${dataPackage.sources.length} authoritative sources
\\item \\textbf{Search Queries:} ${dataPackage.generatedQueries.length} targeted queries
\\item \\textbf{Data Points:} ${dataPackage.facts.length + dataPackage.statistics.length + dataPackage.quotes.length} total
\\end{itemize}

\\newpage
`);

    // Methodology
    sections.push(`\\section{Methodology}

\\subsection{Data Collection}

The research employed a four-phase approach:

\\begin{enumerate}
\\item \\textbf{Query Processing:} Advanced NLP validation and GPT-4 enhancement
\\item \\textbf{Search Strategy:} Multi-dimensional query decomposition
\\item \\textbf{Data Collection:} Brave Search API with 3-tier source prioritization
\\item \\textbf{Analysis:} GPT-3.5-Turbo structured summarization
\\end{enumerate}

\\subsection{Source Selection Criteria}

Sources were evaluated based on authority, recency, relevance, and quality.

\\newpage
`);

    // Key Findings organized by category
    sections.push(`\\section{Key Findings}\n`);

    const factsByCategory = this.organizeByCategory(dataPackage.facts);
    for (const [category, facts] of Object.entries(factsByCategory)) {
      sections.push(`\\subsection{${this.escapeLatex(category)}}\n`);
      sections.push(`\\begin{itemize}`);
      facts.slice(0, 8).forEach(fact => {
        sections.push(`\\item ${this.escapeLatex(fact.fact)} \\cite{source${fact.source}}`);
      });
      sections.push(`\\end{itemize}\n`);
    }

    sections.push(`\\newpage\n`);

    // Statistical Evidence
    sections.push(`\\section{Statistical Evidence}\n`);
    sections.push(`\\begin{table}[h!]`);
    sections.push(`\\centering`);
    sections.push(`\\caption{Key Statistics}`);
    sections.push(`\\begin{tabular}{@{}llr@{}}`);
    sections.push(`\\toprule`);
    sections.push(`Statistic & Context & Source \\\\\\ \\midrule`);

    dataPackage.statistics.slice(0, 15).forEach(stat => {
      sections.push(`${this.escapeLatex(stat.value)} & ${this.escapeLatex(stat.context)} & \\cite{source${stat.source}} \\\\\\`);
    });

    sections.push(`\\bottomrule`);
    sections.push(`\\end{tabular}`);
    sections.push(`\\end{table}\n`);

    sections.push(`\\newpage\n`);

    // Conclusion
    sections.push(`\\section{Conclusion}

This research provides comprehensive analysis of ${this.escapeLatex(dataPackage.originalQuery)} based on ${dataPackage.sources.length} authoritative sources. The findings demonstrate the complexity and multifaceted nature of the topic, with ${dataPackage.facts.length} distinct facts and ${dataPackage.statistics.length} statistical measures identified.

\\newpage
`);

    // Bibliography
    sections.push(`\\bibliographystyle{plain}
\\bibliography{references}

\\end{document}`);

    return sections.join('\n');
  }

  /**
   * Generate BibTeX bibliography
   */
  generateBibTeX(dataPackage) {
    const entries = [];

    dataPackage.sources.forEach(source => {
      const cleanTitle = this.escapeLatex(source.title);
      const cleanUrl = source.url;
      const year = new Date().getFullYear();

      const entry = `@misc{source${source.id},
  title={${cleanTitle}},
  url={${cleanUrl}},
  year={${year}},
  note={Accessed: ${source.accessed}. Quality Score: ${source.qualityScore}/100}
}`;

      entries.push(entry);
    });

    return entries.join('\n\n');
  }

  organizeByCategory(facts) {
    const categories = {};
    facts.forEach(fact => {
      const category = fact.category || 'General';
      if (!categories[category]) categories[category] = [];
      categories[category].push(fact);
    });
    return categories;
  }

  /**
   * Escape special LaTeX characters
   */
  escapeLatex(text) {
    if (!text) return '';

    return text
      .replace(/\\/g, '\\textbackslash{}')
      .replace(/[&%$#_{}]/g, '\\$&')
      .replace(/~/g, '\\textasciitilde{}')
      .replace(/\^/g, '\\textasciicircum{}')
      .replace(/"/g, "''");
  }
}

export default LaTeXGenerator;
