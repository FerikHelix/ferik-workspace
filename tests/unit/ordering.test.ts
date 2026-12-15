import { describe, expect, it } from 'vitest';
import {
  firstKey,
  keyBetween,
  lastKey,
  orderForMove,
  orderForPosition,
  rebalanceKeys,
} from '@/app/domain/ordering';

describe('fractional ordering helpers', () => {
  it('produces ordered keys at every insertion position', () => {
    let keys: string[] = [];
    for (let i = 0; i < 8; i++) {
      for (let position = 0; position <= keys.length; position++) {
        const key = orderForPosition(keys, position);
        const next = [...keys];
        next.splice(position, 0, key);
        const sorted = [...next].sort();
        expect(sorted).toEqual(next);
        expect(new Set(next).size).toBe(next.length);
      }
      keys = [...keys, orderForPosition(keys, keys.length)];
    }
    expect(keyBetween('a0', 'a1')).toBeTruthy();
    expect(firstKey('a0') < 'a0').toBe(true);
    expect(lastKey('a0') > 'a0').toBe(true);
  });

  it('handles repeated moves between the same neighbours', () => {
    let keys = rebalanceKeys(4);
    for (let i = 0; i < 60; i++) {
      const from = i % 4;
      const target = (i + 1) % 4;
      const result = orderForMove(keys, from, target);
      expect(result.key).toBeTruthy();
      const moved = keys[from];
      const rest = keys.filter((_, index) => index !== from);
      rest.splice(Math.min(target, rest.length), 0, result.key!);
      expect([...rest].sort()).toEqual(rest);
      keys = rest;
      expect(moved).toBeTruthy();
    }
  });

  it('moves entries forward and backward correctly', () => {
    const keys = ['a0', 'a1', 'a2', 'a3'];
    // Move index 0 to final index 3 -> after a3
    const forward = orderForMove(keys, 0, 3).key!;
    const forwardList = ['a1', 'a2', 'a3', forward];
    expect([...forwardList].sort()).toEqual(forwardList);
    // Move index 3 to final index 0 -> before a0
    const backward = orderForMove(keys, 3, 0).key!;
    const backwardList = [backward, 'a0', 'a1', 'a2'];
    expect([...backwardList].sort()).toEqual(backwardList);
  });

  it('rebalance produces strictly ordered keys', () => {
    const keys = rebalanceKeys(50);
    expect(keys).toHaveLength(50);
    expect([...keys].sort()).toEqual(keys);
    expect(new Set(keys).size).toBe(50);
    expect(rebalanceKeys(0)).toEqual([]);
  });
});
