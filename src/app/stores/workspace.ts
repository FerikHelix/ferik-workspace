import { create } from 'zustand';
import type { Repositories } from '@/app/db/repositories';
import { RepositoryError } from '@/app/db/repositories';
import {
  BACKUP_STATE_KEY,
  LAST_BOARD_KEY,
  LAST_PAGE_KEY,
  LAST_SPACE_KEY,
  LAST_TOOL_KEY,
  ORIENTATION_HINT_DISMISSED_KEY,
  PERSISTENCE_REQUESTED_KEY,
  type Accent,
  type Board,
  type Card,
  type Collection,
  type Column,
  type Doc,
  type Space,
  type SpaceTimerCfg,
  type TimerKind,
  type TimerLog,
  type TimerRun,
  type Tool,
} from '@/app/domain/schemas';
import {
  dismissBackupReminder as dismissBackupState,
  normalizeBackupState,
  recordBackupChange,
  type BackupState,
} from '@/app/domain/backup';
import { requestPersistentStorage } from '@/app/domain/persistence';
import type { SpacePresetId } from '@/app/domain/presets';
import { parseTool, type AppRoute } from '@/app/router';
import {
  createTimerRun,
  pauseTimerRun,
  reconcileTimerRun,
  resumeTimerRun,
  roundForNewRun,
} from '@/app/timer/engine';
import type { TimerCompletionNotice } from '@/app/timer/notify';

export interface WorkspaceStoreOptions {
  onTimerComplete?: (notice: TimerCompletionNotice) => void;
  now?: () => number;
}

export interface StartTimerResult {
  started: boolean;
  needsConfirm: boolean;
}

export interface WorkspaceState {
  hydrated: boolean;
  spaces: Space[];
  activeSpaceId: string | null;
  activeTool: Tool;
  activeBoardId: string | null;
  activePageId: string | null;
  selectedNoteId: string | null;
  focusNoteId: string | null;
  boards: Board[];
  columns: Column[];
  cards: Card[];
  docs: Doc[];
  timerCfg: SpaceTimerCfg | null;
  timerLogs: TimerLog[];
  timerRun: TimerRun | null;
  timerNotice: TimerCompletionNotice | null;
  backupState: BackupState;
  persistenceRequested: boolean;
  orientationHintDismissed: boolean;

  hydrate: () => Promise<void>;
  reloadActiveSpace: () => Promise<void>;
  reloadAll: (preferredSpaceId?: string) => Promise<void>;
  reloadMeta: () => Promise<void>;
  applyRoute: (route: AppRoute) => Promise<boolean>;
  switchSpace: (spaceId: string) => Promise<void>;
  setActiveTool: (tool: Tool) => Promise<void>;
  setActiveBoard: (boardId: string | null) => Promise<void>;
  setActivePage: (pageId: string | null) => Promise<void>;
  setSelectedNote: (noteId: string | null) => void;
  setFocusNote: (noteId: string | null) => void;
  openBoard: (boardId: string) => Promise<void>;
  openPage: (pageId: string) => Promise<void>;

  createSpace: (input: {
    name: string;
    description?: string;
    accent?: Accent;
    preset?: SpacePresetId;
  }) => Promise<Space>;
  updateSpace: (id: string, patch: { name?: string; description?: string; accent?: Accent }) => Promise<void>;
  deleteSpace: (id: string) => Promise<void>;

  createBoard: (input: { name: string; color?: Accent }) => Promise<Board>;
  updateBoard: (id: string, patch: { name?: string; color?: Accent }) => Promise<void>;
  deleteBoard: (id: string) => Promise<void>;
  moveBoard: (id: string, targetIndex: number) => Promise<void>;

  createColumn: (boardId: string, input: { title: string }) => Promise<Column>;
  updateColumn: (id: string, patch: { title: string }) => Promise<void>;
  deleteColumn: (
    id: string,
    options?: { moveToColumnId?: string; deleteCards?: boolean },
  ) => Promise<void>;
  moveColumn: (id: string, targetIndex: number) => Promise<void>;

