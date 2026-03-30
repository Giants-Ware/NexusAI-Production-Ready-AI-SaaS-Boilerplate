// =============================================================================
// RAG (Retrieval Augmented Generation) Engine
// Context-aware AI chat with code understanding
// =============================================================================

import type { PrismaClient } from "@prisma/client";

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export interface CodeChunkResult {
  content: string;
  filePath: string;
  filename: string;
  startLine: number;
  endLine: number;
  score: number;
  language: string | null;
}

export interface RetrievalResult {
  chunks: CodeChunkResult[];
}

export interface ChunkInfo {
  content: string;
  startLine: number;
  endLine: number;
}

export interface RetrievalOptions {
  topK?: number;
  fileId?: string;
}

// -----------------------------------------------------------------------------
// Constants
// -----------------------------------------------------------------------------

const STOP_WORDS = new Set([
  // English articles & pronouns
  "the", "a", "an",
  // Be verbs
  "is", "are", "was", "were", "be", "been", "being",
  // Have verbs
  "have", "has", "had",
  // Do verbs
  "do", "does", "did",
  // Modals
  "will", "would", "could", "should", "may", "might", "can", "shall",
  // Prepositions
  "to", "of", "in", "for", "on", "with", "at", "by", "from", "as",
  "into", "through", "during", "before", "after", "above", "below",
  "between", "out", "off", "over", "under",
  // Adverbs & conjunctions
  "again", "further", "then", "once", "here", "there", "when", "where",
  "why", "how", "all", "each", "every", "both", "few", "more", "most",
  "other", "some", "such", "no", "not", "only", "own", "same", "so",
  "than", "too", "very",
  // Pronouns
  "it", "its", "this", "that", "these", "those", "i", "me", "my", "we",
  "our", "you", "your", "he", "him", "his", "she", "her", "they", "them",
  "their", "what", "which", "who", "whom",
  // Conjunctions
  "and", "but", "or", "nor", "if", "else", "while",
  // Programming keywords (noise in search)
  "return", "void", "public", "private", "static", "final", "class",
  "interface", "new", "import", "export", "default", "const", "let", "var",
  "function", "async", "await", "try", "catch", "throw",
]);

export const SUPPORTED_EXTENSIONS = new Set([
  // Primary languages
  ".java", ".js", ".ts", ".tsx", ".jsx", ".py", ".rs", ".go", ".rb", ".php",
  ".c", ".cpp", ".h", ".hpp", ".cs", ".swift", ".kt", ".scala", ".r",
  // Web & markup
  ".sql", ".html", ".css", ".scss", ".less",
  // Data & config
  ".json", ".yaml", ".yml", ".xml", ".toml", ".graphql", ".gql", ".proto",
  // Docs & scripts
  ".md", ".sh", ".vue", ".svelte",
  // Other languages
  ".lua", ".dart", ".zig", ".nim", ".ex", ".exs", ".hs", ".ml", ".clj",
  // Build & config files
  ".gradle", ".makefile", ".cmake",
  // Environment & dotfiles
  ".dockerfile", ".env", ".gitignore", ".editorconfig",
  // Tooling configs
  ".eslintrc", ".prettierrc", ".babelrc",
]);

// -----------------------------------------------------------------------------
// Language Detection
// -----------------------------------------------------------------------------

const EXTENSION_LANGUAGE_MAP: Record<string, string> = {
  ".java": "Java",
  ".js": "JavaScript",
  ".ts": "TypeScript",
  ".tsx": "TypeScript (React)",
  ".jsx": "JavaScript (React)",
  ".py": "Python",
  ".rs": "Rust",
  ".go": "Go",
  ".rb": "Ruby",
  ".php": "PHP",
  ".c": "C",
  ".cpp": "C++",
  ".h": "C/C++ Header",
  ".cs": "C#",
  ".swift": "Swift",
  ".kt": "Kotlin",
  ".scala": "Scala",
  ".r": "R",
  ".sql": "SQL",
  ".html": "HTML",
  ".css": "CSS",
  ".scss": "SCSS",
  ".less": "LESS",
  ".json": "JSON",
  ".yaml": "YAML",
  ".yml": "YAML",
  ".xml": "XML",
  ".md": "Markdown",
  ".sh": "Shell",
  ".dockerfile": "Dockerfile",
  ".toml": "TOML",
  ".graphql": "GraphQL",
  ".gql": "GraphQL",
  ".proto": "Protocol Buffers",
  ".vue": "Vue",
};

