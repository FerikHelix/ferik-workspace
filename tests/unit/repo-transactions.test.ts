import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceDB } from '@/app/db/db';
import { Repositories } from '@/app/db/repositories';

let counter = 0;
let database: WorkspaceDB;
let repo: Repositories;

beforeEach(async () => {
  database = new WorkspaceDB(`tx-test-${Date.now()}-${++counter}`);
  repo = new Repositories(database);
  await database.open();
});

afterEach(async () => {
  database.close();
  await database.delete();
});

describe('single-transaction repository updates', () => {
  it('rolls back space and preset seeding when a seed write fails', async () => {
    const addSpy = vi
      .spyOn(database.docs, 'bulkAdd')
      .mockRejectedValueOnce(new Error('seed failed'));
    await expect(
      repo.createSpace({ name: 'Broken', preset: 'project-tracker' }),
    ).rejects.toThrow(/seed failed/i);
    addSpy.mockRestore();
    expect(await repo.listSpaces()).toEqual([]);
    expect(await database.boards.count()).toBe(0);
    expect(await database.columns.count()).toBe(0);
    expect(await database.docs.count()).toBe(0);
    expect(await database.timerCfg.count()).toBe(0);
  });

  it('leaves card and column untouched when a cross-column move targets a missing column', async () => {
    const space = await repo.createSpace({ name: 'S' });
    const board = await repo.createBoard(space.id, { name: 'B' });
    const col = await repo.createColumn(board.id, { title: 'Todo' });
    const card = await repo.createCard(col.id, { title: 'Card' });
    const before = await database.cards.get(card.id);
    await expect(repo.moveCard(card.id, 'missing-column', 0)).rejects.toThrow(/not found/i);
    expect(await database.cards.get(card.id)).toEqual(before);
    expect(await repo.listCardsByColumn(col.id)).toHaveLength(1);
  });

  it('leaves cards in place when column deletion moves to an invalid destination', async () => {
    const space = await repo.createSpace({ name: 'S' });
    const board = await repo.createBoard(space.id, { name: 'B' });
    const col = await repo.createColumn(board.id, { title: 'Todo' });
    const otherBoard = await repo.createBoard(space.id, { name: 'Other' });
    const foreignCol = await repo.createColumn(otherBoard.id, { title: 'Foreign' });
    const card = await repo.createCard(col.id, { title: 'Card' });

    await expect(
      repo.deleteColumn(col.id, { moveToColumnId: foreignCol.id }),
    ).rejects.toThrow(/Destination column not found/i);
    expect(await database.columns.get(col.id)).toBeDefined();
    expect((await database.cards.get(card.id))?.columnId).toBe(col.id);
  });
});
