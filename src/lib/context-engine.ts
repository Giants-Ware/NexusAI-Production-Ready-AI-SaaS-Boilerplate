import AdmZip from 'adm-zip';
import { mkdir, rm } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

// ============================================================
// CONSTANTS
// ============================================================

const SUPPORTED_EXTENSIONS: Record<string, string> = {
  '.js': 'JavaScript',
  '.jsx': 'JavaScript',
  '.ts': 'TypeScript',
  '.tsx': 'TypeScript',
  '.java': 'Java',
  '.py': 'Python',
  '.rb': 'Ruby',
  '.go': 'Go',
  '.rs': 'Rust',
  '.c': 'C',
  '.cpp': 'C++',
  '.h': 'C',
  '.hpp': 'C++',
  '.cs': 'C#',
  '.php': 'PHP',
  '.swift': 'Swift',
  '.kt': 'Kotlin',
  '.scala': 'Scala',
  '.sql': 'SQL',
  '.sh': 'Shell',
  '.bash': 'Shell',
  '.zsh': 'Shell',
  '.ps1': 'PowerShell',
  '.html': 'HTML',
  '.css': 'CSS',
  '.scss': 'SCSS',
  '.less': 'LESS',
  '.json': 'JSON',
  '.yaml': 'YAML',
  '.yml': 'YAML',
  '.toml': 'TOML',
  '.xml': 'XML',
  '.md': 'Markdown',
  '.txt': 'Text',
  '.env': 'Environment',
  '.dockerfile': 'Dockerfile',
  '.graphql': 'GraphQL',
  '.vue': 'Vue',
  '.svelte': 'Svelte',
};

const SKIP_PATTERNS = [
  'node_modules',
  '.git',
  '__pycache__',
  '.next',
  'dist',
  'build',
  '.gradle',
  'target',
  'vendor',
  '.venv',
  'venv',
  '.idea',
  '.vscode',
  '.DS_Store',
  'package-lock.json',
  'bun.lock',
  'yarn.lock',
  '.min.js',
  '.min.css',
  '.map',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.svg',
  '.ico',
  '.woff',
  '.woff2',
  '.ttf',
  '.eot',
  '.pdf',
  '.zip',
  '.tar',
  '.gz',
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.class',
  '.pyc',
  '.bin',
  '.wasm',
];

const MAX_FILE_SIZE = 500_000; // 500KB per file
const MAX_TOTAL_SIZE = 20_000_000; // 20MB total
const CHUNK_MIN_LINES = 5;
const CHUNK_TARGET_LINES = 40;
const CHUNK_MAX_LINES = 80;
const MAX_FILES = 500;

// ============================================================
// TYPES
// ============================================================

export interface ExtractedFile {
  path: string;
  filename: string;
  extension: string;
  language: string | null;
  content: string;
  size: number;
  lineCount: number;
}

export interface CodeChunkData {
  content: string;
  startLine: number;
  endLine: number;
  filePath: string;
  tokens: string[];
}

export interface SearchResult {
  chunkId: string;
  fileId: string;
  content: string;
  startLine: number;
  endLine: number;
  filePath: string;
  filename: string;
  language: string | null;
  score: number;
}

// ============================================================
// ZIP EXTRACTION
// ============================================================

export function extractZip(buffer: Buffer): { files: ExtractedFile[]; totalSize: number; skippedCount: number } {
  const zip = new AdmZip(buffer);
  const entries = zip.getEntries();
  const files: ExtractedFile[] = [];
  let totalSize = 0;
  let skippedCount = 0;

  for (const entry of entries) {
    if (entry.isDirectory) continue;
    if (!entry.entryName) continue;

    const path = entry.entryName.replace(/\\/g, '/');
    const filename = path.split('/').pop() || path;

    // Skip unwanted files
    if (shouldSkip(path, filename)) {
      skippedCount++;
      continue;
    }

    const ext = getExtension(filename);
    if (!ext) {
      skippedCount++;
      continue;
    }

    const content = entry.getData().toString('utf-8');
    const size = Buffer.byteLength(content, 'utf-8');

    if (size > MAX_FILE_SIZE) {
      skippedCount++;
      continue;
    }

    if (totalSize + size > MAX_TOTAL_SIZE) {
      skippedCount++;
      continue;
    }

    const lines = content.split('\n');
    files.push({
      path,
      filename,
      extension: ext,
      language: SUPPORTED_EXTENSIONS[ext] || detectLanguageFromPath(path, filename),
      content,
      size,
      lineCount: lines.length,
    });

    totalSize += size;

    if (files.length >= MAX_FILES) break;
  }

  return { files, totalSize, skippedCount };
}

