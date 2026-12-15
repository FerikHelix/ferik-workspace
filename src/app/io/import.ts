import type { WorkspaceDB } from '@/app/db/db';
import { remapWorkspaceIds } from '@/app/domain/ids';
import { BACKUP_STATE_KEY, type ExportEnvelope } from '@/app/domain/schemas';
import { markBackupExported, normalizeBackupState } from '@/app/domain/backup';
import {
  buildExportEnvelope,
  browserDownload,
  exportFilename,
  serializeEnvelope,
  type Downloader,
} from './export';
import { ImportError } from './envelope-migrations';

export type ImportMode = 'replace' | 'add';

function domainTableList(database: WorkspaceDB) {
  return [
    database.spaces,
    database.boards,
    database.columns,
    database.cards,
    database.docs,
    database.timerCfg,
    database.timerLogs,
    database.timerRun,
  ];
}

async function writeEnvelopeRows(database: WorkspaceDB, envelope: ExportEnvelope): Promise<void> {
  for (const entry of envelope.spaces) {
    await database.spaces.put(entry.space);
    for (const boardEntry of entry.boards) {
      await database.boards.put(boardEntry.board);
      await database.columns.bulkPut(boardEntry.columns);
      await database.cards.bulkPut(boardEntry.cards);
    }
    await database.docs.bulkPut(entry.docs);
    await database.timerCfg.put(entry.timer.settings);
    await database.timerLogs.bulkPut(entry.timer.logs);
  }
}

/**
 * Replace the workspace with the imported envelope in one transaction.
 * A full-workspace backup is downloaded first; if it fails nothing is changed.
 */
export async function applyReplaceImport(
  database: WorkspaceDB,
  envelope: ExportEnvelope,
  options: { download?: Downloader; now?: Date } = {},
): Promise<void> {
  const now = options.now ?? new Date();
  const download = options.download ?? browserDownload;
  let backupJson: string;
  let backupName: string;
  try {
    const backup = await buildExportEnvelope(database, { now });
    backupJson = serializeEnvelope(backup);
    backupName = exportFilename(null, now);
    download(backupName, backupJson, 'application/json');
  } catch (error) {
    throw new ImportError(
      'backup-failed',
      `Could not create a safety backup before replacing the workspace; nothing was changed. ${
        error instanceof Error ? error.message : ''
      }`.trim(),
    );
  }

  try {
    await database.transaction('rw', domainTableList(database), async () => {
      await Promise.all([
        database.spaces.clear(),
        database.boards.clear(),
        database.columns.clear(),
        database.cards.clear(),
        database.docs.clear(),
        database.timerCfg.clear(),
        database.timerLogs.clear(),
        database.timerRun.clear(),
      ]);
      await writeEnvelopeRows(database, envelope);
    });
    const meta = await database.appMeta.get(BACKUP_STATE_KEY);
    await database.appMeta.put({
      key: BACKUP_STATE_KEY,
      value: markBackupExported(normalizeBackupState(meta?.value), now),
    });
  } catch (error) {
    throw new ImportError(
      'write-failed',
      `Import failed while writing data; your workspace was not changed. ${
        error instanceof Error ? error.message : ''
      }`.trim(),
    );
  }
  // Backup succeeded; outcome of replacement is reflected in local data.
  void backupName;
}

/**
 * Add the imported spaces with fresh IDs in one transaction, suffixing name collisions.
 */
export async function applyAddImport(
  database: WorkspaceDB,
  envelope: ExportEnvelope,
  options: { newId?: () => string } = {},
): Promise<{ spaceIds: string[] }> {
  try {
    const spaceIds: string[] = [];
    await database.transaction('rw', domainTableList(database), async () => {
      const existing = await database.spaces.toArray();
      const usedNames = new Set(existing.map((space) => space.name));
      const { spaces } = remapWorkspaceIds(
        envelope.spaces,
        options.newId ?? (() => crypto.randomUUID()),
      );
      for (const entry of spaces) {
        let name = entry.space.name;
        if (usedNames.has(name)) {
          name = `${name} (imported)`;
          let suffix = 2;
          while (usedNames.has(name)) {
            name = `${entry.space.name} (imported ${suffix++})`;
          }
        }
        usedNames.add(name);
        entry.space.name = name;
        spaceIds.push(entry.space.id);
      }
      await writeEnvelopeRows(database, { ...envelope, spaces });
    });
    return { spaceIds };
  } catch (error) {
    throw new ImportError(
      'write-failed',
      `Import failed while writing data; your workspace was not changed. ${
        error instanceof Error ? error.message : ''
      }`.trim(),
    );
  }
}

export async function applyImport(
  database: WorkspaceDB,
  envelope: ExportEnvelope,
  mode: ImportMode,
  options: { download?: Downloader; now?: Date; newId?: () => string } = {},
): Promise<{ spaceIds: string[] }> {
  if (mode === 'replace') {
    await applyReplaceImport(database, envelope, options);
    const spaces = await database.spaces.toArray();
    return {
      spaceIds: spaces.sort((a, b) => a.createdAt - b.createdAt).map((space) => space.id),
    };
  }
  return applyAddImport(database, envelope, options);
}