  createCard: (
    columnId: string,
    input: { title: string; bodyMd?: string; labels?: string[] },
  ) => Promise<Card>;
  updateCard: (id: string, patch: { title?: string; bodyMd?: string; labels?: string[] }) => Promise<void>;
  deleteCard: (id: string) => Promise<void>;
  moveCard: (cardId: string, targetColumnId: string, targetIndex: number) => Promise<void>;

  createDoc: (input: {
    collection: Collection;
    parentId?: string | null;
    title?: string;
    bodyMd?: string;
    tags?: string[];
    pinned?: boolean;
  }) => Promise<Doc>;
  updateDoc: (
    id: string,
    patch: { title?: string; bodyMd?: string; tags?: string[]; pinned?: boolean },
  ) => Promise<Doc | null>;
  deleteDoc: (id: string) => Promise<void>;
  reorderPage: (id: string, targetIndex: number) => Promise<void>;
  moveDocToCollection: (id: string, target: Collection) => Promise<Doc>;
  saveTimerCfg: (cfg: SpaceTimerCfg) => Promise<void>;

  startTimer: (kind: TimerKind, options?: { replace?: boolean }) => Promise<StartTimerResult>;
  pauseTimer: () => Promise<void>;
  resumeTimer: () => Promise<void>;
  stopTimer: () => Promise<void>;
  resetTimer: () => Promise<void>;
  reconcileTimer: (isBoot?: boolean) => Promise<void>;
  dismissTimerNotice: () => void;
  dismissBackupReminder: () => Promise<void>;
  reloadBackupState: () => Promise<void>;
  dismissOrientationHint: () => Promise<void>;
}

async function readMap(repo: Repositories, key: string): Promise<Record<string, string>> {
  const raw = await repo.getMeta<unknown>(key);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return { ...(raw as Record<string, string>) };
}

