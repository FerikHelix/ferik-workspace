import type { Transaction } from 'dexie';

export interface DbMigration {
  stores: Record<string, string>;
  upgrade?: (tx: Transaction) => Promise<void> | void;
}

/**
 * Versioned Dexie schema registry. Add a new entry (with an `upgrade` step) whenever the
 * stored shape changes; never edit an entry that has shipped.
 */
export const dbMigrations: Record<number, DbMigration> = {
  1: {
    stores: {
      spaces: 'id, createdAt',
      boards: 'id, spaceId, order',
      columns: 'id, boardId, order',
      cards: 'id, boardId, columnId, order',
      docs: 'id, spaceId, collection, parentId, order',
      timerCfg: 'spaceId',
      timerLogs: 'id, spaceId, startedAt',
      timerRun: 'id',
      appMeta: 'key',
    },
  },
};

export const currentDbVersion = Math.max(...Object.keys(dbMigrations).map(Number));
export const domainTables = [
  'spaces',
  'boards',
  'columns',
  'cards',
  'docs',
  'timerCfg',
  'timerLogs',
  'timerRun',
  'appMeta',
] as const;
export const workspaceTables = ['spaces', 'boards', 'columns', 'cards', 'docs', 'timerCfg', 'timerLogs'] as const;
