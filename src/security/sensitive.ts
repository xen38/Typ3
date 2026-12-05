/**
 * Sensitive-file detection (Phase 5).
 *
 * Flags files that likely contain secrets (environment files, private keys,
 * credentials, tokens) so the editor can warn before displaying or editing
 * them. Detection is heuristic and dependency-free: it inspects the file path
 * and scans the text for common secret patterns without parsing.
 */

export interface SensitiveMatch {
  /** Stable rule id (e.g. "sensitive.env-file", "sensitive.private-key"). */
  ruleId: string;
  /** Human-readable explanation. */
  message: string;
  /** Severity of the finding. */
  severity: 'error' | 'warning';
  /** Zero-based line (inclusive). */
  startLine: number;
  /** Zero-based column (inclusive). */
  startCol: number;
  /** Zero-based line (exclusive). */
  endLine: number;
  /** Zero-based column (exclusive). */
  endCol: number;
}

export interface SensitiveScanResult {
  /** Whether any sensitive content was detected. */
  sensitive: boolean;
  /** All matches found in the text. */
  matches: SensitiveMatch[];
}

/** Basenames (lowercase) that are sensitive regardless of extension. */
const SENSITIVE_BASENAMES: Set<string> = new Set([
  '.env',
  '.env.example',
  '.env.local',
  '.env.development',
  '.env.production',
  '.env.staging',
  '.env.test',
  '.git-credentials',
  '.netrc',
  '.npmrc',
  '.pgpass',
]);

/** Extensions (lowercase, with dot) that mark a file as sensitive. */
const SENSITIVE_EXTENSIONS: Set<string> = new Set([
  '.key',
  '.pem',
  '.crt',
  '.cer',
  '.der',
  '.pfx',
  '.p12',
  '.jks',
  '.keystore',
  '.secret',
  '.secrets',
]);

/** Substrings (lowercase) that make a filename sensitive when present. */
const SENSITIVE_NAME_SUBSTRINGS: string[] = [
  'id_rsa',
  'id_ed25519',
  'id_dsa',
  'id_ecdsa',
  'credentials',
  'credential',
  'secret',
  'secrets',
  'private-key',
  'private_key',
];

export function isSensitivePath(filePath: string): boolean {
  const base = filePath.split(/[/\\]/).pop() ?? '';
  const lower = base.toLowerCase();

  if (SENSITIVE_BASENAMES.has(lower)) {
    return true;
  }

  const dotIdx = lower.lastIndexOf('.');
  if (dotIdx > 0 && dotIdx < lower.length - 1) {
    const ext = lower.slice(dotIdx);
    if (SENSITIVE_EXTENSIONS.has(ext)) {
      return true;
    }
    // .env.anything is sensitive.
    if (lower.startsWith('.env.')) {
      return true;
    }
  }

  for (const sub of SENSITIVE_NAME_SUBSTRINGS) {
    if (lower.includes(sub)) {
      return true;
    }
  }

  return false;
}

/** PEM private-key block boundaries. */
const PRIVATE_KEY_RE = /-----BEGIN [A-Z ]*PRIVATE KEY-----|-----BEGIN [A-Z ]*KEY-----|-----BEGIN RSA PRIVATE KEY-----|-----BEGIN EC PRIVATE KEY-----|-----BEGIN OPENSSH PRIVATE KEY-----/;

/** Secret-like key=value or key : value patterns. */
const SECRET_KV_RE = /(?:^|\s)(?:api[_-]?key|apikey|api[_-]?secret|secret[_-]?key|access[_-]?token|secret|password|passwd|pwd|token|private[_-]?key)\s*[:=]\s*\S+/gi;

/** AWS access key id: AKIA followed by 16 uppercase alphanumerics. */
const AWS_KEY_RE = /AKIA[0-9A-Z]{16}/g;

/** GitHub personal access token: ghp_ followed by 36 alphanumerics. */
const GITHUB_TOKEN_RE = /ghp_[A-Za-z0-9]{36}/g;