export function createWorkspaceStore(repo: Repositories, options: WorkspaceStoreOptions = {}) {
  const now = options.now ?? (() => Date.now());

  return create<WorkspaceState>()((set, get) => {
    async function loadSpace(
      spaceId: string,
      prefer: { tool?: Tool; boardId?: string | null; pageId?: string | null } = {},
    ): Promise<void> {
      const [boards, docs, cfg, logs, run, toolMap, boardMap, pageMap] = await Promise.all([
        repo.listBoards(spaceId),
        repo.listDocs(spaceId),
        repo.getTimerCfg(spaceId),
        repo.listTimerLogs(spaceId),
        repo.getTimerRun(),
        readMap(repo, LAST_TOOL_KEY),
        readMap(repo, LAST_BOARD_KEY),
        readMap(repo, LAST_PAGE_KEY),
      ]);
      const [columns, cards] = await Promise.all([
        Promise.all(boards.map((board) => repo.listColumns(board.id))).then((lists) => lists.flat()),
        Promise.all(boards.map((board) => repo.listCards(board.id))).then((lists) => lists.flat()),
      ]);
      const tool = prefer.tool ?? parseTool(toolMap[spaceId]) ?? 'board';
      const desiredBoard = prefer.boardId !== undefined ? prefer.boardId : boardMap[spaceId];
      const activeBoardId = boards.some((board) => board.id === desiredBoard)
        ? desiredBoard!
        : boards[0]?.id ?? null;
      const pages = docs.filter((doc) => doc.collection === 'page');
      const desiredPage = prefer.pageId !== undefined ? prefer.pageId : pageMap[spaceId];
      const activePageId = pages.some((page) => page.id === desiredPage)
        ? desiredPage!
        : pages[0]?.id ?? null;

      toolMap[spaceId] = tool;
      if (activeBoardId) boardMap[spaceId] = activeBoardId;
      else delete boardMap[spaceId];
      if (activePageId) pageMap[spaceId] = activePageId;
      else delete pageMap[spaceId];
      await Promise.all([
        repo.setMeta(LAST_TOOL_KEY, toolMap),
        repo.setMeta(LAST_BOARD_KEY, boardMap),
        repo.setMeta(LAST_PAGE_KEY, pageMap),
      ]);

      const validRun = run && (await repo.getSpace(run.spaceId)) ? run : null;
      if (run && !validRun) await repo.clearTimerRun();

      set({
        activeSpaceId: spaceId,
        activeTool: tool,
        activeBoardId,
        activePageId,
        boards,
        columns,
        cards,
        docs,
        timerCfg: cfg,
        timerLogs: logs,
        timerRun: validRun,
      });
    }

    async function trackChange(): Promise<void> {
      const current = recordBackupChange(get().backupState);
      await repo.setMeta(BACKUP_STATE_KEY, current);
      set({ backupState: current });
      await maybeRequestPersistence();
    }

    async function maybeRequestPersistence(): Promise<void> {
      if (get().persistenceRequested) return;
      await repo.setMeta(PERSISTENCE_REQUESTED_KEY, true);
      set({ persistenceRequested: true });
      await requestPersistentStorage();
    }

    async function reloadCurrent(): Promise<void> {
      const state = get();
      if (!state.activeSpaceId) return;
      await loadSpace(state.activeSpaceId, {
        tool: state.activeTool,
        boardId: state.activeBoardId,
        pageId: state.activePageId,
      });
    }

    return {
      hydrated: false,
      spaces: [],
      activeSpaceId: null,
      activeTool: 'board',
      activeBoardId: null,
      activePageId: null,
      selectedNoteId: null,
      focusNoteId: null,
      boards: [],
      columns: [],
      cards: [],
      docs: [],
      timerCfg: null,
      timerLogs: [],
      timerRun: null,
      timerNotice: null,
      backupState: normalizeBackupState(undefined),
      persistenceRequested: false,
      orientationHintDismissed: false,

      hydrate: async () => {
        let spaces = await repo.listSpaces();
        if (spaces.length === 0) {
          const personal = await repo.createSpace({ name: 'Personal' });
          spaces = [personal];
        }
        set({ spaces });
        const lastSpaceId = await repo.getMeta<string>(LAST_SPACE_KEY);
        const active = spaces.find((space) => space.id === lastSpaceId) ?? spaces[0];
        await loadSpace(active.id);
        await repo.setMeta(LAST_SPACE_KEY, active.id);
        const backupState = normalizeBackupState(await repo.getMeta(BACKUP_STATE_KEY));
        const persistenceRequested = Boolean(await repo.getMeta(PERSISTENCE_REQUESTED_KEY));
        const storedDismissed = Boolean(await repo.getMeta(ORIENTATION_HINT_DISMISSED_KEY));
        const current = get();
        const hasWorkspaceData =
          spaces.length > 1 ||
          current.boards.length > 0 ||
          current.docs.length > 0 ||
          current.timerLogs.length > 0 ||
          current.timerRun !== null;
        let orientationHintDismissed = storedDismissed;
        if (!storedDismissed && hasWorkspaceData) {
          orientationHintDismissed = true;
          await repo.setMeta(ORIENTATION_HINT_DISMISSED_KEY, true);
        }
        set({ backupState, persistenceRequested, orientationHintDismissed });
        // Reconcile a missed deadline before the UI starts ticking, so boot completion is
        // always classified as "while away" rather than racing the live timer watcher.
        await get().reconcileTimer(true);
        set({ hydrated: true });
      },

      reloadActiveSpace: reloadCurrent,

      reloadAll: async (preferredSpaceId?: string) => {
        const spaces = await repo.listSpaces();
        if (spaces.length === 0) {
          await get().hydrate();
          return;
        }
        const currentId = preferredSpaceId ?? get().activeSpaceId;
        const lastSpaceId = await repo.getMeta<string>(LAST_SPACE_KEY);
        const active =
          spaces.find((space) => space.id === currentId) ??
          spaces.find((space) => space.id === lastSpaceId) ??
          spaces[0];
        const backupState = normalizeBackupState(await repo.getMeta(BACKUP_STATE_KEY));
        set({ spaces, backupState, selectedNoteId: null, focusNoteId: null, timerNotice: null });
        await loadSpace(active.id);
        await repo.setMeta(LAST_SPACE_KEY, active.id);
      },

      reloadMeta: async () => {
        const spaces = await repo.listSpaces();
        const backupState = normalizeBackupState(await repo.getMeta(BACKUP_STATE_KEY));
        set({ spaces, backupState });
      },

      applyRoute: async (route) => {
        const state = get();
        const space = state.spaces.find((entry) => entry.id === route.spaceId);
        if (!space) return false;
        if (route.spaceId !== state.activeSpaceId) {
          await loadSpace(route.spaceId, { tool: route.tool });
          await repo.setMeta(LAST_SPACE_KEY, route.spaceId);
        }
        const next = get();
        if (route.tool === 'board') {
          if (route.entityId) {
            if (!next.boards.some((board) => board.id === route.entityId)) {
              return false;
            }
            await get().setActiveBoard(route.entityId);
          }
          await get().setActiveTool('board');
          // Route without an entity id restores the last-opened board.
          if (!route.entityId && next.activeBoardId) {
            await get().setActiveBoard(next.activeBoardId);
          }
          return true;
        }
        if (route.tool === 'pages') {
          if (route.entityId) {
            const doc = next.docs.find(
              (entry) => entry.id === route.entityId && entry.collection === 'page',
            );
            if (!doc) return false;
            await get().setActivePage(route.entityId);
          }
          await get().setActiveTool('pages');
          return true;
        }
        if (route.entityId) return false;
        await get().setActiveTool(route.tool);
        return true;
      },

      switchSpace: async (spaceId) => {
        const state = get();
        if (!state.spaces.some((space) => space.id === spaceId)) {
          throw new RepositoryError('Space not found');
        }
        if (state.activeSpaceId === spaceId) return;
        await loadSpace(spaceId);
        await repo.setMeta(LAST_SPACE_KEY, spaceId);
        set({ selectedNoteId: null, focusNoteId: null });
      },

      setActiveTool: async (tool) => {
        const state = get();
        if (!state.activeSpaceId) return;
        const toolMap = await readMap(repo, LAST_TOOL_KEY);
        toolMap[state.activeSpaceId] = tool;
        await repo.setMeta(LAST_TOOL_KEY, toolMap);
        set({ activeTool: tool });
      },

      setActiveBoard: async (boardId) => {
        const state = get();
        if (!state.activeSpaceId) return;
        if (boardId && !state.boards.some((board) => board.id === boardId)) return;
        const boardMap = await readMap(repo, LAST_BOARD_KEY);
        if (boardId) boardMap[state.activeSpaceId] = boardId;
        else delete boardMap[state.activeSpaceId];
        await repo.setMeta(LAST_BOARD_KEY, boardMap);
        set({ activeBoardId: boardId });
      },

      setActivePage: async (pageId) => {
        const state = get();
        if (!state.activeSpaceId) return;
        if (pageId) {
          const doc = state.docs.find(
            (entry) => entry.id === pageId && entry.collection === 'page',
          );
          if (!doc) return;
        }
        const pageMap = await readMap(repo, LAST_PAGE_KEY);
        if (pageId) pageMap[state.activeSpaceId] = pageId;
        else delete pageMap[state.activeSpaceId];
        await repo.setMeta(LAST_PAGE_KEY, pageMap);
        set({ activePageId: pageId });
      },

      setSelectedNote: (noteId) => set({ selectedNoteId: noteId }),

      setFocusNote: (noteId) => set({ focusNoteId: noteId }),

      openBoard: async (boardId) => {
        await get().setActiveBoard(boardId);
        await get().setActiveTool('board');
      },

      openPage: async (pageId) => {
        await get().setActivePage(pageId);
        await get().setActiveTool('pages');
      },

      // ---- Spaces ---------------------------------------------------------

      createSpace: async (input) => {
        const space = await repo.createSpace(input);
        const spaces = await repo.listSpaces();
        set({ spaces });
        await loadSpace(space.id, { tool: 'board', boardId: null, pageId: null });
        await repo.setMeta(LAST_SPACE_KEY, space.id);
        await trackChange();
        return space;
      },

      updateSpace: async (id, patch) => {
        await repo.updateSpace(id, patch);
        set({ spaces: await repo.listSpaces() });
        await trackChange();
      },

      deleteSpace: async (id) => {
        await repo.deleteSpace(id);
        const spaces = await repo.listSpaces();
        set({ spaces });
        for (const key of [LAST_TOOL_KEY, LAST_BOARD_KEY, LAST_PAGE_KEY]) {
          const map = await readMap(repo, key);
          delete map[id];
          await repo.setMeta(key, map);
        }
        const active = get().activeSpaceId;
        if (active === id) {
          const next = spaces[0];
          await loadSpace(next.id);
          await repo.setMeta(LAST_SPACE_KEY, next.id);
          set({ selectedNoteId: null });
        }
        await trackChange();
      },

      // ---- Boards ---------------------------------------------------------

      createBoard: async (input) => {
        const state = get();
        if (!state.activeSpaceId) throw new RepositoryError('No active space');
        const board = await repo.createBoard(state.activeSpaceId, input);
        await loadSpace(state.activeSpaceId, {
          tool: 'board',
          boardId: board.id,
          pageId: state.activePageId,
        });
        await trackChange();
        return board;
      },

      updateBoard: async (id, patch) => {
        await repo.updateBoard(id, patch);
        await reloadCurrent();
        await trackChange();
      },

      deleteBoard: async (id) => {
        await repo.deleteBoard(id);
        await reloadCurrent();
        await trackChange();
      },

      moveBoard: async (id, targetIndex) => {
        await repo.moveBoard(id, targetIndex);
        await reloadCurrent();
        await trackChange();
      },

      // ---- Columns --------------------------------------------------------

      createColumn: async (boardId, input) => {
        const column = await repo.createColumn(boardId, input);
        await reloadCurrent();
        await trackChange();
        return column;
      },

      updateColumn: async (id, patch) => {
        await repo.updateColumn(id, patch);
        await reloadCurrent();
        await trackChange();
      },

      deleteColumn: async (id, deleteOptions) => {
        await repo.deleteColumn(id, deleteOptions);
        await reloadCurrent();
        await trackChange();
      },

      moveColumn: async (id, targetIndex) => {
        await repo.moveColumn(id, targetIndex);
        await reloadCurrent();
        await trackChange();
      },

      // ---- Cards ----------------------------------------------------------

      createCard: async (columnId, input) => {
        const card = await repo.createCard(columnId, input);
        await reloadCurrent();
        await trackChange();
        return card;
      },

      updateCard: async (id, patch) => {
        await repo.updateCard(id, patch);
        await reloadCurrent();
        await trackChange();
      },

      deleteCard: async (id) => {
        await repo.deleteCard(id);
        await reloadCurrent();
        await trackChange();
      },

      moveCard: async (cardId, targetColumnId, targetIndex) => {
        await repo.moveCard(cardId, targetColumnId, targetIndex);
        await reloadCurrent();
        await trackChange();
      },

      // ---- Docs -----------------------------------------------------------

      createDoc: async (input) => {
        const state = get();
        if (!state.activeSpaceId) throw new RepositoryError('No active space');
        const doc = await repo.createDoc({ ...input, spaceId: state.activeSpaceId });
        await reloadCurrent();
        await trackChange();
        return doc;
      },

      updateDoc: async (id, patch) => {
        const state = get();
        const existing = state.docs.find((doc) => doc.id === id);
        if (!existing) return null;
        const nextTitle = patch.title ?? existing.title;
        const nextBody = patch.bodyMd ?? existing.bodyMd;
        const nextTags = patch.tags ?? existing.tags;
        const nextPinned = patch.pinned ?? existing.pinned;
        const unchanged =
          nextTitle === existing.title &&
          nextBody === existing.bodyMd &&
          nextPinned === existing.pinned &&
          nextTags.length === existing.tags.length &&
          nextTags.every((tag, index) => tag === existing.tags[index]);
        if (unchanged) return existing;
        const updated = await repo.updateDoc(id, patch);
        await reloadCurrent();
        await trackChange();
        return updated;
      },

      deleteDoc: async (id) => {
        await repo.deleteDoc(id);
        await reloadCurrent();
        const selected = get().selectedNoteId;
        if (selected === id || (selected && !get().docs.some((doc) => doc.id === selected))) {
          set({ selectedNoteId: null });
        }
        await trackChange();
      },

      reorderPage: async (id, targetIndex) => {
        await repo.reorderPage(id, targetIndex);
        await reloadCurrent();
        await trackChange();
      },

      moveDocToCollection: async (id, target) => {
        const doc = await repo.moveDocToCollection(id, target);
        await reloadCurrent();
        if (target === 'page') {
          await get().setActivePage(doc.id);
        } else {
          set({ selectedNoteId: doc.id });
        }
        await trackChange();
        return doc;
      },

      // ---- Timer ----------------------------------------------------------

      saveTimerCfg: async (cfg) => {
        const saved = await repo.saveTimerCfg(cfg);
        set({ timerCfg: saved });
        await trackChange();
      },

      startTimer: async (kind, startOptions = {}) => {
        const state = get();
        if (!state.activeSpaceId || !state.timerCfg) {
          return { started: false, needsConfirm: false };
        }
        const existingRun = await repo.getTimerRun();
        if (existingRun && !startOptions.replace) {
          set({ timerRun: existingRun });
          return { started: false, needsConfirm: true };
        }
        if (existingRun) {
          // Discarded without logging: stopping a run is not a completed session.
          await repo.clearTimerRun();
        }
        const run = createTimerRun({
          spaceId: state.activeSpaceId,
          kind,
          cfg: state.timerCfg,
          now: now(),
          round: roundForNewRun(kind, state.timerLogs),
        });
        await repo.setTimerRun(run);
        set({ timerRun: run });
        return { started: true, needsConfirm: false };
      },

      pauseTimer: async () => {
        const run = get().timerRun ?? (await repo.getTimerRun());
        if (!run || run.endsAt === null) return;
        const paused = pauseTimerRun(run, now());
        await repo.setTimerRun(paused);
        set({ timerRun: paused });
      },

      resumeTimer: async () => {
        const run = get().timerRun ?? (await repo.getTimerRun());
        if (!run || run.endsAt !== null) return;
        const resumed = resumeTimerRun(run, now());
        await repo.setTimerRun(resumed);
        set({ timerRun: resumed });
      },

      stopTimer: async () => {
        await repo.clearTimerRun();
        set({ timerRun: null });
      },

      resetTimer: async () => {
        await repo.clearTimerRun();
        set({ timerRun: null });
      },

      reconcileTimer: async (isBoot = false) => {
        const run = await repo.getTimerRun();
        const state = get();
        if (!run) {
          if (state.timerRun) set({ timerRun: null });
          return;
        }
        if (!state.spaces.some((space) => space.id === run.spaceId)) {
          await repo.clearTimerRun();
          set({ timerRun: null });
          return;
        }
        const result = reconcileTimerRun(run, now());
        if (!result.completed || !result.log) {
          set({ timerRun: result.run });
          return;
        }
        await repo.addTimerLog(result.log);
        await repo.clearTimerRun();
        const spaceName = state.spaces.find((space) => space.id === result.log!.spaceId)?.name ?? 'Space';
        const notice: TimerCompletionNotice = {
          kind: result.log.kind,
          spaceName,
          completedWhileAway: isBoot,
          completedAt: result.log.endedAt,
        };
        const logs = result.log.spaceId === state.activeSpaceId
          ? await repo.listTimerLogs(state.activeSpaceId)
          : state.timerLogs;
        set({ timerRun: null, timerLogs: logs, timerNotice: notice });
        await trackChange();
        options.onTimerComplete?.(notice);
      },

      dismissTimerNotice: () => set({ timerNotice: null }),

      dismissBackupReminder: async () => {
        const state = dismissBackupState(get().backupState);
        await repo.setMeta(BACKUP_STATE_KEY, state);
        set({ backupState: state });
      },

      reloadBackupState: async () => {
        const backupState = normalizeBackupState(await repo.getMeta(BACKUP_STATE_KEY));
        set({ backupState });
      },

      dismissOrientationHint: async () => {
        await repo.setMeta(ORIENTATION_HINT_DISMISSED_KEY, true);
        set({ orientationHintDismissed: true });
      },
    };
  });
}

export type WorkspaceStore = ReturnType<typeof createWorkspaceStore>;
