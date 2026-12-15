import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceDB } from '@/app/db/db';
import { Repositories } from '@/app/db/repositories';
import { createWorkspaceStore, type WorkspaceStoreOptions } from '@/app/stores/workspace';
import {
  BACKUP_STATE_KEY,
  LAST_TOOL_KEY,
  ORIENTATION_HINT_DISMISSED_KEY,
} from '@/app/domain/schemas';
import { BACKUP_THRESHOLD } from '@/app/domain/backup';

let counter = 0;
let database: WorkspaceDB;
let repo: Repositories;

beforeEach(async () => {
  database = new WorkspaceDB(`store-test-${Date.now()}-${++counter}`);
  repo = new Repositories(database);
  await database.open();
});

afterEach(async () => {
  database.close();
  await database.delete();
  vi.useRealTimers();
});

function makeStore(options: WorkspaceStoreOptions = {}) {
  return createWorkspaceStore(repo, options);
}

describe('workspace store hydration', () => {
  it('seeds a Personal space on first run with defaults', async () => {
    const store = makeStore();
    await store.getState().hydrate();
    const state = store.getState();
    expect(state.hydrated).toBe(true);
    expect(state.spaces).toHaveLength(1);
    expect(state.spaces[0].name).toBe('Personal');
    expect(state.spaces[0].accent).toBe('clay');
    expect(state.activeSpaceId).toBe(state.spaces[0].id);
    expect(state.activeTool).toBe('board');
    expect(state.activeBoardId).toBeNull();
    expect(state.activePageId).toBeNull();
    expect(state.timerCfg?.focusMin).toBe(25);
    expect(await repo.listSpaces()).toHaveLength(1);
  });

  it('restores last space, tool, board and page without reseeding', async () => {
    const store1 = makeStore();
    await store1.getState().hydrate();
    const personal = store1.getState().spaces[0];
    const work = await store1.getState().createSpace({ name: 'Work', accent: 'moss' });
    const board = await store1.getState().createBoard({ name: 'Roadmap' });
    const page = await store1.getState().createDoc({ collection: 'page', title: 'Page 1' });
    await store1.getState().createDoc({ collection: 'page', title: 'Page 2' });
    await store1.getState().openPage(page.id);
    await store1.getState().openBoard(board.id);
    await store1.getState().setActiveTool('notes');

    const store2 = makeStore();
    await store2.getState().hydrate();
    const state = store2.getState();
    expect(state.spaces).toHaveLength(2);
    expect(state.spaces.map((space) => space.name)).toEqual(expect.arrayContaining(['Personal', 'Work']));
    expect(state.activeSpaceId).toBe(work.id);
    expect(state.activeTool).toBe('notes');
    expect(state.activeBoardId).toBe(board.id);
    expect(state.activePageId).toBe(page.id);
    expect(personal.id).not.toBe(work.id);
  });

  it('persists orientation hint dismissal and auto-dismisses when workspace has content', async () => {
    const store = makeStore();
    await store.getState().hydrate();
    expect(store.getState().orientationHintDismissed).toBe(false);

    await store.getState().dismissOrientationHint();
    expect(store.getState().orientationHintDismissed).toBe(true);
    expect(await repo.getMeta(ORIENTATION_HINT_DISMISSED_KEY)).toBe(true);

    const dismissedStore = makeStore();
    await dismissedStore.getState().hydrate();
    expect(dismissedStore.getState().orientationHintDismissed).toBe(true);

    // A workspace that already has content auto-dismisses the hint and persists it.
    await repo.deleteMeta(ORIENTATION_HINT_DISMISSED_KEY);
    const spaceId = store.getState().activeSpaceId!;
    await repo.createBoard(spaceId, { name: 'Existing board' });
    const contentStore = makeStore();
    await contentStore.getState().hydrate();
    expect(contentStore.getState().orientationHintDismissed).toBe(true);
    expect(await repo.getMeta(ORIENTATION_HINT_DISMISSED_KEY)).toBe(true);
  });

  it('does not seed a default space when spaces already exist', async () => {
    await repo.createSpace({ name: 'Existing' });
    const store = makeStore();
    await store.getState().hydrate();
    const spaces = await repo.listSpaces();
    expect(spaces).toHaveLength(1);
    expect(spaces[0].name).toBe('Existing');
    expect(store.getState().activeSpaceId).toBe(spaces[0].id);
  });
});

