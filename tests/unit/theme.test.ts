// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  THEME_COLORS,
  THEME_STORAGE_KEY,
  applyTheme,
  initializeTheme,
  readThemePreference,
  resolveTheme,
  setThemePreference,
  subscribeToSystemTheme,
  systemPrefersDark,
  writeThemePreference,
  type MatchMediaLike,
  type MediaQueryListLike,
  type StorageLike,
  type ThemeChangeListener,
} from '@/app/theme';

function fakeStorage(initial: Record<string, string> = {}): StorageLike & { values: Record<string, string> } {
  const values = { ...initial };
  return {
    values,
    getItem: (key) => (key in values ? values[key] : null),
    setItem: (key, value) => {
      values[key] = value;
    },
  };
}

function fakeMatchMedia(initial: boolean) {
  const listeners: ThemeChangeListener[] = [];
  let current = initial;
  const query: MediaQueryListLike = {
    get matches() {
      return current;
    },
    addEventListener: (_type, listener) => {
      listeners.push(listener);
    },
    removeEventListener: (_type, listener) => {
      const index = listeners.indexOf(listener);
      if (index >= 0) listeners.splice(index, 1);
    },
  };
  const matcher = vi.fn(() => query) as unknown as MatchMediaLike;
  return {
    matcher,
    listeners,
    setMatches: (value: boolean) => {
      current = value;
      listeners.slice().forEach((listener) => listener({ matches: value }));
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove('dark');
  document.querySelector('meta[name="theme-color"]')?.remove();
  const meta = document.createElement('meta');
  meta.setAttribute('name', 'theme-color');
  meta.setAttribute('content', '#000000');
  document.head.appendChild(meta);
});

describe('theme preferences', () => {
  it('reads stored preferences with system fallback and safe storage failures', () => {
    expect(readThemePreference(fakeStorage())).toBe('system');
    expect(readThemePreference(fakeStorage({ [THEME_STORAGE_KEY]: 'dark' }))).toBe('dark');
    expect(readThemePreference(fakeStorage({ [THEME_STORAGE_KEY]: 'light' }))).toBe('light');
    expect(readThemePreference(fakeStorage({ [THEME_STORAGE_KEY]: 'sepia' }))).toBe('system');
    expect(readThemePreference(null)).toBe('system');
    const throwing: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readThemePreference(throwing)).toBe('system');
    expect(() => writeThemePreference('dark', throwing)).not.toThrow();
  });

  it('resolves explicit themes and system preference', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(systemPrefersDark(fakeMatchMedia(true).matcher)).toBe(true);
    expect(systemPrefersDark(fakeMatchMedia(false).matcher)).toBe(false);
    expect(systemPrefersDark(null)).toBe(false);
  });

  it('writes preference and applies dark/light classes plus meta theme-color', () => {
    const storage = fakeStorage();
    expect(
      setThemePreference('dark', { storage, matchMedia: fakeMatchMedia(false).matcher }),
    ).toBe('dark');
    expect(storage.values[THEME_STORAGE_KEY]).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLORS.dark,
    );

    expect(
      setThemePreference('light', { storage, matchMedia: fakeMatchMedia(true).matcher }),
    ).toBe('light');
    expect(storage.values[THEME_STORAGE_KEY]).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLORS.light,
    );

    applyTheme('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('initializes from stored or system preference', () => {
    const dark = initializeTheme({
      storage: fakeStorage({ [THEME_STORAGE_KEY]: 'dark' }),
      matchMedia: fakeMatchMedia(false).matcher,
    });
    expect(dark).toEqual({ preference: 'dark', resolved: 'dark' });
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    const systemDark = initializeTheme({
      storage: fakeStorage(),
      matchMedia: fakeMatchMedia(true).matcher,
    });
    expect(systemDark).toEqual({ preference: 'system', resolved: 'dark' });

    const systemFallback = initializeTheme({ storage: fakeStorage(), matchMedia: null });
    expect(systemFallback).toEqual({ preference: 'system', resolved: 'light' });
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('subscribes to system theme changes and unsubscribes', () => {
    const onChange = vi.fn();
    const media = fakeMatchMedia(false);
    const unsubscribe = subscribeToSystemTheme(onChange, media.matcher);
    expect(media.listeners).toHaveLength(1);
    media.setMatches(true);
    expect(onChange).toHaveBeenCalledWith(true);
    unsubscribe();
    expect(media.listeners).toHaveLength(0);
    expect(subscribeToSystemTheme(onChange, null)).toBeTypeOf('function');
  });
});
