import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing';

/** Create a fractional ordering key strictly between two keys. */
export function keyBetween(previous?: string | null, next?: string | null): string {
  return generateKeyBetween(previous ?? null, next ?? null);
}

/** Create a key before the first existing key (or the first key in an empty list). */
export function firstKey(next?: string | null): string {
  return generateKeyBetween(null, next ?? null);
}

/** Create a key after the last existing key. */
export function lastKey(previous?: string | null): string {
  return generateKeyBetween(previous ?? null, null);
}

/** Generate `count` evenly-spaced keys from scratch (rebalance fallback). */
export function rebalanceKeys(count: number): string[] {
  if (count <= 0) return [];
  return generateNKeysBetween(null, null, count);
}

/**
 * Compute a key for inserting at `index` in a sorted list of keys.
 * Returns null when fractional-indexing cannot produce a key and a rebalance is needed.
 */
export function tryOrderForPosition(sortedKeys: string[], index: number): string | null {
  const clamped = Math.max(0, Math.min(index, sortedKeys.length));
  const previous = clamped > 0 ? sortedKeys[clamped - 1] : null;
  const next = clamped < sortedKeys.length ? sortedKeys[clamped] : null;
  try {
    const key = generateKeyBetween(previous, next);
    return key || null;
  } catch {
    return null;
  }
}

export function orderForPosition(sortedKeys: string[], index: number): string {
  const key = tryOrderForPosition(sortedKeys, index);
  if (key) return key;
  return rebalanceKeys(sortedKeys.length + 1)[Math.max(0, Math.min(index, sortedKeys.length))];
}

/**
 * Compute a key for moving an item inside a sorted list of items to `targetIndex`.
 * `keys` are ordered keys of all siblings; `fromIndex` is the moved item's current index.
 */
export function orderForMove(keys: string[], fromIndex: number, targetIndex: number): {
  key: string | null;
  rebalanceTo?: number;
} {
  const remaining = keys.filter((_, index) => index !== fromIndex);
  const finalIndex = Math.max(0, Math.min(targetIndex, remaining.length));
  const previous = finalIndex > 0 ? remaining[finalIndex - 1] : null;
  const next = finalIndex < remaining.length ? remaining[finalIndex] : null;
  try {
    return { key: generateKeyBetween(previous, next) };
  } catch {
    return { key: null, rebalanceTo: finalIndex };
  }
}