describe('workspace store actions', () => {
  it('routes active space data through the repository and isolates spaces', async () => {
    const store = makeStore();
    await store.getState().hydrate();
    const a = store.getState().activeSpaceId!;
    const bSpace = await store.getState().createSpace({ name: 'B' });
    expect(store.getState().activeSpaceId).toBe(bSpace.id);
    const boardB = await store.getState().createBoard({ name: 'B board' });
    await store.getState().createCard(
      (await repo.createColumn(boardB.id, { title: 'Todo' })).id,
      { title: 'B card' },
    );
    await store.getState().reloadActiveSpace();
    expect(store.getState().cards.map((card) => card.title)).toEqual(['B card']);

    await store.getState().switchSpace(a);
    expect(store.getState().boards).toHaveLength(0);
    expect(store.getState().cards).toHaveLength(0);
    expect(store.getState().docs).toHaveLength(0);
    const toolMap = await repo.getMeta<Record<string, string>>(LAST_TOOL_KEY);
    expect(toolMap?.[a]).toBe('board');
    expect(toolMap?.[bSpace.id]).toBe('board');
  });

  it('creates preset-backed spaces with seeded content and selects the first board', async () => {
    const store = makeStore();
    await store.getState().hydrate();

    const blank = await store.getState().createSpace({ name: 'Blank' });
    expect(store.getState().activeSpaceId).toBe(blank.id);
    expect(store.getState().boards).toEqual([]);
    expect(store.getState().columns).toEqual([]);
    expect(store.getState().docs).toEqual([]);
    expect(store.getState().activeBoardId).toBeNull();

    const project = await store.getState().createSpace({
      name: 'Project',
      preset: 'project-tracker',
    });
    const state = store.getState();
    expect(state.activeSpaceId).toBe(project.id);
    expect(state.boards.map((board) => board.name)).toEqual(['Roadmap']);
    expect(state.activeBoardId).toBe(state.boards[0].id);
    expect(state.columns.map((column) => column.title)).toEqual([
      'Backlog',
      'Next',
      'In progress',
      'Done',
    ]);
    expect(state.docs.map((doc) => doc.title)).toEqual(['Project brief', 'Meeting notes']);
    expect(state.activePageId).toBe(state.docs.find((doc) => doc.collection === 'page')?.id);

    const study = await store.getState().createSpace({ name: 'Study', preset: 'study' });
    expect(store.getState().activeSpaceId).toBe(study.id);
    expect(store.getState().timerCfg).toMatchObject({
      focusMin: 50,
      shortBreakMin: 10,
      longBreakMin: 20,
      roundsBeforeLong: 3,
    });
    expect(store.getState().backupState.changesSinceExport).toBe(3);
  });

  it('tracks backup changes and resets after export state reload', async () => {
    const store = makeStore();
    await store.getState().hydrate();
    for (let i = 0; i < BACKUP_THRESHOLD; i++) {
      await store.getState().createBoard({ name: `Board ${i}` });
    }
    expect(store.getState().backupState.changesSinceExport).toBe(BACKUP_THRESHOLD);
    expect(await repo.getMeta(BACKUP_STATE_KEY)).toMatchObject({ changesSinceExport: BACKUP_THRESHOLD });
    await store.getState().dismissBackupReminder();
    expect(store.getState().backupState.dismissedAtChanges).toBe(BACKUP_THRESHOLD);
    // Simulate an export clearing the reminder state.
    await repo.setMeta(BACKUP_STATE_KEY, { changesSinceExport: 0, dismissedAtChanges: null, lastExportAt: new Date().toISOString() });
    await store.getState().reloadBackupState();
    expect(store.getState().backupState.changesSinceExport).toBe(0);
    expect(store.getState().backupState.dismissedAtChanges).toBeNull();
  });

  it('does not rewrite an unchanged document on save', async () => {
    const store = makeStore();
    await store.getState().hydrate();
    const doc = await store.getState().createDoc({ collection: 'note', bodyMd: 'hello' });
    const spy = vi.spyOn(repo, 'updateDoc');
    const before = await database.appMeta.get(BACKUP_STATE_KEY);
    await store.getState().updateDoc(doc.id, { bodyMd: 'hello' });
    expect(spy).not.toHaveBeenCalled();
    expect(await database.appMeta.get(BACKUP_STATE_KEY)).toEqual(before);
    await store.getState().updateDoc(doc.id, { bodyMd: 'changed' });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(store.getState().docs.find((entry) => entry.id === doc.id)?.bodyMd).toBe('changed');
  });

  it('enforces the global single-run timer guard and confirms replacement', async () => {
    let currentTime = Date.parse('2026-12-15T10:00:00.000Z');
    const store = makeStore({ now: () => currentTime });
    await store.getState().hydrate();
    const first = await store.getState().startTimer('focus');
    expect(first).toEqual({ started: true, needsConfirm: false });
    expect(store.getState().timerRun?.kind).toBe('focus');
    const second = await store.getState().startTimer('shortBreak');
    expect(second).toEqual({ started: false, needsConfirm: true });
    expect(store.getState().timerRun?.kind).toBe('focus');
    const confirmed = await store.getState().startTimer('shortBreak', { replace: true });
    expect(confirmed).toEqual({ started: true, needsConfirm: false });
    expect(store.getState().timerRun?.kind).toBe('shortBreak');
    expect(store.getState().timerLogs).toHaveLength(0);

    await store.getState().pauseTimer();
    expect(store.getState().timerRun?.endsAt).toBeNull();
    const pausedRemaining = store.getState().timerRun!.remainingMs;
    currentTime += 60_000;
    await store.getState().resumeTimer();
    expect(store.getState().timerRun?.endsAt).toBe(currentTime + pausedRemaining);
    await store.getState().stopTimer();
    expect(store.getState().timerRun).toBeNull();
    expect(store.getState().timerLogs).toHaveLength(0);
  });

  it('reconciles timer completion on tick and while away on boot', async () => {
    let currentTime = 1_000_000;
    const notices: unknown[] = [];
    const store = makeStore({ now: () => currentTime, onTimerComplete: (notice) => notices.push(notice) });
    await store.getState().hydrate();
    const spaceId = store.getState().activeSpaceId!;
    await repo.saveTimerCfg({ spaceId, focusMin: 1, shortBreakMin: 1, longBreakMin: 1, roundsBeforeLong: 4 });
    await store.getState().reloadActiveSpace();
    await store.getState().startTimer('focus');
    currentTime += 30_000;
    await store.getState().reconcileTimer(false);
    expect(store.getState().timerRun).not.toBeNull();
    expect(store.getState().timerLogs).toHaveLength(0);
    currentTime += 31_000;
    await store.getState().reconcileTimer(false);
    expect(store.getState().timerRun).toBeNull();
    expect(store.getState().timerLogs).toHaveLength(1);
    expect(store.getState().timerNotice).toMatchObject({
      kind: 'focus',
      spaceName: 'Personal',
      completedWhileAway: false,
    });
    expect(notices).toHaveLength(1);
    expect(await repo.getTimerRun()).toBeUndefined();

    // Deadline passes while the app is closed; boot reconciliation marks it away.
    const awayStore = makeStore({ now: () => currentTime + 10 * 60_000, onTimerComplete: (notice) => notices.push(notice) });
    await repo.setTimerRun({
      id: 'active',
      spaceId,
      kind: 'shortBreak',
      endsAt: currentTime + 60_000,
      remainingMs: 60_000,
      round: 1,
      startedAt: currentTime,
    });
    await awayStore.getState().hydrate();
    expect(awayStore.getState().timerRun).toBeNull();
    expect(awayStore.getState().timerNotice).toMatchObject({ completedWhileAway: true });
    expect(awayStore.getState().timerLogs).toHaveLength(2);
    expect(notices[1]).toMatchObject({ completedWhileAway: true });
  });

  it('applies valid routes and rejects stale routes', async () => {
    const store = makeStore();
    await store.getState().hydrate();
    const spaceId = store.getState().activeSpaceId!;
    const board = await store.getState().createBoard({ name: 'Board' });
    const page = await store.getState().createDoc({ collection: 'page', title: 'Page' });
    expect(await store.getState().applyRoute({ spaceId, tool: 'board', entityId: board.id })).toBe(true);
    expect(store.getState().activeTool).toBe('board');
    expect(store.getState().activeBoardId).toBe(board.id);
    expect(await store.getState().applyRoute({ spaceId, tool: 'pages', entityId: page.id })).toBe(true);
    expect(store.getState().activeTool).toBe('pages');
    expect(store.getState().activePageId).toBe(page.id);
    expect(await store.getState().applyRoute({ spaceId, tool: 'timer', entityId: null })).toBe(true);
    expect(await store.getState().applyRoute({ spaceId, tool: 'board', entityId: 'missing' })).toBe(false);
    expect(await store.getState().applyRoute({ spaceId: 'missing', tool: 'board', entityId: null })).toBe(false);
    expect(store.getState().activeTool).toBe('timer');
  });
});
