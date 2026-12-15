import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WorkspaceDB } from '@/app/db/db';
import { Repositories } from '@/app/db/repositories';
import { buildExportEnvelope, serializeEnvelope } from '@/app/io/export';
import {
  ImportError,
  summarizeEnvelope,
} from '@/app/io/envelope-migrations';
import {
  parseImportObject,
  parseImportText,
} from '@/app/io/envelope-migrations';
import { applyAddImport, applyImport, applyReplaceImport } from '@/app/io/import';
import type { ExportEnvelope } from '@/app/domain/schemas';
import { BACKUP_STATE_KEY } from '@/app/domain/schemas';

let counter = 0;
let database: WorkspaceDB;
let repo: Repositories;

beforeEach(async () => {
  database = new WorkspaceDB(`import-test-${Date.now()}-${++counter}`);
  repo = new Repositories(database);
  await database.open();
});

afterEach(async () => {
  database.close();
  await database.delete();
});

async function seedWorkspace(spaceName: string) {
  const space = await repo.createSpace({ name: spaceName, accent: 'moss' });
  const board = await repo.createBoard(space.id, { name: 'Main', color: 'ochre' });
  const todo = await repo.createColumn(board.id, { title: 'Todo' });
  const done = await repo.createColumn(board.id, { title: 'Done' });
  const c1 = await repo.createCard(todo.id, { title: 'Card 1', bodyMd: '**one**', labels: ['a'] });
  const c2 = await repo.createCard(todo.id, { title: 'Card 2' });
  await repo.createCard(done.id, { title: 'Card 3' });
  await repo.moveCard(c2.id, done.id, 0);
  const page = await repo.createDoc({ spaceId: space.id, collection: 'page', title: 'Parent', bodyMd: 'parent' });
  await repo.createDoc({ spaceId: space.id, collection: 'page', parentId: page.id, title: 'Child', bodyMd: 'child' });
  const note = await repo.createDoc({
    spaceId: space.id, collection: 'note', bodyMd: 'Note line', tags: ['tag1', 'tag2'], pinned: true,
  });
  await repo.saveTimerCfg({ spaceId: space.id, focusMin: 40, shortBreakMin: 7, longBreakMin: 20, roundsBeforeLong: 3 });
  await repo.addTimerLog({
    id: crypto.randomUUID(), spaceId: space.id, kind: 'focus', startedAt: 1000, endedAt: 61000, completed: true,
  });
  return { space, board, todo, done, c1, c2, page, note };
}

describe('import validation', () => {
  it('rejects malformed JSON, wrong shape, and newer versions', async () => {
    expect(() => parseImportText('{ not json')).toThrow(ImportError);
    try {
      parseImportText('{ not json');
    } catch (error) {
      expect((error as ImportError).message).toMatch(/not a valid workspace export/i);
    }
    expect(() => parseImportText(JSON.stringify({ hello: 'world' }))).toThrow(/not a valid workspace export/i);
    expect(() =>
      parseImportText(JSON.stringify({ app: 'ferik-workspace', schemaVersion: 1, exportedAt: 'x', spaces: 'nope' })),
    ).toThrow(/not a valid workspace export/i);
    expect(() =>
      parseImportText(
        JSON.stringify({
          app: 'ferik-workspace',
          schemaVersion: 99,
          exportedAt: new Date().toISOString(),
          spaces: [],
        }),
      ),
    ).toThrow(/newer version/i);
  });

  it('migrates older schema versions in memory', async () => {
    const source = await seedWorkspace('Legacy');
    const envelope = await buildExportEnvelope(database, { spaceId: source.space.id });
    const legacy = {
      version: 0,
      exportedAt: envelope.exportedAt,
      spaces: envelope.spaces,
    };
    const migrated = parseImportText(JSON.stringify(legacy));
    expect(migrated.schemaVersion).toBe(1);
    expect(migrated.app).toBe('ferik-workspace');
    expect(migrated.spaces).toHaveLength(1);
    expect(migrated.spaces[0].space.name).toBe('Legacy');
  });

  it('accepts optional ids and generates them on import', async () => {
    const source = await seedWorkspace('NoIds');
    const envelope = await buildExportEnvelope(database, { spaceId: source.space.id });
    const noIds = JSON.parse(JSON.stringify(envelope)) as ExportEnvelope;
    delete (noIds.spaces[0].space as Partial<typeof noIds.spaces[0]['space']>).id;
    delete (noIds.spaces[0].docs[0] as Partial<typeof noIds.spaces[0]['docs'][0]>).id;
    delete (noIds.spaces[0].timer.logs[0] as Partial<typeof noIds.spaces[0]['timer']['logs'][0]>).id;
    const parsed = parseImportObject(noIds);
    expect(parsed.spaces[0].space.id).toBeTruthy();
    expect(parsed.spaces[0].docs[0].id).toBeTruthy();
    expect(parsed.spaces[0].timer.logs[0].id).toBeTruthy();
    expect(parsed.spaces[0].timer.settings.spaceId).toBe(parsed.spaces[0].space.id);
  });

  it('summarizes spaces and item counts for preview', async () => {
    await seedWorkspace('One');
    const envelope = await buildExportEnvelope(database);
    const summary = summarizeEnvelope(envelope);
    expect(summary.spaces).toHaveLength(1);
    expect(summary.spaces[0]).toMatchObject({ name: 'One', boards: 1, pages: 2, notes: 1, cards: 3 });
    expect(summary.totals).toMatchObject({ boards: 1, pages: 2, notes: 1, cards: 3 });
  });
});