/**
 * Detects the programming language from a filename extension.
 *
 * @param filename - The filename (e.g., "App.tsx")
 * @returns The language name string, or null if unrecognized
 */
export function detectLanguage(filename: string): string | null {
  if (!filename || typeof filename !== "string") return null;

  const lower = filename.toLowerCase();

  // Check for Dockerfile (no extension)
  if (lower === "dockerfile") return "Dockerfile";

  // Find the last dot for extension
  const dotIndex = lower.lastIndexOf(".");
  if (dotIndex === -1) return null;

  const ext = lower.slice(dotIndex);
  return EXTENSION_LANGUAGE_MAP[ext] ?? null;
}

// -----------------------------------------------------------------------------
// Tokenization
// -----------------------------------------------------------------------------

/**
 * Tokenizes input text for search indexing.
 *
 * Lowercases the input, splits camelCase/snake_case/kebab-case/dot notation,
 * removes stop words, and filters out single-character tokens.
 *
 * @param text - The input text to tokenize
 * @returns Array of clean tokens
 */
export function tokenize(text: string): string[] {
  if (!text || typeof text !== "string") return [];

  let normalized = text.toLowerCase();

  // Split camelCase into separate words
  // Insert a space before each uppercase letter that follows a lowercase letter
  normalized = normalized.replace(/([a-z])([A-Z])/g, "$1 $2");
  // Handle consecutive uppercase followed by lowercase (e.g., "XMLParser" → "xml parser")
  normalized = normalized.replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");

  // Split on non-alphanumeric characters (snake_case, kebab-case, dot notation, etc.)
  const rawTokens = normalized.split(/[^a-z0-9]+/);

  // Filter out stop words and single-character tokens
  return rawTokens.filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

// -----------------------------------------------------------------------------
// Code Chunking
// -----------------------------------------------------------------------------

/**
 * Splits source code content into overlapping chunks suitable for indexing.
 *
 * @param content - The full source code content
 * @param maxChunkLines - Maximum lines per chunk (default: 50)
 * @param overlapLines - Number of overlapping lines between chunks (default: 5)
 * @returns Array of chunks with content and line range info
 */
export function chunkCode(
  content: string,
  maxChunkLines: number = 50,
  overlapLines: number = 5,
): ChunkInfo[] {
  if (!content || typeof content !== "string") return [];

  const lines = content.split("\n");
  const chunks: ChunkInfo[] = [];

  if (lines.length === 0) return chunks;

  let start = 0;

  while (start < lines.length) {
    const end = Math.min(start + maxChunkLines, lines.length);
    const chunkContent = lines.slice(start, end).join("\n");

    // Skip chunks that are only whitespace/empty
    if (chunkContent.trim().length > 0) {
      chunks.push({
        content: chunkContent,
        // 1-indexed line numbers
        startLine: start + 1,
        endLine: end,
      });
    }

    // Advance by chunk size minus overlap (but at least 1 line forward to avoid infinite loop)
    const advance = Math.max(maxChunkLines - overlapLines, 1);
    start += advance;

    // If we've reached the end, stop
    if (start >= lines.length) break;
  }

  return chunks;
}

// -----------------------------------------------------------------------------
// BM25-Inspired Similarity Scoring
// -----------------------------------------------------------------------------

/**
 * Computes a BM25-inspired similarity score between query tokens and chunk tokens.
 *
 * For each unique query token found in the chunk:
 *   score += log(1 + freq) * (1 + log(freq))
 * The total is normalized by log(1 + queryTokens.length).
 *
 * @param queryTokens - Array of tokenized query terms
 * @param chunkTokenStr - Pre-computed space-separated token string from DB
 * @returns Similarity score (number, >= 0)
 */
export function computeSimilarity(
  queryTokens: string[],
  chunkTokenStr: string,
): number {
  if (!queryTokens.length || !chunkTokenStr) return 0;

  const chunkTokens = chunkTokenStr.split(" ").filter(Boolean);
  if (!chunkTokens.length) return 0;

  // Build frequency map for chunk tokens
  const freqMap = new Map<string, number>();
  for (const token of chunkTokens) {
    freqMap.set(token, (freqMap.get(token) ?? 0) + 1);
  }

  // Collect unique query tokens for scoring
  const uniqueQueryTokens = Array.from(new Set(queryTokens));

  let score = 0;
  for (const token of uniqueQueryTokens) {
    const freq = freqMap.get(token) ?? 0;
    if (freq > 0) {
      score += Math.log(1 + freq) * (1 + Math.log(freq));
    }
  }

  // Normalize by query length to avoid bias toward longer queries
  const normalizedScore = score / Math.log(1 + queryTokens.length);

  return normalizedScore;
}

// -----------------------------------------------------------------------------
// Retrieval
// -----------------------------------------------------------------------------

/**
 * Retrieves the most relevant code chunks for a given query within a project.
 *
 * @param db - PrismaClient instance
 * @param userId - The user's ID (for ownership verification)
 * @param projectId - The project's ID
 * @param query - The search query string
 * @param options - Optional retrieval parameters (topK, fileId)
 * @returns RetrievalResult containing scored, ranked chunks with file metadata
 */
export async function retrieveRelevantChunks(
  db: PrismaClient,
  userId: string,
  projectId: string,
  query: string,
  options: RetrievalOptions = {},
): Promise<RetrievalResult> {
  const { topK = 5, fileId } = options;

  // Tokenize the query
  const queryTokens = tokenize(query);

  // If query yields no tokens, return empty
  if (queryTokens.length === 0) {
    return { chunks: [] };
  }

  // Fetch all CodeChunk records for the project, optionally filtered by fileId
  const codeChunks = await db.codeChunk.findMany({
    where: {
      projectId,
      userId,
      ...(fileId ? { fileId } : {}),
    },
    include: {
      file: {
        select: {
          path: true,
          filename: true,
          language: true,
        },
      },
    },
  });

  // Score each chunk against the query
  const scored = codeChunks.map((chunk) => ({
    content: chunk.content,
    filePath: chunk.file.path,
    filename: chunk.file.filename,
    startLine: chunk.startLine,
    endLine: chunk.endLine,
    score: computeSimilarity(queryTokens, chunk.tokenStr),
    language: chunk.file.language,
  }));

  // Sort by score descending (best matches first)
  scored.sort((a, b) => b.score - a.score);

  // Return top-K chunks
  const topChunks = scored.slice(0, topK);

  return { chunks: topChunks };
}

// -----------------------------------------------------------------------------
// Context Prompt Building
// -----------------------------------------------------------------------------

const MAX_CONTEXT_LENGTH = 8000;

/**
 * Builds a system prompt that provides retrieved code context to an AI model.
 *
 * Assembles relevant code chunks into a structured prompt, truncating to
 * ~8000 characters if the total context is too large (keeping the most
 * relevant chunks first since they arrive pre-sorted by score).
 *
 * @param projectName - The name of the project (for the prompt header)
 * @param retrievedChunks - Array of scored chunks from retrieveRelevantChunks
 * @returns The complete system prompt string
 */
export function buildContextPrompt(
  projectName: string,
  retrievedChunks: CodeChunkResult[],
): string {
  const header = `You are an expert code assistant with access to the user's project "${projectName}".`;

  if (!retrievedChunks || retrievedChunks.length === 0) {
    return `${header}\n\nNo relevant code context was found for this query. Provide your best general answer.`;
  }

  let contextSection = "Here are the relevant code sections from the project:\n";

  let totalLength = header.length + contextSection.length;

  for (const chunk of retrievedChunks) {
    const block = `\n--- File: ${chunk.filePath} (lines ${chunk.startLine}-${chunk.endLine}) ---\n${chunk.content}\n`;

    // If adding this block exceeds the limit, stop including more chunks
    if (totalLength + block.length > MAX_CONTEXT_LENGTH) {
      break;
    }

    contextSection += block;
    totalLength += block.length;
  }

  const footer = `Use the above code context to answer the user's question. When referencing code, mention the file name and line numbers. If the context doesn't contain enough information to answer the question, say so and provide your best general answer.`;

  // Ensure we don't exceed the max even with the footer
  const prompt = `${header}\n\n${contextSection}\n${footer}`;
  return prompt.length > MAX_CONTEXT_LENGTH
    ? prompt.slice(0, MAX_CONTEXT_LENGTH).trimEnd() + "\n..."
    : prompt;
}
