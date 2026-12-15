export const THEME_STORAGE_KEY = 'ferik-workspace-theme';
export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type ResolvedTheme = 'light' | 'dark';

export const THEME_COLORS: Record<ResolvedTheme, string> = {
  light: '#ffffff',
  dark: '#0a0a0a',
};

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export type ThemeChangeListener = (event: { matches: boolean }) => void;

export interface MediaQueryListLike {
  matches: boolean;
  addEventListener?: (type: 'change', listener: ThemeChangeListener) => void;
  removeEventListener?: (type: 'change', listener: ThemeChangeListener) => void;
  addListener?: (listener: ThemeChangeListener) => void;
  removeListener?: (listener: ThemeChangeListener) => void;
}

export type MatchMediaLike = (query: string) => MediaQueryListLike;

export interface ThemeApplyOptions {
  storage?: StorageLike | null;
  document?: Document;
  matchMedia?: MatchMediaLike | null;
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value);
}

function browserStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function browserDocument(): Document | undefined {
  return typeof document !== 'undefined' ? document : undefined;
}

function browserMatchMedia(): MatchMediaLike | undefined {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    return window.matchMedia.bind(window);
  } catch {
    return undefined;
  }
}

export function readThemePreference(storage: StorageLike | null = browserStorage()): ThemePreference {
  try {
    const raw = storage?.getItem(THEME_STORAGE_KEY);
    return isThemePreference(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

export function writeThemePreference(
  preference: ThemePreference,
  storage: StorageLike | null = browserStorage(),
): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage can be unavailable or blocked; the in-memory preference still applies.
  }
}

export function resolveTheme(
  preference: ThemePreference,
  prefersDark: boolean,
): ResolvedTheme {
  if (preference === 'dark') return 'dark';
  if (preference === 'light') return 'light';
  return prefersDark ? 'dark' : 'light';
}

export function systemPrefersDark(matchMediaFn?: MatchMediaLike | null): boolean {
  const matcher = matchMediaFn === undefined ? browserMatchMedia() : matchMediaFn;
  if (!matcher) return false;
  try {
    return Boolean(matcher('(prefers-color-scheme: dark)')?.matches);
  } catch {
    return false;
  }
}

export function applyTheme(theme: ResolvedTheme, doc: Document | undefined = browserDocument()): void {
  if (!doc) return;
  try {
    doc.documentElement.classList.toggle('dark', theme === 'dark');
    const meta = doc.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLORS[theme]);
  } catch {
    // The DOM can be partially unavailable in non-browser environments.
  }
}

function applyPreference(preference: ThemePreference, options: ThemeApplyOptions): ResolvedTheme {
  const doc = options.document === undefined ? browserDocument() : options.document;
  const matchMediaFn = options.matchMedia === undefined ? browserMatchMedia() : options.matchMedia;
  const resolved = resolveTheme(preference, systemPrefersDark(matchMediaFn));
  applyTheme(resolved, doc);
  return resolved;
}

export function initializeTheme(options: ThemeApplyOptions = {}): {
  preference: ThemePreference;
  resolved: ResolvedTheme;
} {
  const storage = options.storage === undefined ? browserStorage() : options.storage;
  const preference = readThemePreference(storage);
  const resolved = applyPreference(preference, options);
  return { preference, resolved };
}

export function setThemePreference(
  preference: ThemePreference,
  options: ThemeApplyOptions = {},
): ResolvedTheme {
  const storage = options.storage === undefined ? browserStorage() : options.storage;
  writeThemePreference(preference, storage);
  return applyPreference(preference, options);
}

export function subscribeToSystemTheme(
  onChange: (prefersDark: boolean) => void,
  matchMediaFn: MatchMediaLike | undefined | null = browserMatchMedia(),
): () => void {
  if (!matchMediaFn) return () => {};
  let query: MediaQueryListLike | undefined;
  try {
    query = matchMediaFn('(prefers-color-scheme: dark)');
  } catch {
    return () => {};
  }
  if (!query) return () => {};
  const listener: ThemeChangeListener = (event) => onChange(Boolean(event.matches));
  if (typeof query.addEventListener === 'function') {
    query.addEventListener('change', listener);
    return () => query.removeEventListener?.('change', listener);
  }
  if (typeof query.addListener === 'function') {
    query.addListener(listener);
    return () => query.removeListener?.(listener);
  }
  return () => {};
}