describe('replace import', () => {
  it('downloads a safety backup first, replaces atomically, and clears backup reminder', async () => {
    const original = await seedWorkspace('Original');
    const envelope = await buildExportEnvelope(database, { spaceId: original.space.id });
    await seedWorkspace('Another');
    await repo.setMeta(BACKUP_STATE_KEY, { changesSinceExport: 10, dismissedAtChanges: null, lastExportAt: null });

    const downloads: Array<{ filename: string; text: string }> = [];
    const now = new Date('2026-12-15T10:00:00.000Z');
    await applyReplaceImport(database, envelope, {
      now,
      download: (filename, text) => downloads.push({ filename, text }),
    });

    expect(downloads).toHaveLength(1);
    const backup = JSON.parse(downloads[0].text) as ExportEnvelope;
    expect(backup.spaces.map((entry) => entry.space.name)).toEqual(['Original', 'Another']);
    const spaces = await repo.listSpaces();
    expect(spaces.map((space) => space.name)).toEqual(['Original']);
    expect(spaces[0].id).toBe(original.space.id);
    expect(await repo.listBoards(spaces[0].id)).toHaveLength(1);
    expect(await database.cards.count()).toBe(3);
    expect(await database.docs.count()).toBe(3);
    expect(await database.timerLogs.count()).toBe(1);
    const meta = await repo.getMeta(BACKUP_STATE_KEY);
    expect(meta).toMatchObject({ changesSinceExport: 0, lastExportAt: now.toISOString() });
    // Active run is cleared on replace.
    await repo.setTimerRun({
      id: 'active', spaceId: spaces[0].id, kind: 'focus', endsAt: 10, remainingMs: 10, round: 1, startedAt: 1,
    });
    await applyReplaceImport(database, envelope, { download: () => {} });
    expect(await repo.getTimerRun()).toBeUndefined();
  });

  it('aborts without changing data when the backup fails', async () => {
    const original = await seedWorkspace('Original');
    const envelope = await buildExportEnvelope(database, { spaceId: original.space.id });
    await seedWorkspace('Keep me');
    const before = await repo.listSpaces();
    await expect(
      applyReplaceImport(database, envelope, {
        download: () => {
          throw new Error('disk full');
        },
      }),
    ).rejects.toThrow(/backup failed|could not create a safety backup/i);
    expect((await repo.listSpaces()).map((space) => space.name)).toEqual(before.map((space) => space.name));
    expect(await database.cards.count()).toBe(before.length * 3);
  });

  it('rolls back on write error', async () => {
    const original = await seedWorkspace('Original');
    const envelope = await buildExportEnvelope(database, { spaceId: original.space.id });
    await seedWorkspace('Before');
    const beforeSpaces = (await repo.listSpaces()).map((space) => space.name);
    const bad = JSON.parse(JSON.stringify(envelope)) as ExportEnvelope;
    // A BigInt cannot be structured-cloned, forcing a write error mid-transaction.
    (bad.spaces[0].boards[0].cards[0] as unknown as { bodyMd: unknown }).bodyMd = () => {};
    await expect(
      applyReplaceImport(database, bad, { download: () => {} }),
    ).rejects.toThrow(/Import failed/i);
    expect((await repo.listSpaces()).map((space) => space.name)).toEqual(beforeSpaces);
    expect(await database.cards.count()).toBe(6);
  });
});

