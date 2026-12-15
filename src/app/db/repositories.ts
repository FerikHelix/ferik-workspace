import { db as defaultDb, type WorkspaceDB } from './db';
import {
  DEFAULT_TIMER_CFG,
  spaceTimerCfgSchema,
  type Accent,
  type Board,
  type Card,
  type Collection,
  type Column,
  type Doc,
  type Space,
  type SpaceTimerCfg,
  type TimerLog,
  type TimerRun,
} from '@/app/domain/schemas';
import { getSpacePreset, isSpacePresetId, type SpacePresetId } from '@/app/domain/presets';
import { deriveTitle } from '@/app/domain/text';
import {
  lastKey,
  orderForMove,
  orderForPosition,
  rebalanceKeys,
  tryOrderForPosition,
} from '@/app/domain/ordering';

function compareOrder(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export class RepositoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RepositoryError';
  }
}

export interface SpaceCounts {
  boards: number;
  columns: number;
  cards: number;
  pages: number;
  notes: number;
  logs: number;
}

function requireName(name: string, label = 'Name'): string {
  const trimmed = name.trim();
  if (!trimmed) throw new RepositoryError(`${label} is required`);
  return trimmed;
}

export class Repositories {
  constructor(private readonly database: WorkspaceDB) {}

  get db(): WorkspaceDB {
    return this.database;
  }

  // ---- Spaces -------------------------------------------------------------

  async listSpaces(): Promise<Space[]> {
    const spaces = await this.database.spaces.toArray();
    return spaces.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  }

  async getSpace(id: string): Promise<Space | undefined> {
    return this.database.spaces.get(id);
  }

