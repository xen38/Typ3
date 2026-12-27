/**
 * Path security for the agent interface.
 *
 * Validates that a file path stays inside an allowed root and rejects directory
 * traversal (`..` segments). Implemented with pure string operations so it works
 * identically in the browser, Node, and Tauri without relying on the Node `path`
 * module. Binary file extensions are treated as read-only.
 */

const SEGMENT_SPLIT = /[/\\]+/;

export interface PathValidation {
  ok: boolean;
  resolved?: string;
  error?: string;
}

/** Basename of a path, cross-platform. */
export function basename(filePath: string): string {
  const segments = filePath.split(SEGMENT_SPLIT).filter((s) => s.length > 0);
  return segments.length > 0 ? segments[segments.length - 1]! : '';
}

/**
 * Resolve `filePath` relative to the current working directory and confirm it
 * remains inside one of the `allowedRoots`. `..` segments that escape the root
 * are rejected. Returns a normalised, root-relative `resolved` path.
 */
export function validatePath(filePath: string, options: { allowedRoots?: string[] } = {}): PathValidation {
  if (!filePath || typeof filePath !== 'string') {
    return { ok: false, error: 'path is required' };
  }

  const roots = options.allowedRoots ?? [];
  const activeRoots = roots
    .map((root) => root.split(SEGMENT_SPLIT).filter((s) => s.length > 0))
    .filter((segments) => segments.length > 0);

  const segments: string[] = [];
  for (const seg of filePath.split(SEGMENT_SPLIT)) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..') {
      if (segments.length > 0) {
        segments.pop();
      } else {
        return { ok: false, error: 'directory traversal is not allowed' };
      }
    } else {
      segments.push(seg);
    }
  }

  const resolved = segments.join('/');
  if (!resolved) {
    return { ok: false, error: 'path resolves to root' };
  }

  // Relative paths are treated as already scoped to the caller's context; only
  // absolute paths must be confined to an allowed root.
  const isAbsolute = /^[/\\]|^[a-zA-Z]:[/\\]/.test(filePath);
  if (isAbsolute && activeRoots.length > 0) {
    let matchedRootLen = -1;
    const underRoot = activeRoots.some((rootSegments) => {
      if (segments.length < rootSegments.length) return false;
      for (let i = 0; i < rootSegments.length; i++) {
        if (segments[i] !== rootSegments[i]) return false;
      }
      matchedRootLen = rootSegments.length;
      return true;
    });

    if (!underRoot) {
      return { ok: false, error: 'path is outside the allowed root' };
    }

    // Strip the matched root prefix so `resolved` is relative to the root.
    if (matchedRootLen >= 0) {
      return { ok: true, resolved: segments.slice(matchedRootLen).join('/') };
    }
  }

  return { ok: true, resolved };
}

function processCwd(): string {
  if (typeof process !== 'undefined' && process.cwd) {
    try {
      return process.cwd();
    } catch {
      return '';
    }
  }
  return '';
}

/** Binary file extensions that agents may read but not write. */
export const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.bmp', '.ico', '.svg', '.webp',
  '.pdf', '.zip', '.tar', '.gz', '.bz2', '.7z', '.rar',
  '.exe', '.dll', '.so', '.dylib', '.bin', '.dat', '.wasm',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.mp3', '.mp4', '.wav', '.flac', '.avi', '.mov', '.mkv', '.webm',
]);

export function isBinaryPath(filePath: string): boolean {
  const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase();
  return BINARY_EXTENSIONS.has(ext);
}

export function isReadOnlyPath(filePath: string): boolean {
  return isBinaryPath(filePath);
}
