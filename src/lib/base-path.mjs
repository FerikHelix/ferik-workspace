/**
 * Normalize a base path for Astro/Vite: leading slash, no trailing slash,
 * except the root which stays "/".
 * @param {string | undefined} raw
 * @returns {string}
 */
export function normalizeBasePath(raw) {
  if (!raw) return '/';
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '/') return '/';
  return '/' + trimmed.replace(/^\/+|\/+$/g, '');
}

/**
 * Prefix a root-relative path with a normalized base path.
 * @param {string} base
 * @param {string} path
 */
export function withBase(base, path) {
  const cleanBase = normalizeBasePath(base);
  const cleanPath = path.replace(/^\/+/, '');
  if (cleanBase === '/') return '/' + cleanPath;
  return cleanPath ? `${cleanBase}/${cleanPath}` : cleanBase;
}