  async createSpace(input: {
    id?: string;
    name: string;
    description?: string;
    accent?: Accent;
    preset?: SpacePresetId;
  }): Promise<Space> {
    const name = requireName(input.name);
    const presetId = input.preset ?? 'blank';
    if (!isSpacePresetId(presetId)) throw new RepositoryError('Unknown space preset');
    const preset = getSpacePreset(presetId);
    const now = Date.now();
    const space: Space = {
      id: input.id ?? crypto.randomUUID(),
      name,
      description: input.description?.trim() ?? '',
      accent: input.accent ?? 'clay',
      createdAt: now,
      updatedAt: now,
    };
    const cfg: SpaceTimerCfg = spaceTimerCfgSchema.parse({
      spaceId: space.id,
      ...DEFAULT_TIMER_CFG,
      ...preset.timer,
    });

    const boards: Board[] = [];
    const columns: Column[] = [];
    const boardKeys = rebalanceKeys(preset.boards.length);
    for (let boardIndex = 0; boardIndex < preset.boards.length; boardIndex++) {
      const boardDef = preset.boards[boardIndex];
      const board: Board = {
        id: crypto.randomUUID(),
        spaceId: space.id,
        name: boardDef.name,
        color: boardDef.color,
        order: boardKeys[boardIndex],
        createdAt: now,
        updatedAt: now,
      };
      boards.push(board);
      const columnKeys = rebalanceKeys(boardDef.columns.length);
      for (let columnIndex = 0; columnIndex < boardDef.columns.length; columnIndex++) {
        columns.push({
          id: crypto.randomUUID(),
          boardId: board.id,
          title: boardDef.columns[columnIndex],
          order: columnKeys[columnIndex],
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    const docs: Doc[] = [];
    for (const docDef of preset.docs) {
      const order = lastKey(docs.at(-1)?.order);
      docs.push({
        id: crypto.randomUUID(),
        spaceId: space.id,
        collection: docDef.collection,
        parentId: null,
        title: docDef.title,
        bodyMd: docDef.bodyMd,
        tags: [...docDef.tags],
        pinned: docDef.pinned,
        order,
        createdAt: now,
        updatedAt: now,
      });
    }

    const db = this.database;
    await db.transaction('rw', [db.spaces, db.timerCfg, db.boards, db.columns, db.docs], async () => {
      await db.spaces.add(space);
      await db.timerCfg.put(cfg);
      if (boards.length > 0) await db.boards.bulkAdd(boards);
      if (columns.length > 0) await db.columns.bulkAdd(columns);
      if (docs.length > 0) await db.docs.bulkAdd(docs);
    });
    return space;
  }

  async updateSpace(
    id: string,
    patch: { name?: string; description?: string; accent?: Accent },
  ): Promise<Space> {
    return this.database.transaction('rw', this.database.spaces, async () => {
      const existing = await this.database.spaces.get(id);
      if (!existing) throw new RepositoryError('Space not found');
      const next: Space = {
        ...existing,
        name: patch.name !== undefined ? requireName(patch.name) : existing.name,
        description:
          patch.description !== undefined ? patch.description.trim() : existing.description,
        accent: patch.accent ?? existing.accent,
        updatedAt: Date.now(),
      };
      await this.database.spaces.put(next);
      return next;
    });
  }

  async spaceCounts(id: string): Promise<SpaceCounts> {
    const db = this.database;
    const boards = await db.boards.where('spaceId').equals(id).toArray();
    const boardIds = new Set(boards.map((board) => board.id));
    const columns = (await db.columns.toArray()).filter((column) => boardIds.has(column.boardId));
    const cards = (await db.cards.toArray()).filter((card) => boardIds.has(card.boardId));
    const docs = await db.docs.where('spaceId').equals(id).toArray();
    const logs = await db.timerLogs.where('spaceId').equals(id).count();
    return {
      boards: boards.length,
      columns: columns.length,
      cards: cards.length,
      pages: docs.filter((doc) => doc.collection === 'page').length,
      notes: docs.filter((doc) => doc.collection === 'note').length,
      logs,
    };
  }

  async deleteSpace(id: string): Promise<void> {
    const db = this.database;
    await db.transaction(
      'rw',
      [
        db.spaces,
        db.boards,
        db.columns,
        db.cards,
        db.docs,
        db.timerCfg,
        db.timerLogs,
        db.timerRun,
        db.appMeta,
      ],
      async () => {
        const spaceCount = await db.spaces.count();
        if (spaceCount <= 1) throw new RepositoryError('At least one space must exist');
        const space = await db.spaces.get(id);
        if (!space) throw new RepositoryError('Space not found');
        const boards = await db.boards.where('spaceId').equals(id).toArray();
        const boardIds = boards.map((board) => board.id);
        const columns = (await db.columns.toArray()).filter((column) =>
          boardIds.includes(column.boardId),
        );
        await db.cards.filter((card) => boardIds.includes(card.boardId)).delete();
        if (columns.length) await db.columns.bulkDelete(columns.map((column) => column.id));
        if (boardIds.length) await db.boards.bulkDelete(boardIds);
        await db.docs.where('spaceId').equals(id).delete();
        await db.timerCfg.delete(id);
        await db.timerLogs.where('spaceId').equals(id).delete();
        const active = await db.timerRun.get('active');
        if (active?.spaceId === id) await db.timerRun.delete('active');
        await db.spaces.delete(id);
        const metaKeys = await db.appMeta.toArray();
        for (const meta of metaKeys) {
          if (
            (meta.key === 'lastSpaceId' && meta.value === id) ||
            meta.key.endsWith(`:${id}`)
          ) {
            await db.appMeta.delete(meta.key);
          }
        }
      },
    );
  }

  // ---- Boards -------------------------------------------------------------

  async listBoards(spaceId: string): Promise<Board[]> {
    const boards = await this.database.boards.where('spaceId').equals(spaceId).toArray();
    return boards.sort((a, b) => compareOrder(a.order, b.order));
  }

  async createBoard(spaceId: string, input: { name: string; color?: Accent }): Promise<Board> {
    const name = requireName(input.name, 'Board name');
    const existing = await this.listBoards(spaceId);
    const now = Date.now();
    const board: Board = {
      id: crypto.randomUUID(),
      spaceId,
      name,
      color: input.color ?? 'slate',
      order: lastKey(existing.at(-1)?.order),
      createdAt: now,
      updatedAt: now,
    };
    await this.database.boards.add(board);
    return board;
  }

  async updateBoard(
    id: string,
    patch: { name?: string; color?: Accent },
  ): Promise<Board> {
    return this.database.transaction('rw', this.database.boards, async () => {
      const existing = await this.database.boards.get(id);
      if (!existing) throw new RepositoryError('Board not found');
      const next: Board = {
        ...existing,
        name: patch.name !== undefined ? requireName(patch.name, 'Board name') : existing.name,
        color: patch.color ?? existing.color,
        updatedAt: Date.now(),
      };
      await this.database.boards.put(next);
      return next;
    });
  }

  async deleteBoard(id: string): Promise<void> {
    const db = this.database;
    await db.transaction('rw', [db.boards, db.columns, db.cards], async () => {
      const board = await db.boards.get(id);
      if (!board) throw new RepositoryError('Board not found');
      await db.cards.where('boardId').equals(id).delete();
      await db.columns.where('boardId').equals(id).delete();
      await db.boards.delete(id);
    });
  }

  async moveBoard(id: string, targetIndex: number): Promise<void> {
    const db = this.database;
    await db.transaction('rw', db.boards, async () => {
      const board = await db.boards.get(id);
      if (!board) throw new RepositoryError('Board not found');
      const siblings = await this.listBoards(board.spaceId);
      const fromIndex = siblings.findIndex((entry) => entry.id === id);
      const result = orderForMove(
        siblings.map((entry) => entry.order),
        fromIndex,
        Math.max(0, Math.min(targetIndex, siblings.length - 1)),
      );
      if (result.key) {
        await db.boards.update(id, { order: result.key, updatedAt: Date.now() });
      } else {
        const reordered = [...siblings];
        const [moved] = reordered.splice(fromIndex, 1);
        reordered.splice(Math.max(0, Math.min(targetIndex, reordered.length)), 0, moved);
        const keys = rebalanceKeys(reordered.length);
        const now = Date.now();
        for (let i = 0; i < reordered.length; i++) {
          const entry = reordered[i];
          await db.boards.update(entry.id, {
            order: keys[i],
            updatedAt: entry.id === id ? now : entry.updatedAt,
          });
        }
      }
    });
  }

  // ---- Columns ------------------------------------------------------------

  async listColumns(boardId: string): Promise<Column[]> {
    const columns = await this.database.columns.where('boardId').equals(boardId).toArray();
    return columns.sort((a, b) => compareOrder(a.order, b.order));
  }

  async createColumn(boardId: string, input: { title: string }): Promise<Column> {
    const title = requireName(input.title, 'Column title');
    const existing = await this.listColumns(boardId);
    const now = Date.now();
    const column = {
      id: crypto.randomUUID(),
      boardId,
      title,
      order: lastKey(existing.at(-1)?.order),
      createdAt: now,
      updatedAt: now,
    };
    await this.database.columns.add(column);
    return column;
  }

  async updateColumn(id: string, patch: { title: string }): Promise<Column> {
    return this.database.transaction('rw', this.database.columns, async () => {
      const existing = await this.database.columns.get(id);
      if (!existing) throw new RepositoryError('Column not found');
      const next = {
        ...existing,
        title: requireName(patch.title, 'Column title'),
        updatedAt: Date.now(),
      };
      await this.database.columns.put(next);
      return next;
    });
  }

  async deleteColumn(
    id: string,
    options: { moveToColumnId?: string; deleteCards?: boolean } = {},
  ): Promise<void> {
    const db = this.database;
    await db.transaction('rw', [db.columns, db.cards], async () => {
      const column = await db.columns.get(id);
      if (!column) throw new RepositoryError('Column not found');
      const cards = (await db.cards.where('columnId').equals(id).toArray()).sort((a, b) => compareOrder(a.order, b.order));
      if (cards.length > 0) {
        if (options.moveToColumnId) {
          const destination = await db.columns.get(options.moveToColumnId);
          if (!destination || destination.boardId !== column.boardId) {
            throw new RepositoryError('Destination column not found');
          }
          const destCards = (await db.cards.where('columnId').equals(destination.id).toArray()).sort((a, b) => compareOrder(a.order, b.order));
          let keys = destCards.map((card) => card.order);
          const now = Date.now();
          for (const card of cards) {
            const key = orderForPosition(keys, keys.length);
            keys = [...keys, key];
            await db.cards.update(card.id, {
              columnId: destination.id,
              order: key,
              updatedAt: now,
            });
          }
        } else if (options.deleteCards) {
          await db.cards.bulkDelete(cards.map((card) => card.id));
        } else {
          throw new RepositoryError(
            'This column contains cards. Move them to another column or confirm deletion.',
          );
        }
      }
      await db.columns.delete(id);
    });
  }

  async moveColumn(id: string, targetIndex: number): Promise<void> {
    const db = this.database;
    await db.transaction('rw', db.columns, async () => {
      const column = await db.columns.get(id);
      if (!column) throw new RepositoryError('Column not found');
      const siblings = await this.listColumns(column.boardId);
      const fromIndex = siblings.findIndex((entry) => entry.id === id);
      const clamped = Math.max(0, Math.min(targetIndex, siblings.length - 1));
      const result = orderForMove(
        siblings.map((entry) => entry.order),
        fromIndex,
        clamped,
      );
      if (result.key) {
        await db.columns.update(id, { order: result.key, updatedAt: Date.now() });
      } else {
        const reordered = [...siblings];
        const [moved] = reordered.splice(fromIndex, 1);
        reordered.splice(clamped, 0, moved);
        const keys = rebalanceKeys(reordered.length);
        const now = Date.now();
        for (let i = 0; i < reordered.length; i++) {
          const entry = reordered[i];
          await db.columns.update(entry.id, {
            order: keys[i],
            updatedAt: entry.id === id ? now : entry.updatedAt,
          });
        }
      }
    });
  }

  // ---- Cards --------------------------------------------------------------

  async listCards(boardId: string): Promise<Card[]> {
    const cards = await this.database.cards.where('boardId').equals(boardId).toArray();
    return cards.sort((a, b) => compareOrder(a.order, b.order));
  }

  async listCardsByColumn(columnId: string): Promise<Card[]> {
    const cards = await this.database.cards.where('columnId').equals(columnId).toArray();
    return cards.sort((a, b) => compareOrder(a.order, b.order));
  }

  async createCard(
    columnId: string,
    input: { title: string; bodyMd?: string; labels?: string[] },
  ): Promise<Card> {
    const title = requireName(input.title, 'Card title');
    const db = this.database;
    return db.transaction('rw', [db.columns, db.cards], async () => {
      const column = await db.columns.get(columnId);
      if (!column) throw new RepositoryError('Column not found');
      const existing = await this.listCardsByColumn(columnId);
      const now = Date.now();
      const card: Card = {
        id: crypto.randomUUID(),
        boardId: column.boardId,
        columnId,
        title,
        bodyMd: input.bodyMd ?? '',
        labels: (input.labels ?? []).map((label) => label.trim()).filter(Boolean),
        order: lastKey(existing.at(-1)?.order),
        createdAt: now,
        updatedAt: now,
      };
      await db.cards.add(card);
      return card;
    });
  }

  async updateCard(
    id: string,
    patch: { title?: string; bodyMd?: string; labels?: string[] },
  ): Promise<Card> {
    return this.database.transaction('rw', this.database.cards, async () => {
      const existing = await this.database.cards.get(id);
      if (!existing) throw new RepositoryError('Card not found');
      const next: Card = {
        ...existing,
        title: patch.title !== undefined ? requireName(patch.title, 'Card title') : existing.title,
        bodyMd: patch.bodyMd ?? existing.bodyMd,
        labels:
          patch.labels !== undefined
            ? patch.labels.map((label) => label.trim()).filter(Boolean)
            : existing.labels,
        updatedAt: Date.now(),
      };
      await this.database.cards.put(next);
      return next;
    });
  }

  async deleteCard(id: string): Promise<void> {
    await this.database.cards.delete(id);
  }

  /**
   * Move a card to `targetColumnId` at final index `targetIndex` in one transaction.
   */
  async moveCard(cardId: string, targetColumnId: string, targetIndex: number): Promise<void> {
    const db = this.database;
    await db.transaction('rw', [db.cards, db.columns], async () => {
      const card = await db.cards.get(cardId);
      if (!card) throw new RepositoryError('Card not found');
      const now = Date.now();
      if (card.columnId === targetColumnId) {
        const siblings = await this.listCardsByColumn(targetColumnId);
        const fromIndex = siblings.findIndex((entry) => entry.id === cardId);
        const clamped = Math.max(0, Math.min(targetIndex, siblings.length - 1));
        if (fromIndex === clamped) return;
        const result = orderForMove(
          siblings.map((entry) => entry.order),
          fromIndex,
          clamped,
        );
        if (result.key) {
          await db.cards.update(cardId, { order: result.key, updatedAt: now });
        } else {
          const reordered = [...siblings];
          const [moved] = reordered.splice(fromIndex, 1);
          reordered.splice(clamped, 0, moved);
          const keys = rebalanceKeys(reordered.length);
          for (let i = 0; i < reordered.length; i++) {
            await db.cards.update(reordered[i].id, {
              order: keys[i],
              updatedAt: reordered[i].id === cardId ? now : reordered[i].updatedAt,
            });
          }
        }
        return;
      }
      const targetColumn = await db.columns.get(targetColumnId);
      if (!targetColumn) throw new RepositoryError('Destination column not found');
      const destination = await this.listCardsByColumn(targetColumnId);
      const destKeys = destination.map((entry) => entry.order);
      const clamped = Math.max(0, Math.min(targetIndex, destination.length));
      const key = tryOrderForPosition(destKeys, clamped);
      if (key) {
        await db.cards.update(cardId, {
          columnId: targetColumnId,
          order: key,
          updatedAt: now,
        });
      } else {
        const all = [...destKeys];
        all.splice(clamped, 0, '');
        const freshKeys = rebalanceKeys(all.length);
        let ki = 0;
        for (let i = 0; i < all.length; i++) {
          if (i === clamped) {
            await db.cards.update(cardId, {
              columnId: targetColumnId,
              order: freshKeys[i],
              updatedAt: now,
            });
          } else {
            const entry = destination[ki++];
            await db.cards.update(entry.id, { order: freshKeys[i] });
          }
        }
      }
    });
  }

  // ---- Docs (pages & notes) ----------------------------------------------

  async listDocs(spaceId: string): Promise<Doc[]> {
    const docs = await this.database.docs.where('spaceId').equals(spaceId).toArray();
    return docs.sort((a, b) => compareOrder(a.order, b.order));
  }

  async getDoc(id: string): Promise<Doc | undefined> {
    return this.database.docs.get(id);
  }

  async createDoc(input: {
    id?: string;
    spaceId: string;
    collection: Collection;
    parentId?: string | null;
    title?: string;
    bodyMd?: string;
    tags?: string[];
    pinned?: boolean;
  }): Promise<Doc> {
    const db = this.database;
    return db.transaction('rw', db.docs, async () => {
      const parentId = input.collection === 'page' ? (input.parentId ?? null) : null;
      if (parentId) {
        const parent = await db.docs.get(parentId);
        if (!parent || parent.spaceId !== input.spaceId || parent.collection !== 'page') {
          throw new RepositoryError('Parent page not found');
        }
      }
      const all = await this.listDocs(input.spaceId);
      const siblings = all.filter(
        (doc) =>
          doc.collection === input.collection &&
          (input.collection === 'note' || doc.parentId === parentId),
      );
      const now = Date.now();
      const doc: Doc = {
        id: input.id ?? crypto.randomUUID(),
        spaceId: input.spaceId,
        collection: input.collection,
        parentId,
        title: input.title ?? '',
        bodyMd: input.bodyMd ?? '',
        tags: (input.tags ?? []).map((tag) => tag.trim()).filter(Boolean),
        pinned: input.pinned ?? false,
        order: lastKey(siblings.at(-1)?.order),
        createdAt: now,
        updatedAt: now,
      };
      await db.docs.add(doc);
      return doc;
    });
  }

  async updateDoc(
    id: string,
    patch: { title?: string; bodyMd?: string; tags?: string[]; pinned?: boolean },
  ): Promise<Doc> {
    return this.database.transaction('rw', this.database.docs, async () => {
      const existing = await this.database.docs.get(id);
      if (!existing) throw new RepositoryError('Document not found');
      const next: Doc = {
        ...existing,
        title: patch.title ?? existing.title,
        bodyMd: patch.bodyMd ?? existing.bodyMd,
        tags:
          patch.tags !== undefined
            ? patch.tags.map((tag) => tag.trim()).filter(Boolean)
            : existing.tags,
        pinned: patch.pinned ?? existing.pinned,
        updatedAt: Date.now(),
      };
      await this.database.docs.put(next);
      return next;
    });
  }

  async deleteDoc(id: string): Promise<void> {
    const db = this.database;
    await db.transaction('rw', db.docs, async () => {
      const doc = await db.docs.get(id);
      if (!doc) return;
      if (doc.collection === 'note') {
        await db.docs.delete(id);
        return;
      }
      const all = await db.docs.where('spaceId').equals(doc.spaceId).toArray();
      const toDelete = new Set<string>([id]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const candidate of all) {
          if (
            candidate.collection === 'page' &&
            candidate.parentId &&
            toDelete.has(candidate.parentId) &&
            !toDelete.has(candidate.id)
          ) {
            toDelete.add(candidate.id);
            changed = true;
          }
        }
      }
      await db.docs.bulkDelete([...toDelete]);
    });
  }

  async reorderPage(id: string, targetIndex: number): Promise<void> {
    const db = this.database;
    await db.transaction('rw', db.docs, async () => {
      const doc = await db.docs.get(id);
      if (!doc || doc.collection !== 'page') throw new RepositoryError('Page not found');
      const all = await this.listDocs(doc.spaceId);
      const siblings = all.filter(
        (entry) => entry.collection === 'page' && entry.parentId === doc.parentId,
      );
      const fromIndex = siblings.findIndex((entry) => entry.id === id);
      if (fromIndex < 0) return;
      const clamped = Math.max(0, Math.min(targetIndex, siblings.length - 1));
      if (clamped === fromIndex) return;
      const result = orderForMove(
        siblings.map((entry) => entry.order),
        fromIndex,
        clamped,
      );
      if (result.key) {
        await db.docs.update(id, { order: result.key, updatedAt: Date.now() });
      } else {
        const reordered = [...siblings];
        const [moved] = reordered.splice(fromIndex, 1);
        reordered.splice(clamped, 0, moved);
        const keys = rebalanceKeys(reordered.length);
        for (let i = 0; i < reordered.length; i++) {
          await db.docs.update(reordered[i].id, { order: keys[i] });
        }
      }
    });
  }

  /**
   * Move a document between Pages and Notes.
   * - note -> page: title derived from note title/first line, appended to top-level pages.
   * - page -> note: child pages are promoted into the page's previous sibling position.
   */
  async moveDocToCollection(id: string, target: Collection): Promise<Doc> {
    const db = this.database;
    return db.transaction('rw', db.docs, async () => {
      const doc = await db.docs.get(id);
      if (!doc) throw new RepositoryError('Document not found');
      if (doc.collection === target) return doc;
      const all = await this.listDocs(doc.spaceId);
      const now = Date.now();
      if (target === 'page') {
        const pages = all.filter((entry) => entry.collection === 'page' && entry.parentId === null);
        const next: Doc = {
          ...doc,
          collection: 'page',
          parentId: null,
          title: doc.title.trim() || deriveTitle(doc.bodyMd, 'Untitled'),
          order: lastKey(pages.at(-1)?.order),
          updatedAt: now,
        };
        await db.docs.put(next);
        return next;
      }
      // page -> note: promote children to the page's parent at the page's position.
      const siblings = all.filter(
        (entry) => entry.collection === 'page' && entry.parentId === doc.parentId && entry.id !== id,
      );
      const children = all.filter(
        (entry) => entry.collection === 'page' && entry.parentId === id,
      );
      const originalIndex = all
        .filter((entry) => entry.collection === 'page' && entry.parentId === doc.parentId)
        .findIndex((entry) => entry.id === id);
      const insertion = Math.max(0, originalIndex);
      const newSiblingOrder = [...siblings];
      newSiblingOrder.splice(insertion, 0, ...children);
      const keys = rebalanceKeys(newSiblingOrder.length);
      for (let i = 0; i < newSiblingOrder.length; i++) {
        const entry = newSiblingOrder[i];
        const isChild = entry.parentId === id;
        await db.docs.put({
          ...entry,
          parentId: doc.parentId,
          order: keys[i],
          updatedAt: isChild ? now : entry.updatedAt,
        });
      }
      const notes = all.filter((entry) => entry.collection === 'note');
      const next: Doc = {
        ...doc,
        collection: 'note',
        parentId: null,
        title: doc.title.trim() || deriveTitle(doc.bodyMd, 'Untitled'),
        order: lastKey(notes.at(-1)?.order),
        updatedAt: now,
      };
      await db.docs.put(next);
      return next;
    });
  }

  // ---- Timer --------------------------------------------------------------

  defaultTimerCfg(spaceId: string): SpaceTimerCfg {
    return { spaceId, ...DEFAULT_TIMER_CFG };
  }

  async getTimerCfg(spaceId: string): Promise<SpaceTimerCfg> {
    const existing = await this.database.timerCfg.get(spaceId);
    return existing ?? this.defaultTimerCfg(spaceId);
  }

  async saveTimerCfg(cfg: SpaceTimerCfg): Promise<SpaceTimerCfg> {
    const parsed = spaceTimerCfgSchema.parse(cfg);
    await this.database.timerCfg.put(parsed);
    return parsed;
  }

  async listTimerLogs(spaceId: string): Promise<TimerLog[]> {
    const logs = await this.database.timerLogs.where('spaceId').equals(spaceId).toArray();
    return logs.sort((a, b) => b.startedAt - a.startedAt);
  }

  async addTimerLog(log: TimerLog): Promise<void> {
    await this.database.timerLogs.put(log);
  }

  async getTimerRun(): Promise<TimerRun | undefined> {
    return this.database.timerRun.get('active');
  }

  async setTimerRun(run: TimerRun): Promise<void> {
    await this.database.timerRun.put(run);
  }

  async clearTimerRun(): Promise<void> {
    await this.database.timerRun.delete('active');
  }

  // ---- App meta -----------------------------------------------------------

  async getMeta<T = unknown>(key: string): Promise<T | undefined> {
    const row = await this.database.appMeta.get(key);
    return row?.value as T | undefined;
  }

  async setMeta(key: string, value: unknown): Promise<void> {
    await this.database.appMeta.put({ key, value });
  }

  async deleteMeta(key: string): Promise<void> {
    await this.database.appMeta.delete(key);
  }
}

export function createRepositories(database: WorkspaceDB = defaultDb): Repositories {
  return new Repositories(database);
}

export const repo = createRepositories();
