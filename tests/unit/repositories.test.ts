import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WorkspaceDB } from '@/app/db/db';
import { Repositories } from '@/app/db/repositories';

let counter = 0;
let database: WorkspaceDB;
let repo: Repositories;

beforeEach(async () => {
  database = new WorkspaceDB(`repo-test-${Date.now()}-${++counter}`);
  repo = new Repositories(database);
  await database.open();
});

afterEach(async () => {
  database.close();
  await database.delete();
});

describe('space repositories', () => {
  it('creates, updates and lists spaces with default timer config', async () => {
    const space = await repo.createSpace({ name: '  Personal  ' });
    expect(space.name).toBe('Personal');
    expect(space.accent).toBe('clay');
    expect((await repo.getTimerCfg(space.id)).focusMin).toBe(25);
    await expect(repo.createSpace({ name: '   ' })).rejects.toThrow(/required/i);
    const updated = await repo.updateSpace(space.id, { name: 'Home', accent: 'moss', description: 'desc' });
    expect(updated.name).toBe('Home');
    expect(updated.accent).toBe('moss');
    expect(updated.description).toBe('desc');
    await expect(repo.updateSpace(space.id, { name: '' })).rejects.toThrow(/required/i);
    expect(await repo.listSpaces()).toHaveLength(1);
  });

  it('creates preset-backed spaces with exact seeded content and isolation', async () => {
    const existing = await repo.createSpace({ name: 'Existing' });
    const existingBoard = await repo.createBoard(existing.id, { name: 'Existing board' });

    const blank = await repo.createSpace({ name: 'Blank', preset: 'blank' });
    expect(await repo.listBoards(blank.id)).toEqual([]);
    expect(await repo.listDocs(blank.id)).toEqual([]);
    expect(await repo.getTimerCfg(blank.id)).toMatchObject({
      focusMin: 25,
      shortBreakMin: 5,
      longBreakMin: 15,
      roundsBeforeLong: 4,
    });

    const todo = await repo.createSpace({ name: 'Tasks', preset: 'todo' });
    const todoBoards = await repo.listBoards(todo.id);
    expect(todoBoards.map((board) => board.name)).toEqual(['Todo']);
    expect((await repo.listColumns(todoBoards[0].id)).map((column) => column.title)).toEqual([
      'Todo',
      'In progress',
      'Done',
    ]);
    expect(await repo.listDocs(todo.id)).toEqual([]);

    const project = await repo.createSpace({ name: 'Project', preset: 'project-tracker' });
    const projectBoards = await repo.listBoards(project.id);
    expect(projectBoards.map((board) => board.name)).toEqual(['Roadmap']);
    expect((await repo.listColumns(projectBoards[0].id)).map((column) => column.title)).toEqual([
      'Backlog',
      'Next',
      'In progress',
      'Done',
    ]);
    const projectDocs = await repo.listDocs(project.id);
    expect(projectDocs.map((doc) => [doc.collection, doc.title])).toEqual([
      ['page', 'Project brief'],
      ['note', 'Meeting notes'],
    ]);
    expect(projectDocs.every((doc) => doc.parentId === null && doc.bodyMd.trim().length > 0)).toBe(
      true,
    );

    const planner = await repo.createSpace({ name: 'Planner', preset: 'personal-planner' });
    const plannerBoards = await repo.listBoards(planner.id);
    expect(plannerBoards.map((board) => board.name)).toEqual(['This week']);
    expect((await repo.listColumns(plannerBoards[0].id)).map((column) => column.title)).toEqual([
      'To do',
      'Doing',
      'Done',
    ]);
    expect((await repo.listDocs(planner.id)).map((doc) => [doc.collection, doc.title])).toEqual([
      ['page', 'Weekly review'],
      ['note', 'Inbox'],
    ]);

    const study = await repo.createSpace({ name: 'Study', preset: 'study' });
    const studyBoards = await repo.listBoards(study.id);
    expect(studyBoards.map((board) => board.name)).toEqual(['Study plan']);
    expect((await repo.listColumns(studyBoards[0].id)).map((column) => column.title)).toEqual([
      'To study',
      'Studying',
      'Reviewed',
    ]);
    expect((await repo.listDocs(study.id)).map((doc) => [doc.collection, doc.title])).toEqual([
      ['page', 'Lecture notes'],
    ]);
    expect(await repo.getTimerCfg(study.id)).toMatchObject({
      focusMin: 50,
      shortBreakMin: 10,
      longBreakMin: 20,
      roundsBeforeLong: 3,
    });

    // Seeded data stays inside each space and leaves existing spaces untouched.
    expect((await repo.listBoards(existing.id)).map((board) => board.id)).toEqual([existingBoard.id]);
    expect((await repo.listDocs(existing.id))).toEqual([]);
    expect(await repo.listSpaces()).toHaveLength(6);
    await expect(
      repo.createSpace({ name: 'Bad', preset: 'nope' as never }),
    ).rejects.toThrow(/unknown space preset/i);
  });

  it('cascades space deletion and blocks deleting the last space', async () => {
    const first = await repo.createSpace({ name: 'One' });
    await expect(repo.deleteSpace(first.id)).rejects.toThrow(/at least one space/i);
    const second = await repo.createSpace({ name: 'Two' });
    const board = await repo.createBoard(second.id, { name: 'B' });
    const column = await repo.createColumn(board.id, { title: 'Todo' });
    const card = await repo.createCard(column.id, { title: 'Card' });
    const doc = await repo.createDoc({ spaceId: second.id, collection: 'page', title: 'P' });
    await repo.addTimerLog({ id: 'l1', spaceId: second.id, kind: 'focus', startedAt: 1, endedAt: 2, completed: true });
    const counts = await repo.spaceCounts(second.id);
    expect(counts).toMatchObject({ boards: 1, columns: 1, cards: 1, pages: 1, notes: 0, logs: 1 });

    await repo.deleteSpace(second.id);
    expect(await repo.listSpaces()).toHaveLength(1);
    expect(await database.boards.get(board.id)).toBeUndefined();
    expect(await database.columns.get(column.id)).toBeUndefined();
    expect(await database.cards.get(card.id)).toBeUndefined();
    expect(await database.docs.get(doc.id)).toBeUndefined();
    expect(await database.timerCfg.get(second.id)).toBeUndefined();
    expect(await database.timerLogs.where('spaceId').equals(second.id).count()).toBe(0);
  });
});