// ============================================================
// CODE CHUNKING
// ============================================================

export function chunkFile(file: ExtractedFile): CodeChunkData[] {
  const lines = file.content.split('\n');
  const chunks: CodeChunkData[] = [];
  let currentChunk: string[] = [];
  let startLine = 1;

  const flushChunk = () => {
    if (currentChunk.length >= CHUNK_MIN_LINES) {
      const content = currentChunk.join('\n');
      const tokens = tokenize(content);
      if (tokens.length > 0) {
        chunks.push({
          content,
          startLine,
          endLine: startLine + currentChunk.length - 1,
          filePath: file.path,
          tokens,
        });
      }
    }
    currentChunk = [];
    startLine = lines.indexOf(currentChunk[0]) >= 0 ? startLine + currentChunk.length : startLine + (currentChunk.length || 1);
  };

  for (let i = 0; i < lines.length; i++) {
    currentChunk.push(lines[i]);

    if (currentChunk.length >= CHUNK_MAX_LINES) {
      flushChunk();
      startLine = i + 1;
    } else if (
      currentChunk.length >= CHUNK_MIN_LINES &&
      isChunkBoundary(lines[i], lines[Math.min(i + 1, lines.length - 1)])
    ) {
      flushChunk();
      startLine = i + 2;
    }
  }

  // Flush remaining
  if (currentChunk.length > 0) {
    const content = currentChunk.join('\n');
    const tokens = tokenize(content);
    if (tokens.length > 0) {
      chunks.push({
        content,
        startLine,
        endLine: startLine + currentChunk.length - 1,
        filePath: file.path,
        tokens,
      });
    }
  }

  return chunks;
}

function isChunkBoundary(currentLine: string, nextLine: string): boolean {
  const trimmed = currentLine.trim();
  const nextTrimmed = nextLine.trim();

  // Blank line followed by a declaration
  if (trimmed === '' && isDeclaration(nextTrimmed)) return true;

  // Declaration followed by blank line
  if (isDeclaration(trimmed) && nextTrimmed === '') return true;

  // Two consecutive blank lines
  if (trimmed === '' && nextTrimmed === '' && true) return true;

  // End of block comment
  if (trimmed === '*/') return true;

  return false;
}

function isDeclaration(line: string): boolean {
  if (!line) return false;
  const patterns = [
    /^(export\s+)?(default\s+)?(async\s+)?function\s/,
    /^(export\s+)?(default\s+)?class\s/,
    /^(export\s+)?(default\s+)?interface\s/,
    /^(export\s+)?(default\s+)?type\s+\w+\s*=/,
    /^(export\s+)?(default\s+)?const\s+\w+\s*=/,
    /^(export\s+)?(default\s+)?let\s+\w+\s*=/,
    /^(export\s+)?(default\s+)?var\s+\w+\s*=/,
    /^(public|private|protected|static|abstract|final|synchronized|async)\s/,
    /^(def|class|interface|enum|trait|struct|impl|fn|pub\s+fn|mod|use)\s/,
    /^@\w+.*\(.*\)\s*{/,  // Decorator/annotation
    /^import\s/,
    /^package\s/,
    /^from\s+['"].*import\s/,
  ];
  return patterns.some((p) => p.test(line));
}

// ============================================================
// TOKENIZATION & SIMILARITY SEARCH
// ============================================================

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
  'should', 'may', 'might', 'must', 'shall', 'can', 'need', 'dare',
  'to', 'of', 'in', 'for', 'on', 'with', 'at', 'by', 'from', 'as',
  'into', 'through', 'during', 'before', 'after', 'above', 'below',
  'between', 'out', 'off', 'over', 'under', 'again', 'further',
  'then', 'once', 'here', 'there', 'when', 'where', 'why', 'how',
  'all', 'both', 'each', 'few', 'more', 'most', 'other', 'some',
  'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than',
  'too', 'very', 'just', 'because', 'but', 'and', 'or', 'if', 'while',
  'return', 'else', 'new', 'this', 'that', 'it', 'its', 'we', 'you',
  'they', 'them', 'their', 'what', 'which', 'who', 'whom',
  'void', 'null', 'undefined', 'true', 'false', 'none',
  'let', 'var', 'const', 'func', 'end',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s.]/g, ' ')
    .replace(/\s+/g, ' ')
    .split(' ')
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
}