/** GitHub fine-grained PAT: github_pat_ followed by a long base62 string. */
const GITHUB_PAT_RE = /github_pat_[A-Za-z0-9_]{80,}/g;

/** OpenAI-style key: sk- followed by 20+ alphanumerics. */
const OPENAI_KEY_RE = /sk-[A-Za-z0-9]{20,}/g;

function addMatch(
  matches: SensitiveMatch[],
  ruleId: string,
  message: string,
  severity: 'error' | 'warning',
  lineIndex: number,
  line: string,
  col: number,
  matchLen: number
): void {
  matches.push({
    ruleId,
    message,
    severity,
    startLine: lineIndex,
    startCol: col,
    endLine: lineIndex,
    endCol: col + matchLen,
  });
}

export function scanSensitiveContent(text: string): SensitiveScanResult {
  const matches: SensitiveMatch[] = [];
  const lines = text.split(/\r?\n/);

  for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
    const line = lines[lineIndex]!;

    // PEM private key block.
    if (PRIVATE_KEY_RE.test(line)) {
      addMatch(
        matches,
        'sensitive.private-key',
        'Private key block detected',
        'error',
        lineIndex,
        line,
        line.search(PRIVATE_KEY_RE),
        line.match(PRIVATE_KEY_RE)![0]!.length
      );
    }

    // Secret key=value patterns.
    let kvMatch: RegExpExecArray | null;
    SECRET_KV_RE.lastIndex = 0;
    while ((kvMatch = SECRET_KV_RE.exec(line)) !== null) {
      const full = kvMatch[0]!;
      addMatch(
        matches,
        'sensitive.secret-value',
        'Possible secret or credential value',
        'warning',
        lineIndex,
        line,
        kvMatch.index,
        full.length
      );
    }

    // AWS access key id.
    let awsMatch: RegExpExecArray | null;
    AWS_KEY_RE.lastIndex = 0;
    while ((awsMatch = AWS_KEY_RE.exec(line)) !== null) {
      const full = awsMatch[0]!;
      addMatch(
        matches,
        'sensitive.aws-key',
        'AWS access key id detected',
        'error',
        lineIndex,
        line,
        awsMatch.index,
        full.length
      );
    }

    // GitHub tokens.
    let ghMatch: RegExpExecArray | null;
    GITHUB_TOKEN_RE.lastIndex = 0;
    while ((ghMatch = GITHUB_TOKEN_RE.exec(line)) !== null) {
      const full = ghMatch[0]!;
      addMatch(
        matches,
        'sensitive.github-token',
        'GitHub personal access token detected',
        'error',
        lineIndex,
        line,
        ghMatch.index,
        full.length
      );
    }

    let ghPatMatch: RegExpExecArray | null;
    GITHUB_PAT_RE.lastIndex = 0;
    while ((ghPatMatch = GITHUB_PAT_RE.exec(line)) !== null) {
      const full = ghPatMatch[0]!;
      addMatch(
        matches,
        'sensitive.github-pat',
        'GitHub fine-grained personal access token detected',
        'error',
        lineIndex,
        line,
        ghPatMatch.index,
        full.length
      );
    }

    // OpenAI-style keys.
    let openaiMatch: RegExpExecArray | null;
    OPENAI_KEY_RE.lastIndex = 0;
    while ((openaiMatch = OPENAI_KEY_RE.exec(line)) !== null) {
      const full = openaiMatch[0]!;
      addMatch(
        matches,
        'sensitive.openai-key',
        'OpenAI API key detected',
        'error',
        lineIndex,
        line,
        openaiMatch.index,
        full.length
      );
    }
  }

  return { sensitive: matches.length > 0, matches };
}

/**
 * Returns a user-facing warning message for a sensitive file path, or null
 * when the path is not sensitive.
 */
export function sensitiveFileWarning(filePath: string): string | null {
  if (!isSensitivePath(filePath)) {
    return null;
  }
  const base = filePath.split(/[/\\]/).pop() ?? filePath;
  return `This file (${base}) may contain secrets or credentials. Avoid committing it to version control.`;
}