describe('board, column and card repositories', () => {
  it('supports board CRUD, ordering, and cascade delete', async () => {
    const space = await repo.createSpace({ name: 'S' });
    const a = await repo.createBoard(space.id, { name: 'A' });
    const b = await repo.createBoard(space.id, { name: 'B' });
    const c = await repo.createBoard(space.id, { name: 'C' });
    expect((await repo.listBoards(space.id)).map((board) => board.name)).toEqual(['A', 'B', 'C']);
    await repo.moveBoard(c.id, 0);
    expect((await repo.listBoards(space.id)).map((board) => board.name)).toEqual(['C', 'A', 'B']);
    await repo.moveBoard(c.id, 2);
    expect((await repo.listBoards(space.id)).map((board) => board.name)).toEqual(['A', 'B', 'C']);
    await repo.updateBoard(a.id, { name: 'Renamed', color: 'plum' });
    expect((await repo.listBoards(space.id))[0]).toMatchObject({ name: 'Renamed', color: 'plum' });
    const col = await repo.createColumn(a.id, { title: 'Todo' });
    const card = await repo.createCard(col.id, { title: 'Card' });
    await repo.deleteBoard(a.id);
    expect(await database.columns.get(col.id)).toBeUndefined();
    expect(await database.cards.get(card.id)).toBeUndefined();
    expect((await repo.listBoards(space.id)).map((board) => board.id)).not.toContain(a.id);
    expect(b.id).toBeTruthy();
  });

  it('handles column delete with cards via move, explicit delete, or rejection', async () => {
    const space = await repo.createSpace({ name: 'S' });
    const board = await repo.createBoard(space.id, { name: 'B' });
    const todo = await repo.createColumn(board.id, { title: 'Todo' });
    const done = await repo.createColumn(board.id, { title: 'Done' });
    const c1 = await repo.createCard(todo.id, { title: 'One' });
    const c2 = await repo.createCard(todo.id, { title: 'Two' });

    await expect(repo.deleteColumn(todo.id)).rejects.toThrow(/contains cards/i);
    expect(await database.columns.get(todo.id)).toBeDefined();

    await repo.deleteColumn(todo.id, { moveToColumnId: done.id });
    expect(await database.columns.get(todo.id)).toBeUndefined();
    const moved = await repo.listCardsByColumn(done.id);
    expect(moved.map((card) => card.id)).toEqual([c1.id, c2.id]);
    expect(moved.every((card) => card.columnId === done.id)).toBe(true);

    const c3 = await repo.createCard(done.id, { title: 'Three' });
    await repo.deleteColumn(done.id, { deleteCards: true });
    expect(await database.cards.get(c1.id)).toBeUndefined();
    expect(await database.cards.get(c2.id)).toBeUndefined();
    expect(await database.cards.get(c3.id)).toBeUndefined();
    expect(await repo.listColumns(board.id)).toHaveLength(0);
  });

  it('reorders columns and moves cards across columns transactionally', async () => {
    const space = await repo.createSpace({ name: 'S' });
    const board = await repo.createBoard(space.id, { name: 'B' });
    const colA = await repo.createColumn(board.id, { title: 'A' });
    const colB = await repo.createColumn(board.id, { title: 'B' });
    const colC = await repo.createColumn(board.id, { title: 'C' });
    await repo.moveColumn(colC.id, 0);
    expect((await repo.listColumns(board.id)).map((column) => column.title)).toEqual(['C', 'A', 'B']);
    await repo.moveColumn(colA.id, 0);
    expect((await repo.listColumns(board.id)).map((column) => column.title)).toEqual(['A', 'C', 'B']);

    const k1 = await repo.createCard(colA.id, { title: '1' });
    const k2 = await repo.createCard(colA.id, { title: '2' });
    const k3 = await repo.createCard(colA.id, { title: '3' });
    await repo.moveCard(k3.id, colA.id, 0);
    expect((await repo.listCardsByColumn(colA.id)).map((card) => card.title)).toEqual(['3', '1', '2']);

    // Move across columns into an empty column then in the middle of another.
    await repo.moveCard(k1.id, colB.id, 0);
    expect((await repo.listCardsByColumn(colB.id)).map((card) => card.id)).toEqual([k1.id]);
    await repo.moveCard(k2.id, colB.id, 0);
    await repo.moveCard(k3.id, colB.id, 2);
    expect((await repo.listCardsByColumn(colB.id)).map((card) => card.title)).toEqual(['2', '1', '3']);
    expect(await repo.listCardsByColumn(colA.id)).toHaveLength(0);

    await repo.updateCard(k2.id, { title: 'Two', bodyMd: 'body', labels: [' x ', ''] });
    const updated = await database.cards.get(k2.id);
    expect(updated).toMatchObject({ title: 'Two', bodyMd: 'body', labels: ['x'] });
    await repo.deleteCard(k2.id);
    expect(await database.cards.get(k2.id)).toBeUndefined();
  });
});

