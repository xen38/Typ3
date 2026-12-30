/**
 * Format Registry runtime (Phase 3).
 *
 * Detects a file's format handler id from its path. Precedence:
 *   1. Exact filename match (e.g. Dockerfile, .gitignore)
 *   2. Extension match
 *   3. Universal plain-text fallback
 */

export interface FormatDetection {
  handlerId: string;
  confidence: number;
}

const SPECIAL_FILENAMES: Record<string, string> = {
  dockerfile: 'dockerfile',
  containerfile: 'dockerfile',
  '.gitignore': 'gitignore',
  '.gitattributes': 'gitignore',
  '.editorconfig': 'editorconfig',
  makefile: 'makefile',
  justfile: 'makefile',
  'cmakelists.txt': 'cmake',
  'gemfile': 'gemfile',
  'rakefile': 'rakefile',
  'procfile': 'procfile',
  '.npmrc': 'npmrc',
  '.nvmrc': 'nvmrc',
  '.prettierrc': 'prettierrc',
  '.eslintrc': 'eslintrc',
  '.babelrc': 'babelrc',
  'agents.md': 'agent-session',
  'claude.md': 'agent-session',
  'gemini.md': 'agent-session',
  '.cursorrules': 'agent-session',
  'skill.md': 'agent-session',
  'readme.md': 'markdown',
};

const EXTENSIONS: Record<string, string> = {
  '.txt': 'plain-text',
  '.text': 'plain-text',
  '.log': 'plain-text',
  '.md': 'markdown',
  '.mdx': 'markdown',
  '.markdown': 'markdown',
  '.rst': 'markdown',
  '.adoc': 'markdown',
  '.asciidoc': 'markdown',
  '.ts': 'typescript',
  '.tsx': 'typescript',
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.json': 'json',
  '.jsonc': 'json',
  '.json5': 'json',
  '.jsonl': 'jsonl',
  '.py': 'python',
  '.pyw': 'python',
  '.rs': 'rust',
  '.go': 'go',
  '.java': 'java',
  '.c': 'c',
  '.h': 'c',
  '.cpp': 'cpp',
  '.cc': 'cpp',
  '.hpp': 'cpp',
  '.cs': 'csharp',
  '.rb': 'ruby',
  '.php': 'php',
  '.swift': 'swift',
  '.kt': 'kotlin',
  '.kts': 'kotlin',
  '.dart': 'dart',
  '.lua': 'lua',
  '.r': 'r',
  '.jl': 'julia',
  '.pl': 'perl',
  '.scala': 'scala',
  '.ex': 'elixir',
  '.exs': 'elixir',
  '.hs': 'haskell',
  '.zig': 'zig',
  '.asm': 'asm',
  '.s': 'asm',
  '.html': 'html',
  '.htm': 'html',
  '.xhtml': 'xml',
  '.css': 'css',
  '.scss': 'css',
  '.sass': 'css',
  '.less': 'css',
  '.svg': 'svg',
  '.xml': 'xml',
  '.vue': 'vue',
  '.svelte': 'svelte',
  '.astro': 'astro',
  '.graphql': 'graphql',
  '.gql': 'graphql',
  '.yaml': 'yaml',
  '.yml': 'yaml',
  '.toml': 'toml',
  '.ini': 'ini',
  '.cfg': 'ini',
  '.conf': 'ini',
  '.properties': 'properties',
  '.env': 'env',
  '.diff': 'diff',
  '.patch': 'diff',
  '.sql': 'sql',
  '.sh': 'shell',
  '.bash': 'shell',
  '.zsh': 'shell',
  '.fish': 'shell',
  '.ps1': 'shell',
  '.psm1': 'shell',
  '.psd1': 'shell',
  '.bat': 'shell',
  '.cmd': 'shell',
  '.jsonl': 'jsonl',
  '.pdf': 'pdf',
  '.docx': 'docx',
  '.csv': 'csv',
  '.tsv': 'tsv',
};

function matchExtension(lower: string): string | null {
  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx >= 0 && dotIdx < lower.length - 1) {
    const ext = lower.slice(dotIdx);
    if (ext in EXTENSIONS) {
      return EXTENSIONS[ext]!;
    }
  }
  return null;
}

export function detectFormat(filePath: string): string {
  const base = filePath.split(/[/\\]/).pop() ?? '';
  const lower = base.toLowerCase();

  if (lower in SPECIAL_FILENAMES) {
    return SPECIAL_FILENAMES[lower]!;
  }

  const byExt = matchExtension(lower);
  if (byExt) {
    return byExt;
  }

  return 'plain-text';
}

export function detectFormatWithConfidence(filePath: string): FormatDetection {
  const handlerId = detectFormat(filePath);
  const base = filePath.split(/[/\\]/).pop() ?? '';
  const lower = base.toLowerCase();

  const confidence =
    lower in SPECIAL_FILENAMES
      ? 1.0
      : matchExtension(lower) != null
        ? 0.95
        : 0.5;

  return { handlerId, confidence };
}