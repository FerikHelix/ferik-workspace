import { TOOLS, type Tool } from '@/app/domain/schemas';

export interface AppRoute {
  spaceId: string;
  tool: Tool;
  entityId: string | null;
}

export function parseHash(hash: string): AppRoute | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw || !raw.startsWith('/')) return null;
  const segments = raw.split('/').filter(Boolean);
  if (segments.length < 3 || segments.length > 4) return null;
  if (segments[0] !== 's') return null;
  let spaceId: string;
  let entityId: string | null = null;
  try {
    spaceId = decodeURIComponent(segments[1]);
    if (segments[3] !== undefined) entityId = decodeURIComponent(segments[3]);
  } catch {
    return null;
  }
  if (!spaceId) return null;
  const tool = segments[2];
  if (!(TOOLS as readonly string[]).includes(tool)) return null;
  if (entityId !== null && tool !== 'board' && tool !== 'pages') return null;
  if (entityId === '') return null;
  return { spaceId, tool: tool as Tool, entityId };
}

export function serializeRoute(route: AppRoute): string {
  const base = `#/s/${encodeURIComponent(route.spaceId)}/${route.tool}`;
  if (route.entityId && (route.tool === 'board' || route.tool === 'pages')) {
    return `${base}/${encodeURIComponent(route.entityId)}`;
  }
  return base;
}

export function routeForState(state: {
  spaceId: string;
  tool: Tool;
  boardId: string | null;
  pageId: string | null;
}): AppRoute {
  let entityId: string | null = null;
  if (state.tool === 'board') entityId = state.boardId;
  if (state.tool === 'pages') entityId = state.pageId;
  return { spaceId: state.spaceId, tool: state.tool, entityId };
}

export function parseTool(value: unknown): Tool | null {
  return typeof value === 'string' && (TOOLS as readonly string[]).includes(value)
    ? (value as Tool)
    : null;
}
