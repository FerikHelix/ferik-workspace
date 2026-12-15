import { describe, expect, it } from 'vitest';
import { remapWorkspaceIds } from '@/app/domain/ids';
import type { ExportedSpace } from '@/app/domain/schemas';

const now = 1_700_000_000_000;

function fixture(): ExportedSpace {
  return {
    space: { id: 's1', name: 'Work', description: '', accent: 'clay', createdAt: now, updatedAt: now },
    boards: [
      {
        board: { id: 'b1', spaceId: 's1', name: 'Board', color: 'slate', order: 'a0', createdAt: now, updatedAt: now },
        columns: [
          { id: 'c1', boardId: 'b1', title: 'Todo', order: 'a0', createdAt: now, updatedAt: now },
          { id: 'c2', boardId: 'b1', title: 'Done', order: 'a1', createdAt: now, updatedAt: now },
        ],
        cards: [
          {
            id: 'k1', boardId: 'b1', columnId: 'c1', title: 'Card', bodyMd: '', labels: [],
            order: 'a0', createdAt: now, updatedAt: now,
          },
          {
            id: 'k2', boardId: 'b1', columnId: 'c2', title: 'Card 2', bodyMd: '', labels: [],
            order: 'a0', createdAt: now, updatedAt: now,
          },
        ],
      },
    ],
    docs: [
      {
        id: 'p1', spaceId: 's1', collection: 'page', parentId: null, title: 'Parent', bodyMd: '',
        tags: [], pinned: false, order: 'a0', createdAt: now, updatedAt: now,
      },
      {
        id: 'p2', spaceId: 's1', collection: 'page', parentId: 'p1', title: 'Child', bodyMd: '',
        tags: ['x'], pinned: false, order: 'a0', createdAt: now, updatedAt: now,
      },
      {
        id: 'n1', spaceId: 's1', collection: 'note', parentId: null, title: '', bodyMd: 'note',
        tags: ['t'], pinned: true, order: 'a0', createdAt: now, updatedAt: now,
      },
    ],
    timer: {
      settings: { spaceId: 's1', focusMin: 25, shortBreakMin: 5, longBreakMin: 15, roundsBeforeLong: 4 },
      logs: [
        { id: 'l1', spaceId: 's1', kind: 'focus', startedAt: now, endedAt: now + 1000, completed: true },
      ],
    },
  };
}

describe('remapWorkspaceIds', () => {
  it('gives every entity a fresh id and rewrites all references', () => {
    let counter = 0;
    const newId = () => `new-${++counter}`;
    const source = [fixture()];
    const { spaces, idMap } = remapWorkspaceIds(source, newId);
    expect(spaces).toHaveLength(1);
    const space = spaces[0];
    expect(space.space.id).not.toBe('s1');
    expect(new Set(Object.values(idMap.spaces)).size).toBe(1);

    const boardEntry = space.boards[0];
    expect(boardEntry.board.spaceId).toBe(space.space.id);
    expect(boardEntry.columns.every((column) => column.boardId === boardEntry.board.id)).toBe(true);
    expect(boardEntry.cards.every((card) => card.boardId === boardEntry.board.id)).toBe(true);
    expect(boardEntry.cards[0].columnId).toBe(boardEntry.columns[0].id);
    expect(boardEntry.cards[1].columnId).toBe(boardEntry.columns[1].id);

    const parent = space.docs.find((doc) => doc.title === 'Parent')!;
    const child = space.docs.find((doc) => doc.title === 'Child')!;
    const note = space.docs.find((doc) => doc.collection === 'note')!;
    expect(parent.spaceId).toBe(space.space.id);
    expect(parent.parentId).toBeNull();
    expect(child.parentId).toBe(parent.id);
    expect(note.parentId).toBeNull();
    expect(child.tags).toEqual(['x']);
    expect(note.pinned).toBe(true);

    expect(space.timer.settings.spaceId).toBe(space.space.id);
    expect(space.timer.logs[0].spaceId).toBe(space.space.id);
    expect(space.timer.logs[0].id).not.toBe('l1');

    // Original fixture is not mutated.
    expect(source[0].space.id).toBe('s1');
    // All ids are unique across the remapped space.
    const allIds = [
      space.space.id,
      boardEntry.board.id,
      ...boardEntry.columns.map((c) => c.id),
      ...boardEntry.cards.map((c) => c.id),
      ...space.docs.map((d) => d.id),
      ...space.timer.logs.map((l) => l.id),
    ];
    expect(new Set(allIds).size).toBe(allIds.length);
  });
});
