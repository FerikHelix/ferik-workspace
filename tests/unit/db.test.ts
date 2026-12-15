import { afterEach, describe, expect, it } from 'vitest';
import { WorkspaceDB } from '@/app/db/db';
import { currentDbVersion, dbMigrations } from '@/app/db/migrations';

const now = 1_700_000_000_000;
let counter = 0;
const openDbs: WorkspaceDB[] = [];

function freshDb(): WorkspaceDB {
  const database = new WorkspaceDB(`test-db-${Date.now()}-${++counter}`);
  openDbs.push(database);
  return database;
}

afterEach(async () => {
  for (const database of openDbs.splice(0)) {
    database.close();
    await database.delete();
  }
});

describe('Dexie database', () => {
  it('registers schema migrations starting at version 1', () => {
    expect(currentDbVersion).toBeGreaterThanOrEqual(1);
    expect(dbMigrations[1]).toBeDefined();
    expect(Object.keys(dbMigrations[1].stores)).toEqual(
      expect.arrayContaining([
        'spaces',
        'boards',
        'columns',
        'cards',
        'docs',
        'timerCfg',
        'timerLogs',
        'timerRun',
        'appMeta',
      ]),
    );
  });

  it('opens and round-trips every entity', async () => {
    const database = freshDb();
    await database.open();

    const space = { id: 's1', name: 'Personal', description: 'd', accent: 'clay' as const, createdAt: now, updatedAt: now };
    await database.spaces.add(space);
    expect(await database.spaces.get('s1')).toEqual(space);

    const board = { id: 'b1', spaceId: 's1', name: 'Board', color: 'slate' as const, order: 'a0', createdAt: now, updatedAt: now };
    await database.boards.add(board);
    expect(await database.boards.where('spaceId').equals('s1').first()).toEqual(board);

    const column = { id: 'c1', boardId: 'b1', title: 'Todo', order: 'a0', createdAt: now, updatedAt: now };
    await database.columns.add(column);
    expect(await database.columns.get('c1')).toEqual(column);

    const card = {
      id: 'k1', boardId: 'b1', columnId: 'c1', title: 'Card', bodyMd: '**x**',
      labels: ['a'], order: 'a0', createdAt: now, updatedAt: now,
    };
    await database.cards.add(card);
    expect(await database.cards.where('columnId').equals('c1').first()).toEqual(card);

    const doc = {
      id: 'd1', spaceId: 's1', collection: 'page' as const, parentId: null, title: 'Page',
      bodyMd: '# Hello', tags: ['t'], pinned: false, order: 'a0', createdAt: now, updatedAt: now,
    };
    await database.docs.add(doc);
    expect(await database.docs.get('d1')).toEqual(doc);

    const cfg = { spaceId: 's1', focusMin: 25, shortBreakMin: 5, longBreakMin: 15, roundsBeforeLong: 4 };
    await database.timerCfg.put(cfg);
    expect(await database.timerCfg.get('s1')).toEqual(cfg);

    const log = { id: 'l1', spaceId: 's1', kind: 'focus' as const, startedAt: now, endedAt: now + 1, completed: true };
    await database.timerLogs.add(log);
    expect(await database.timerLogs.where('spaceId').equals('s1').toArray()).toEqual([log]);

    const run = { id: 'active' as const, spaceId: 's1', kind: 'focus' as const, endsAt: now + 10, remainingMs: 10, round: 1, startedAt: now };
    await database.timerRun.put(run);
    expect(await database.timerRun.get('active')).toEqual(run);

    await database.appMeta.put({ key: 'lastSpaceId', value: 's1' });
    expect(await database.appMeta.get('lastSpaceId')).toEqual({ key: 'lastSpaceId', value: 's1' });
  });
});
