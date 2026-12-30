/**
 * Concrete format handlers (Phase 5).
 *
 * One FileFormatHandler per format in docs/Typ3 start.md section 4, aligned
 * with the handler ids produced by src/registry/detection.ts. Each handler
 * declares its capabilities so the UI and validation engine can adapt behavior
 * per format (highlighting, validation, structural/record-level editing).
 *
 * registerAllHandlers() registers every handler into a FormatRegistry. The
 * universal plain-text fallback is registered first so unknown extensions
 * always resolve to a readable text editor.
 */

import type { FileFormatHandler, FormatRegistry } from './format-handler';
import { pdfHandler } from './pdf-handler';
import { docxHandler } from './docx-handler';

function handler(overrides: Partial<FileFormatHandler>): FileFormatHandler {
  return {
    id: '',
    name: '',
    extensions: [],
    filenames: [],
    mimeTypes: [],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: false,
      structuralEdit: false,
    },
    precedence: 50,
    detect: () => 0,
    ...overrides,
  };
}

const ALL_HANDLERS: FileFormatHandler[] = [
  // Universal fallback — always resolvable for readable text.
  handler({
    id: 'plain-text',
    name: 'Plain Text',
    extensions: ['.txt', '.text', '.log'],
    mimeTypes: ['text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: false,
      structuralEdit: false,
    },
    precedence: 100,
    detect: () => 0.5,
  }),

  // PDF — lossy editable (text extracted on open, plain PDF regenerated on save).
  handler({
    ...pdfHandler,
    detect: pdfHandler.detect,
  }),

  // DOCX — lossy editable (text extracted on open, plain DOCX regenerated on save).
  handler({
    ...docxHandler,
    detect: docxHandler.detect,
  }),

  // Markdown & docs.
  handler({
    id: 'markdown',
    name: 'Markdown',
    extensions: ['.md', '.mdx', '.markdown', '.rst', '.adoc', '.asciidoc'],
    mimeTypes: ['text/markdown', 'text/x-markdown'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // TypeScript / JavaScript.
  handler({
    id: 'typescript',
    name: 'TypeScript',
    extensions: ['.ts', '.tsx'],
    mimeTypes: ['application/typescript', 'text/typescript'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),
  handler({
    id: 'javascript',
    name: 'JavaScript',
    extensions: ['.js', '.jsx', '.mjs', '.cjs'],
    mimeTypes: ['application/javascript', 'text/javascript'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Python.
  handler({
    id: 'python',
    name: 'Python',
    extensions: ['.py', '.pyw'],
    mimeTypes: ['text/x-python', 'application/x-python-code'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Rust.
  handler({
    id: 'rust',
    name: 'Rust',
    extensions: ['.rs'],
    mimeTypes: ['text/x-rustsrc', 'application/rust'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // HTML.
  handler({
    id: 'html',
    name: 'HTML',
    extensions: ['.html', '.htm', '.xhtml'],
    mimeTypes: ['text/html', 'application/xhtml+xml'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // CSS family.
  handler({
    id: 'css',
    name: 'CSS',
    extensions: ['.css', '.scss', '.sass', '.less'],
    mimeTypes: ['text/css'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // JSON family.
  handler({
    id: 'json',
    name: 'JSON',
    extensions: ['.json', '.jsonc', '.json5'],
    mimeTypes: ['application/json', 'text/json'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // YAML.
  handler({
    id: 'yaml',
    name: 'YAML',
    extensions: ['.yaml', '.yml'],
    mimeTypes: ['application/x-yaml', 'text/yaml'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // TOML.
  handler({
    id: 'toml',
    name: 'TOML',
    extensions: ['.toml'],
    mimeTypes: ['application/toml', 'text/toml'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // XML.
  handler({
    id: 'xml',
    name: 'XML',
    extensions: ['.xml'],
    mimeTypes: ['application/xml', 'text/xml'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // CSV / TSV.
  handler({
    id: 'csv',
    name: 'CSV',
    extensions: ['.csv'],
    mimeTypes: ['text/csv'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: false,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),
  handler({
    id: 'tsv',
    name: 'TSV',
    extensions: ['.tsv'],
    mimeTypes: ['text/tab-separated-values'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: false,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Environment / secrets.
  handler({
    id: 'env',
    name: 'Environment',
    extensions: ['.env'],
    mimeTypes: ['text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: false,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension === '.env' ? 0.95 : 0),
  }),

  // Diff / patch.
  handler({
    id: 'diff',
    name: 'Diff/Patch',
    extensions: ['.diff', '.patch'],
    mimeTypes: ['text/x-diff', 'text/x-patch'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Shell / batch.
  handler({
    id: 'shell',
    name: 'Shell',
    extensions: ['.sh', '.bash', '.zsh', '.fish', '.ps1', '.psm1', '.psd1', '.bat', '.cmd'],
    mimeTypes: ['application/x-sh', 'text/x-shellscript'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // SQL.
  handler({
    id: 'sql',
    name: 'SQL',
    extensions: ['.sql'],
    mimeTypes: ['application/sql', 'text/x-sql'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // JSONL — structured, record-level editable.
  handler({
    id: 'jsonl',
    name: 'JSONL',
    extensions: ['.jsonl'],
    mimeTypes: ['application/jsonl', 'text/jsonl'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: true,
      structuralEdit: true,
    },
    precedence: 40,
    detect: (hint) => (hint.extension === '.jsonl' ? 0.95 : 0),
  }),

  // Special filenames — Dockerfile family.
  handler({
    id: 'dockerfile',
    name: 'Dockerfile',
    filenames: ['Dockerfile', 'dockerfile', 'Containerfile', 'containerfile'],
    mimeTypes: ['text/x-dockerfile'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),

  // .gitignore family.
  handler({
    id: 'gitignore',
    name: 'Git Ignore',
    filenames: ['.gitignore', '.gitattributes'],
    mimeTypes: ['text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),

  // .editorconfig.
  handler({
    id: 'editorconfig',
    name: 'EditorConfig',
    filenames: ['.editorconfig'],
    mimeTypes: ['text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),

  // Makefile family.
  handler({
    id: 'makefile',
    name: 'Makefile',
    filenames: ['Makefile', 'makefile', 'Justfile', 'justfile'],
    mimeTypes: ['text/x-makefile'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),

  // CMakeLists.txt.
  handler({
    id: 'cmake',
    name: 'CMake',
    filenames: ['CMakeLists.txt', 'cmakelists.txt'],
    mimeTypes: ['text/x-cmake'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),

  // Agent session / memory / instruction files.
  handler({
    id: 'agent-session',
    name: 'Agent Session',
    filenames: [
      'AGENTS.md', 'agents.md',
      'CLAUDE.md', 'claude.md',
      'GEMINI.md', 'gemini.md',
      '.cursorrules',
      'SKILL.md', 'skill.md',
    ],
    mimeTypes: ['text/markdown'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),

  // Go.
  handler({
    id: 'go',
    name: 'Go',
    extensions: ['.go'],
    mimeTypes: ['text/x-go', 'application/x-go'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Java.
  handler({
    id: 'java',
    name: 'Java',
    extensions: ['.java'],
    mimeTypes: ['text/x-java', 'application/java'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // C.
  handler({
    id: 'c',
    name: 'C',
    extensions: ['.c', '.h'],
    mimeTypes: ['text/x-csrc', 'text/x-chdr'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // C++.
  handler({
    id: 'cpp',
    name: 'C++',
    extensions: ['.cpp', '.cc', '.hpp'],
    mimeTypes: ['text/x-c++src', 'text/x-c++hdr'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // C#.
  handler({
    id: 'csharp',
    name: 'C#',
    extensions: ['.cs'],
    mimeTypes: ['text/x-csharp'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Ruby.
  handler({
    id: 'ruby',
    name: 'Ruby',
    extensions: ['.rb'],
    mimeTypes: ['text/x-ruby', 'application/x-ruby'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // PHP.
  handler({
    id: 'php',
    name: 'PHP',
    extensions: ['.php'],
    mimeTypes: ['application/x-httpd-php', 'text/x-php'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Swift.
  handler({
    id: 'swift',
    name: 'Swift',
    extensions: ['.swift'],
    mimeTypes: ['text/x-swift', 'application/swift'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Kotlin.
  handler({
    id: 'kotlin',
    name: 'Kotlin',
    extensions: ['.kt', '.kts'],
    mimeTypes: ['text/x-kotlin', 'application/kotlin'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Dart.
  handler({
    id: 'dart',
    name: 'Dart',
    extensions: ['.dart'],
    mimeTypes: ['application/dart', 'text/dart'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Lua.
  handler({
    id: 'lua',
    name: 'Lua',
    extensions: ['.lua'],
    mimeTypes: ['text/x-lua', 'application/lua'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // R.
  handler({
    id: 'r',
    name: 'R',
    extensions: ['.r'],
    mimeTypes: ['text/x-rsrc', 'application/x-rsrc'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Julia.
  handler({
    id: 'julia',
    name: 'Julia',
    extensions: ['.jl'],
    mimeTypes: ['text/x-julia', 'application/x-julia'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Perl.
  handler({
    id: 'perl',
    name: 'Perl',
    extensions: ['.pl'],
    mimeTypes: ['text/x-perl', 'application/x-perl'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Scala.
  handler({
    id: 'scala',
    name: 'Scala',
    extensions: ['.scala'],
    mimeTypes: ['text/x-scala', 'application/x-scala'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Elixir.
  handler({
    id: 'elixir',
    name: 'Elixir',
    extensions: ['.ex', '.exs'],
    mimeTypes: ['text/x-elixir', 'application/x-elixir'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Haskell.
  handler({
    id: 'haskell',
    name: 'Haskell',
    extensions: ['.hs'],
    mimeTypes: ['text/x-haskell', 'application/x-haskell'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Zig.
  handler({
    id: 'zig',
    name: 'Zig',
    extensions: ['.zig'],
    mimeTypes: ['text/x-zig', 'application/x-zig'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Assembly.
  handler({
    id: 'asm',
    name: 'Assembly',
    extensions: ['.asm', '.s'],
    mimeTypes: ['text/x-asm', 'application/x-asm'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // SVG.
  handler({
    id: 'svg',
    name: 'SVG',
    extensions: ['.svg'],
    mimeTypes: ['image/svg+xml'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Vue.
  handler({
    id: 'vue',
    name: 'Vue',
    extensions: ['.vue'],
    mimeTypes: ['text/x-vue', 'application/vue'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Svelte.
  handler({
    id: 'svelte',
    name: 'Svelte',
    extensions: ['.svelte'],
    mimeTypes: ['text/x-svelte', 'application/svelte'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Astro.
  handler({
    id: 'astro',
    name: 'Astro',
    extensions: ['.astro'],
    mimeTypes: ['text/x-astro', 'application/astro'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // GraphQL.
  handler({
    id: 'graphql',
    name: 'GraphQL',
    extensions: ['.graphql', '.gql'],
    mimeTypes: ['application/graphql', 'text/graphql'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // INI / config.
  handler({
    id: 'ini',
    name: 'INI Config',
    extensions: ['.ini', '.cfg', '.conf'],
    mimeTypes: ['text/x-ini', 'text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: false,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Properties.
  handler({
    id: 'properties',
    name: 'Properties',
    extensions: ['.properties'],
    mimeTypes: ['text/x-java-properties', 'text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: false,
      structuralEdit: false,
    },
    precedence: 40,
    detect: (hint) => (hint.extension ? 0.95 : 0),
  }),

  // Gemfile.
  handler({
    id: 'gemfile',
    name: 'Gemfile',
    filenames: ['Gemfile', 'gemfile'],
    mimeTypes: ['text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),

  // Rakefile.
  handler({
    id: 'rakefile',
    name: 'Rakefile',
    filenames: ['Rakefile', 'rakefile'],
    mimeTypes: ['text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),

  // Procfile.
  handler({
    id: 'procfile',
    name: 'Procfile',
    filenames: ['Procfile', 'procfile'],
    mimeTypes: ['text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: false,
      syntaxHighlight: true,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),

  // .npmrc.
  handler({
    id: 'npmrc',
    name: 'npmrc',
    filenames: ['.npmrc'],
    mimeTypes: ['text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: false,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),

  // .nvmrc.
  handler({
    id: 'nvmrc',
    name: 'nvmrc',
    filenames: ['.nvmrc'],
    mimeTypes: ['text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: false,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),

  // .prettierrc.
  handler({
    id: 'prettierrc',
    name: 'Prettierrc',
    filenames: ['.prettierrc'],
    mimeTypes: ['application/json', 'text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: false,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),

  // .eslintrc.
  handler({
    id: 'eslintrc',
    name: 'ESLintrc',
    filenames: ['.eslintrc'],
    mimeTypes: ['application/json', 'text/yaml', 'text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: false,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),

  // .babelrc.
  handler({
    id: 'babelrc',
    name: 'Babelrc',
    filenames: ['.babelrc'],
    mimeTypes: ['application/json', 'text/plain'],
    capabilities: {
      read: true,
      write: true,
      validate: true,
      syntaxHighlight: false,
      structuralEdit: false,
    },
    precedence: 30,
    detect: (hint) => (hint.basename ? 1.0 : 0),
  }),
];

/** Every concrete handler, in registration order. */
export const allHandlers: FileFormatHandler[] = ALL_HANDLERS;

/**
 * Registers every concrete handler into `registry`. The plain-text fallback is
 * included so unknown extensions always resolve to a readable text editor.
 * Call this once during application startup (Phase 5).
 */
export function registerAllHandlers(registry: FormatRegistry): void {
  for (const handler of ALL_HANDLERS) {
    registry.register(handler);
  }
}
