import { describe, expect, it } from 'vitest';
import { parseHash, parseTool, routeForState, serializeRoute, type AppRoute } from '@/app/router';

describe('hash router', () => {
  it('parses every valid route shape', () => {
    expect(parseHash('#/s/space-1/board')).toEqual({ spaceId: 'space-1', tool: 'board', entityId: null });
    expect(parseHash('#/s/space-1/board/board-9')).toEqual({
      spaceId: 'space-1', tool: 'board', entityId: 'board-9',
    });
    expect(parseHash('#/s/space%201/pages/page-2')).toEqual({
      spaceId: 'space 1', tool: 'pages', entityId: 'page-2',
    });
    expect(parseHash('#/s/s1/notes')).toEqual({ spaceId: 's1', tool: 'notes', entityId: null });
    expect(parseHash('#/s/s1/timer')).toEqual({ spaceId: 's1', tool: 'timer', entityId: null });
    // Also accepts a hash without the leading '#'.
    expect(parseHash('/s/s1/timer')).toEqual({ spaceId: 's1', tool: 'timer', entityId: null });
  });

  it('rejects invalid routes and falls back', () => {
    expect(parseHash('')).toBeNull();
    expect(parseHash('#/')).toBeNull();
    expect(parseHash('#/s//board')).toBeNull();
    expect(parseHash('#/s/s1/unknown')).toBeNull();
    expect(parseHash('#/s/s1/notes/extra')).toBeNull();
    expect(parseHash('#/s/s1/pages/p1/extra')).toBeNull();
    expect(parseHash('#/s/s1/board/')).toEqual({ spaceId: 's1', tool: 'board', entityId: null });
    expect(parseHash('#/x/s1/board')).toBeNull();
    expect(parseHash('#/s/s1/board/b1/')).toEqual({ spaceId: 's1', tool: 'board', entityId: 'b1' });
  });

  it('serializes and round-trips routes', () => {
    const routes: AppRoute[] = [
      { spaceId: 's1', tool: 'board', entityId: null },
      { spaceId: 's1', tool: 'board', entityId: 'b1' },
      { spaceId: 'space 1', tool: 'pages', entityId: 'p/1' },
      { spaceId: 's1', tool: 'notes', entityId: null },
      { spaceId: 's1', tool: 'timer', entityId: null },
    ];
    for (const route of routes) {
      const serialized = serializeRoute(route);
      expect(serialized.startsWith('#/s/')).toBe(true);
      expect(parseHash(serialized)).toEqual(route);
    }
    // Entity ids are only serialized for board/page tools.
    expect(serializeRoute({ spaceId: 's1', tool: 'notes', entityId: 'x' })).toBe('#/s/s1/notes');
  });

  it('builds the current-state route and parses tools', () => {
    expect(
      routeForState({ spaceId: 's1', tool: 'board', boardId: 'b1', pageId: 'p1' }),
    ).toEqual({ spaceId: 's1', tool: 'board', entityId: 'b1' });
    expect(
      routeForState({ spaceId: 's1', tool: 'pages', boardId: 'b1', pageId: 'p1' }),
    ).toEqual({ spaceId: 's1', tool: 'pages', entityId: 'p1' });
    expect(routeForState({ spaceId: 's1', tool: 'timer', boardId: null, pageId: null })).toEqual({
      spaceId: 's1', tool: 'timer', entityId: null,
    });
    expect(parseTool('notes')).toBe('notes');
    expect(parseTool('bogus')).toBeNull();
  });
});