describe('add as new spaces', () => {
  it('preserves existing data, remaps ids, and suffixes colliding names', async () => {
    const source = await seedWorkspace('Work');
    const envelope = await buildExportEnvelope(database, { spaceId: source.space.id });
    const existingBefore = await repo.listSpaces();
    const existingBoards = await database.boards.toArray();
    const existingDocs = await database.docs.toArray();

    const result = await applyAddImport(database, envelope);
    expect(result.spaceIds).toHaveLength(1);
    const spaces = await repo.listSpaces();
    expect(spaces).toHaveLength(2);
    const original = spaces.find((space) => space.id === existingBefore[0].id)!;
    const imported = spaces.find((space) => space.id !== existingBefore[0].id)!;
    expect(original.name).toBe('Work');
    expect(imported.name).toBe('Work (imported)');
    expect(imported.id).not.toBe(source.space.id);
    // Existing rows unchanged.
    expect(await database.boards.toArray()).toEqual(expect.arrayContaining(existingBoards));
    expect(await database.docs.toArray()).toEqual(expect.arrayContaining(existingDocs));

    // No cross-space references.
    const importedBoards = await repo.listBoards(imported.id);
    expect(importedBoards).toHaveLength(1);
    expect(importedBoards[0].spaceId).toBe(imported.id);
    const importedBoardIds = importedBoards.map((board) => board.id);
    expect(importedBoardIds).not.toContain(source.board.id);
    const importedColumns = await repo.listColumns(importedBoards[0].id);
    expect(importedColumns.map((column) => column.title)).toEqual(['Todo', 'Done']);
    const docs = await repo.listDocs(imported.id);
    expect(docs).toHaveLength(3);
    const parent = docs.find((doc) => doc.title === 'Parent')!;
    const child = docs.find((doc) => doc.title === 'Child')!;
    expect(child.parentId).toBe(parent.id);
    expect(parent.spaceId).toBe(imported.id);
    const note = docs.find((doc) => doc.collection === 'note')!;
    expect(note).toMatchObject({ pinned: true, tags: ['tag1', 'tag2'] });
    const cfg = await repo.getTimerCfg(imported.id);
    expect(cfg).toMatchObject({ focusMin: 40, shortBreakMin: 7, longBreakMin: 20, roundsBeforeLong: 3 });
    const logs = await repo.listTimerLogs(imported.id);
    expect(logs).toHaveLength(1);
    expect(logs[0].spaceId).toBe(imported.id);
  });

  it('round-trips boards, ordering, hierarchy, notes, settings and logs', async () => {
    const source = await seedWorkspace('Round');
    const envelope = await buildExportEnvelope(database, { spaceId: source.space.id });
    const parsed = parseImportText(serializeEnvelope(envelope));
    const { spaceIds } = await applyImport(database, parsed, 'add');
    const importedId = spaceIds.find((id) => id !== source.space.id)!;
    const importedEnvelope = await buildExportEnvelope(database, { spaceId: importedId });
    const originalEntry = envelope.spaces[0];
    const importedEntry = importedEnvelope.spaces[0];
    expect(importedEntry.space.name).toBe('Round (imported)');
    expect(importedEntry.boards[0].columns.map((c) => c.title)).toEqual(
      originalEntry.boards[0].columns.map((c) => c.title),
    );
    expect(importedEntry.boards[0].cards.map((c) => c.title)).toEqual(
      originalEntry.boards[0].cards.map((c) => c.title),
    );
    expect(importedEntry.boards[0].cards.map((c) => c.bodyMd)).toEqual(
      originalEntry.boards[0].cards.map((c) => c.bodyMd),
    );
    expect(importedEntry.docs.map((d) => d.title)).toEqual(originalEntry.docs.map((d) => d.title));
    expect(importedEntry.docs.map((d) => d.parentId !== null)).toEqual(
      originalEntry.docs.map((d) => d.parentId !== null),
    );
    expect(importedEntry.timer.settings).toMatchObject({
      focusMin: 40, shortBreakMin: 7, longBreakMin: 20, roundsBeforeLong: 3,
    });
    expect(importedEntry.timer.logs).toHaveLength(originalEntry.timer.logs.length);
    expect(importedEntry.timer.logs[0]).toMatchObject({ kind: 'focus', startedAt: 1000, endedAt: 61000 });
  });

  it('rolls back on write error without leaving partial imported rows', async () => {
    const source = await seedWorkspace('Atomic');
    const envelope = await buildExportEnvelope(database, { spaceId: source.space.id });
    await seedWorkspace('Existing');
    const beforeCounts = {
      spaces: await database.spaces.count(),
      boards: await database.boards.count(),
      cards: await database.cards.count(),
      docs: await database.docs.count(),
    };
    const bad = JSON.parse(JSON.stringify(envelope)) as ExportEnvelope;
    (bad.spaces[0].boards[0].cards[0] as unknown as { bodyMd: unknown }).bodyMd = () => {};
    await expect(applyAddImport(database, bad)).rejects.toThrow(/Import failed/i);
    expect(await database.spaces.count()).toBe(beforeCounts.spaces);
    expect(await database.boards.count()).toBe(beforeCounts.boards);
    expect(await database.cards.count()).toBe(beforeCounts.cards);
    expect(await database.docs.count()).toBe(beforeCounts.docs);
  });
});