describe('document repositories', () => {
  it('creates pages/notes and cascades page descendant deletes', async () => {
    const space = await repo.createSpace({ name: 'S' });
    const root = await repo.createDoc({ spaceId: space.id, collection: 'page', title: 'Root' });
    const child = await repo.createDoc({ spaceId: space.id, collection: 'page', parentId: root.id, title: 'Child' });
    const grandchild = await repo.createDoc({ spaceId: space.id, collection: 'page', parentId: child.id, title: 'Grandchild' });
    const note = await repo.createDoc({ spaceId: space.id, collection: 'note', bodyMd: 'A note' });
    await repo.deleteDoc(root.id);
    expect(await database.docs.get(root.id)).toBeUndefined();
    expect(await database.docs.get(child.id)).toBeUndefined();
    expect(await database.docs.get(grandchild.id)).toBeUndefined();
    expect(await database.docs.get(note.id)).toBeDefined();
  });

  it('reorders sibling pages', async () => {
    const space = await repo.createSpace({ name: 'S' });
    const a = await repo.createDoc({ spaceId: space.id, collection: 'page', title: 'A' });
    const b = await repo.createDoc({ spaceId: space.id, collection: 'page', title: 'B' });
    const c = await repo.createDoc({ spaceId: space.id, collection: 'page', title: 'C' });
    await repo.reorderPage(c.id, 0);
    const pages = (await repo.listDocs(space.id)).filter((doc) => doc.collection === 'page');
    expect(pages.map((doc) => doc.title)).toEqual(['C', 'A', 'B']);
    await repo.reorderPage(c.id, 2);
    const again = (await repo.listDocs(space.id)).filter((doc) => doc.collection === 'page');
    expect(again.map((doc) => doc.title)).toEqual(['A', 'B', 'C']);
    expect(a.id && b.id && c.id).toBeTruthy();
  });

  it('moves documents between collections, deriving titles and promoting children', async () => {
    const space = await repo.createSpace({ name: 'S' });
    const note = await repo.createDoc({
      spaceId: space.id,
      collection: 'note',
      bodyMd: '\n# My first note\nBody text',
      tags: ['idea'],
    });
    const page = await repo.moveDocToCollection(note.id, 'page');
    expect(page.collection).toBe('page');
    expect(page.parentId).toBeNull();
    expect(page.title).toBe('My first note');
    expect(page.tags).toEqual(['idea']);
    expect(page.createdAt).toBe(note.createdAt);

    const siblingA = await repo.createDoc({ spaceId: space.id, collection: 'page', title: 'A' });
    const parent = await repo.createDoc({ spaceId: space.id, collection: 'page', title: 'Parent' });
    const child1 = await repo.createDoc({ spaceId: space.id, collection: 'page', parentId: parent.id, title: 'Child 1' });
    const child2 = await repo.createDoc({ spaceId: space.id, collection: 'page', parentId: parent.id, title: 'Child 2' });
    await repo.reorderPage(parent.id, 0);
    const demoted = await repo.moveDocToCollection(parent.id, 'note');
    expect(demoted.collection).toBe('note');
    expect(demoted.parentId).toBeNull();
    expect(demoted.tags).toEqual([]);
    const after = await repo.listDocs(space.id);
    const pages = after.filter((doc) => doc.collection === 'page');
    const promoted1 = pages.find((doc) => doc.id === child1.id)!;
    const promoted2 = pages.find((doc) => doc.id === child2.id)!;
    expect(promoted1.parentId).toBeNull();
    expect(promoted2.parentId).toBeNull();
    // Parent was moved to index 0 before demotion, so its children take that slot.
    expect(pages.map((doc) => doc.title)).toEqual(['Child 1', 'Child 2', 'My first note', 'A']);
    // content preserved
    expect(promoted1.bodyMd).toBe(child1.bodyMd);
    expect(siblingA.id).toBeTruthy();
  });
});

