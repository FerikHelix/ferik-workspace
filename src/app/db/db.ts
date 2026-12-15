import Dexie, { type Table } from 'dexie';
import type {
  AppMeta,
  Board,
  Card,
  Column,
  Doc,
  Space,
  SpaceTimerCfg,
  TimerLog,
  TimerRun,
} from '@/app/domain/schemas';
import { dbMigrations } from './migrations';

export class WorkspaceDB extends Dexie {
  spaces!: Table<Space, string>;
  boards!: Table<Board, string>;
  columns!: Table<Column, string>;
  cards!: Table<Card, string>;
  docs!: Table<Doc, string>;
  timerCfg!: Table<SpaceTimerCfg, string>;
  timerLogs!: Table<TimerLog, string>;
  timerRun!: Table<TimerRun, string>;
  appMeta!: Table<AppMeta, string>;

  constructor(name = 'ferik-workspace') {
    super(name);
    for (const version of Object.keys(dbMigrations).map(Number).sort((a, b) => a - b)) {
      const migration = dbMigrations[version];
      const versioned = this.version(version).stores(migration.stores);
      if (migration.upgrade) versioned.upgrade(migration.upgrade);
    }
  }
}

export const db = new WorkspaceDB();

export async function clearAllTables(database: WorkspaceDB = db): Promise<void> {
  await database.transaction(
    'rw',
    [
      database.spaces,
      database.boards,
      database.columns,
      database.cards,
      database.docs,
      database.timerCfg,
      database.timerLogs,
      database.timerRun,
      database.appMeta,
    ],
    async () => {
      await Promise.all([
        database.spaces.clear(),
        database.boards.clear(),
        database.columns.clear(),
        database.cards.clear(),
        database.docs.clear(),
        database.timerCfg.clear(),
        database.timerLogs.clear(),
        database.timerRun.clear(),
        database.appMeta.clear(),
      ]);
    },
  );
}