function computeFrequency(tokens: string[]): Map<string, number> {
  const freq = new Map<string, number>();
  for (const t of tokens) {
    freq.set(t, (freq.get(t) || 0) + 1);
  }
  return freq;
}

function cosineSimilarity(freqA: Map<string, number>, freqB: Map<string, number>): number {
  let dotProduct = 0;
  let magA = 0;
  let magB = 0;

  for (const [word, countA] of freqA) {
    const countB = freqB.get(word) || 0;
    dotProduct += countA * countB;
    magA += countA * countA;
  }

  for (const countB of freqB.values()) {
    magB += countB * countB;
  }

  if (magA === 0 || magB === 0) return 0;
  return dotProduct / (Math.sqrt(magA) * Math.sqrt(magB));
}

// ============================================================
// FILE PATH HELPERS
// ============================================================

function shouldSkip(path: string, filename: string): boolean {
  const lower = path.toLowerCase();
  return SKIP_PATTERNS.some((pattern) => {
    if (pattern.startsWith('.')) {
      return lower.endsWith(pattern.toLowerCase());
    }
    return lower.includes(pattern.toLowerCase());
  });
}

function getExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot <= 0) return '';
  // Handle compound extensions
  const ext = filename.substring(lastDot);
  if (['.dockerfile', '.env', '.gitignore', '.eslintrc', '.prettierrc'].includes(ext.toLowerCase())) {
    return ext.toLowerCase();
  }
  return ext.toLowerCase();
}

function detectLanguageFromPath(path: string, filename: string): string | null {
  if (filename === 'Dockerfile' || filename.toLowerCase().startsWith('dockerfile.')) return 'Dockerfile';
  if (filename === 'Makefile' || filename === 'makefile') return 'Makefile';
  if (filename === 'Gemfile') return 'Ruby';
  if (filename === 'Cargo.toml') return 'Rust';
  if (filename === 'go.mod') return 'Go';
  if (filename.endsWith('.config.js') || filename.endsWith('.config.ts')) return 'Config';
  return null;
}

// ============================================================
// FILE TREE BUILDER
// ============================================================

export interface FileTreeNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  language?: string | null;
  size?: number;
  lineCount?: number;
  children?: FileTreeNode[];
}

export function buildFileTree(files: { path: string; filename: string; language: string | null; size: number; lineCount: number }[]): FileTreeNode[] {
  const root: FileTreeNode[] = [];

  const sortedFiles = [...files].sort((a, b) => a.path.localeCompare(b.path));

  for (const file of sortedFiles) {
    const parts = file.path.split('/').filter(Boolean);
    let current = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isFile = i === parts.length - 1;
      const fullPath = parts.slice(0, i + 1).join('/');

      let existing = current.find((n) => n.name === part);

      if (!existing) {
        existing = {
          name: part,
          path: fullPath,
          type: isFile ? 'file' : 'directory',
          language: isFile ? file.language : undefined,
          size: isFile ? file.size : undefined,
          lineCount: isFile ? file.lineCount : undefined,
          children: isFile ? undefined : [],
        };
        current.push(existing);
      }

      if (!isFile && existing.children) {
        current = existing.children;
      }
    }
  }

  // Sort: directories first, then files
  const sortNodes = (nodes: FileTreeNode[]): FileTreeNode[] => {
    return nodes.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
      return a.name.localeCompare(b.name);
    }).map((n) => {
      if (n.children) return { ...n, children: sortNodes(n.children) };
      return n;
    });
  };

  return sortNodes(root);
}

// ============================================================
// LANGUAGE ICON/COLOR HELPERS
// ============================================================

export const LANGUAGE_COLORS: Record<string, string> = {
  'JavaScript': '#f7df1e',
  'TypeScript': '#3178c6',
  'Java': '#b07219',
  'Python': '#3572a5',
  'Ruby': '#701516',
  'Go': '#00add8',
  'Rust': '#dea584',
  'C': '#555555',
  'C++': '#f34b7d',
  'C#': '#178600',
  'PHP': '#4f5d95',
  'Swift': '#f05138',
  'Kotlin': '#a97bff',
  'HTML': '#e34c26',
  'CSS': '#563d7c',
  'SCSS': '#c6538c',
  'JSON': '#292929',
  'YAML': '#cb171e',
  'Markdown': '#083fa1',
  'Shell': '#89e051',
  'SQL': '#e38c00',
  'Dockerfile': '#384d54',
  'GraphQL': '#e535ab',
  'Vue': '#41b883',
  'Svelte': '#ff3e00',
};