describe('timer and meta repositories', () => {
  it('validates and persists timer settings and meta', async () => {
    const space = await repo.createSpace({ name: 'S' });
    const saved = await repo.saveTimerCfg({ spaceId: space.id, focusMin: 10.5, shortBreakMin: 2, longBreakMin: 8, roundsBeforeLong: 3 });
    expect(saved.focusMin).toBe(10.5);
    expect(await repo.getTimerCfg(space.id)).toEqual(saved);
    await expect(
      repo.saveTimerCfg({ spaceId: space.id, focusMin: 0, shortBreakMin: 2, longBreakMin: 8, roundsBeforeLong: 3 }),
    ).rejects.toThrow();
    await expect(
      repo.saveTimerCfg({ spaceId: space.id, focusMin: Number.NaN, shortBreakMin: 2, longBreakMin: 8, roundsBeforeLong: 3 }),
    ).rejects.toThrow();

    await repo.setTimerRun({
      id: 'active', spaceId: space.id, kind: 'focus', endsAt: 100, remainingMs: 100, round: 1, startedAt: 1,
    });
    expect((await repo.getTimerRun())?.spaceId).toBe(space.id);
    await repo.clearTimerRun();
    expect(await repo.getTimerRun()).toBeUndefined();

    await repo.setMeta('lastSpaceId', space.id);
    expect(await repo.getMeta('lastSpaceId')).toBe(space.id);
    await repo.deleteMeta('lastSpaceId');
    expect(await repo.getMeta('lastSpaceId')).toBeUndefined();
  });
});
