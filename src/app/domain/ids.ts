import type { ExportedSpace } from './schemas';

export type IdFactory = () => string;

export function defaultIdFactory(): string {
  return crypto.randomUUID();
}

export interface RemapResult {
  spaces: ExportedSpace[];
  idMap: {
    spaces: Record<string, string>;
    boards: Record<string, string>;
    columns: Record<string, string>;
    cards: Record<string, string>;
    docs: Record<string, string>;
  };
}

/**
 * Pure ID remapper used by "Add as new spaces". Every imported entity gets a fresh id and
 * every reference (spaceId, boardId, columnId, parentId, timer/log spaceId) is rewritten.
 */
export function remapWorkspaceIds(
  spaces: ExportedSpace[],
  newId: IdFactory = defaultIdFactory,
): RemapResult {
  const idMap: RemapResult['idMap'] = {
    spaces: {},
    boards: {},
    columns: {},
    cards: {},
    docs: {},
  };

  // First pass: assign every fresh id so parent references can point forward.
  for (const entry of spaces) {
    idMap.spaces[entry.space.id] = newId();
    for (const boardEntry of entry.boards) {
      idMap.boards[boardEntry.board.id] = newId();
      for (const column of boardEntry.columns) idMap.columns[column.id] = newId();
      for (const card of boardEntry.cards) idMap.cards[card.id] = newId();
    }
    for (const doc of entry.docs) idMap.docs[doc.id] = newId();
  }

  const remap = (map: Record<string, string>, id: string): string => {
    const mapped = map[id];
    if (!mapped) throw new Error(`Missing id mapping for ${id}`);
    return mapped;
  };

  const remapped: ExportedSpace[] = spaces.map((entry) => {
    const spaceId = remap(idMap.spaces, entry.space.id);
    return {
      space: {
        ...entry.space,
        id: spaceId,
      },
      boards: entry.boards.map((boardEntry) => {
        const boardId = remap(idMap.boards, boardEntry.board.id);
        return {
          board: { ...boardEntry.board, id: boardId, spaceId },
          columns: boardEntry.columns.map((column) => ({
            ...column,
            id: remap(idMap.columns, column.id),
            boardId,
          })),
          cards: boardEntry.cards.map((card) => ({
            ...card,
            id: remap(idMap.cards, card.id),
            boardId,
            columnId: remap(idMap.columns, card.columnId),
          })),
        };
      }),
      docs: entry.docs.map((doc) => ({
        ...doc,
        id: remap(idMap.docs, doc.id),
        spaceId,
        parentId: doc.parentId ? remap(idMap.docs, doc.parentId) : null,
      })),
      timer: {
        settings: {
          ...entry.timer.settings,
          spaceId,
        },
        logs: entry.timer.logs.map((log) => ({
          ...log,
          id: newId(),
          spaceId,
        })),
      },
    };
  });

  return { spaces: remapped, idMap };
}
