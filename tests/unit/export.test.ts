import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WorkspaceDB } from '@/app/db/db';
import { Repositories } from '@/app/db/repositories';
import { buildExportEnvelope, exportFilename, exportWorkspace } from '@/app/io/export';
import { BACKUP_STATE_KEY, type ExportEnvelope } from '@/app/domain/schemas';
import { defaultBackupState, recordBackupChange } from '@/app/domain/backup';

let counter = 0;
let database: WorkspaceDB;
let repo: Repositories;

beforeEach(async () => {
  database = new WorkspaceDB(`export-test-${Date.now()}-${++counter}`);
  repo = new Repositories(database);
  await database.open();
});

afterEach(async () => {
  database.close();
  await database.delete();
});

async function seedTwoSpaces() {
  const work = await repo.createSpace({ name: 'Work', accent: 'moss' });
  const home = await repo.createSpace({ name: 'Home', accent: 'plum' });
  const board = await repo.createBoard(work.id, { name: 'Roadmap', color: 'indigo' });
  const col = await repo.createColumn(board.id, { title: 'Todo' });
  const card = await repo.createCard(col.id, { title: 'First', bodyMd: 'body', labels: ['x'] });
  await repo.createDoc({ spaceId: work.id, collection: 'page', title: 'Page' });
  await repo.createDoc({ spaceId: work.id, collection: 'note', bodyMd: 'note body', tags: ['t'], pinned: true });
  await repo.saveTimerCfg({ spaceId: work.id, focusMin: 30, shortBreakMin: 5, longBreakMin: 15, roundsBeforeLong: 4 });
  await repo.addTimerLog({ id: 'log-1', spaceId: work.id, kind: 'focus', startedAt: 1000, endedAt: 2000, completed: true });
  const homeBoard = await repo.createBoard(home.id, { name: 'Chores' });
  void homeBoard;
  return { work, home, board, col, card };
}

describe('export serializer', () => {
  it('exports the entire workspace with all owned data', async () => {
    const { work, home, board, card } = await seedTwoSpaces();
    const now = new Date('2026-12-15T10:00:00.000Z');
    const envelope = await buildExportEnvelope(database, { now });
    expect(envelope).toMatchObject({
      app: 'ferik-workspace',
      schemaVersion: 1,
      exportedAt: now.toISOString(),
    });
    expect(envelope.spaces.map((entry) => entry.space.name)).toEqual(['Work', 'Home']);
    const workEntry = envelope.spaces.find((entry) => entry.space.id === work.id)!;
    expect(workEntry.boards).toHaveLength(1);
    expect(workEntry.boards[0].board.id).toBe(board.id);
    expect(workEntry.boards[0].columns).toHaveLength(1);
    expect(workEntry.boards[0].cards[0].id).toBe(card.id);
    expect(workEntry.docs).toHaveLength(2);
    expect(workEntry.timer.settings.focusMin).toBe(30);
    expect(workEntry.timer.logs).toHaveLength(1);
    expect(envelope.spaces.find((entry) => entry.space.id === home.id)!.boards).toHaveLength(1);
  });

  it('exports a single space', async () => {
    const { work } = await seedTwoSpaces();
    const envelope = await buildExportEnvelope(database, { spaceId: work.id });
    expect(envelope.spaces).toHaveLength(1);
    expect(envelope.spaces[0].space.id).toBe(work.id);
    await expect(buildExportEnvelope(database, { spaceId: 'missing' })).rejects.toThrow(/not found/i);
  });

  it('excludes the active timer run and device preferences', async () => {
    const { work } = await seedTwoSpaces();
    await repo.setTimerRun({
      id: 'active', spaceId: work.id, kind: 'focus', endsAt: 999999, remainingMs: 1234, round: 2, startedAt: 100,
    });
    await repo.setMeta('lastSpaceId', work.id);
    await repo.setMeta('lastToolBySpace', { [work.id]: 'notes' });
    await repo.setMeta(BACKUP_STATE_KEY, recordBackupChange(defaultBackupState()));
    const envelope = await buildExportEnvelope(database, { now: new Date('2026-12-15T10:00:00.000Z') });
    const json = JSON.stringify(envelope);
    expect(json).not.toContain('"active"');
    expect(json).not.toContain('lastSpaceId');
    expect(json).not.toContain('lastToolBySpace');
    expect(json).not.toContain('backupState');
    expect(json).not.toContain('remainingMs');
    expect(Object.keys(envelope).sort()).toEqual(['app', 'exportedAt', 'schemaVersion', 'spaces']);
    expect(Object.keys(envelope.spaces[0]).sort()).toEqual(['boards', 'docs', 'space', 'timer']);
    expect(Object.keys(envelope.spaces[0].timer).sort()).toEqual(['logs', 'settings']);
  });

  it('downloads a parseable JSON file and clears the backup reminder', async () => {
    const { work } = await seedTwoSpaces();
    await repo.setMeta(BACKUP_STATE_KEY, { changesSinceExport: 8, dismissedAtChanges: null, lastExportAt: null });
    const downloads: Array<{ filename: string; text: string; mime: string }> = [];
    const now = new Date('2026-12-15T10:00:00.000Z');
    const result = await exportWorkspace(database, {
      spaceId: work.id,
      now,
      download: (filename, text, mime) => downloads.push({ filename, text, mime }),
    });
    expect(downloads).toHaveLength(1);
    expect(downloads[0].filename).toBe('ferik-workspace-work-2026-12-15.json');
    expect(downloads[0].mime).toBe('application/json');
    const parsed = JSON.parse(downloads[0].text) as ExportEnvelope;
    expect(parsed.spaces).toHaveLength(1);
    expect(parsed.spaces[0].space.id).toBe(work.id);
    expect(result.filename).toBe(downloads[0].filename);
    const meta = await repo.getMeta(BACKUP_STATE_KEY);
    expect(meta).toMatchObject({ changesSinceExport: 0, dismissedAtChanges: null, lastExportAt: now.toISOString() });
  });

  it('does not clear the reminder if download fails', async () => {
    const { work } = await seedTwoSpaces();
    await repo.setMeta(BACKUP_STATE_KEY, { changesSinceExport: 8, dismissedAtChanges: null, lastExportAt: null });
    await expect(
      exportWorkspace(database, {
        spaceId: work.id,
        download: () => {
          throw new Error('download blocked');
        },
      }),
    ).rejects.toThrow('download blocked');
    expect(await repo.getMeta(BACKUP_STATE_KEY)).toMatchObject({ changesSinceExport: 8 });
  });

  it('builds readable filenames', () => {
    const now = new Date('2026-12-15T10:00:00.000Z');
    expect(exportFilename(null, now)).toBe('ferik-workspace-2026-12-15.json');
    expect(exportFilename('My Work Space!', now)).toBe('ferik-workspace-my-work-space-2026-12-15.json');
  });
});
