import type { WorkspaceDB } from '@/app/db/db';
import { BACKUP_STATE_KEY, APP_SLUG, SCHEMA_VERSION, type ExportEnvelope, type ExportedSpace } from '@/app/domain/schemas';
import { markBackupExported, normalizeBackupState } from '@/app/domain/backup';

function compareOrder(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Deterministic ordering: page tree pre-order (siblings by order), then notes. */
function sortDocsForExport<T extends { id: string; collection: string; parentId: string | null; order: string }>(
  docs: T[],
): T[] {
  const pages = docs.filter((doc) => doc.collection === 'page');
  const notes = docs.filter((doc) => doc.collection === 'note');
  const ids = new Set(pages.map((page) => page.id));
  const childrenByParent = new Map<string | null, T[]>();
  for (const page of pages) {
    const parentKey = page.parentId && ids.has(page.parentId) ? page.parentId : null;
    const list = childrenByParent.get(parentKey) ?? [];
    list.push(page);
    childrenByParent.set(parentKey, list);
  }
  for (const list of childrenByParent.values()) {
    list.sort((a, b) => compareOrder(a.order, b.order));
  }
  const ordered: T[] = [];
  const visited = new Set<string>();
  const visit = (parentId: string | null) => {
    for (const page of childrenByParent.get(parentId) ?? []) {
      if (visited.has(page.id)) continue;
      visited.add(page.id);
      ordered.push(page);
      visit(page.id);
    }
  };
  visit(null);
  // Defensive: include any page not reached because of a cycle.
  for (const page of pages) if (!visited.has(page.id)) ordered.push(page);
  notes.sort((a, b) => compareOrder(a.order, b.order));
  return [...ordered, ...notes];
}

/** Build a versioned export envelope for one space or the whole workspace. */
export async function buildExportEnvelope(
  database: WorkspaceDB,
  options: { spaceId?: string | null; now?: Date } = {},
): Promise<ExportEnvelope> {
  const now = options.now ?? new Date();
  const spaces = await database.spaces.toArray();
  spaces.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  const selected = options.spaceId ? spaces.filter((space) => space.id === options.spaceId) : spaces;
  if (options.spaceId && selected.length === 0) {
    throw new Error('Space not found');
  }

  const [allBoards, allColumns, allCards, allDocs, allCfgs, allLogs] = await Promise.all([
    database.boards.toArray(),
    database.columns.toArray(),
    database.cards.toArray(),
    database.docs.toArray(),
    database.timerCfg.toArray(),
    database.timerLogs.toArray(),
  ]);

  const exported: ExportedSpace[] = selected.map((space) => {
    const boards = allBoards
      .filter((board) => board.spaceId === space.id)
      .sort((a, b) => compareOrder(a.order, b.order));
    const docs = sortDocsForExport(
      allDocs.filter((doc) => doc.spaceId === space.id),
    );
    const cfg = allCfgs.find((row) => row.spaceId === space.id);
    const settings = cfg ?? {
      spaceId: space.id,
      focusMin: 25,
      shortBreakMin: 5,
      longBreakMin: 15,
      roundsBeforeLong: 4,
    };
    const logs = allLogs
      .filter((log) => log.spaceId === space.id)
      .sort((a, b) => a.startedAt - b.startedAt);
    return {
      space,
      boards: boards.map((board) => {
        const columns = allColumns
          .filter((column) => column.boardId === board.id)
          .sort((a, b) => compareOrder(a.order, b.order));
        const columnIndex = new Map(columns.map((column, index) => [column.id, index]));
        const cards = allCards
          .filter((card) => card.boardId === board.id)
          .sort(
            (a, b) =>
              (columnIndex.get(a.columnId) ?? 9999) - (columnIndex.get(b.columnId) ?? 9999) ||
              compareOrder(a.order, b.order),
          );
        return { board, columns, cards };
      }),
      docs,
      timer: { settings, logs },
    };
  });

  return {
    app: APP_SLUG,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    spaces: exported,
  };
}

export function serializeEnvelope(envelope: ExportEnvelope): string {
  return JSON.stringify(envelope, null, 2);
}

export function exportFilename(spaceName?: string | null, now: Date = new Date()): string {
  const stamp = now.toISOString().slice(0, 10);
  if (!spaceName) return `ferik-workspace-${stamp}.json`;
  const slug = spaceName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'space';
  return `ferik-workspace-${slug}-${stamp}.json`;
}

export type Downloader = (filename: string, text: string, mimeType: string) => void;

/** Trigger a browser download for text content. Throws if the DOM APIs are unavailable. */
export function browserDownload(filename: string, text: string, mimeType = 'application/json'): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    throw new Error('Download is not available in this environment');
  }
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    // Give the browser a moment to start the download before revoking the URL.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export interface ExportResult {
  envelope: ExportEnvelope;
  filename: string;
  json: string;
}

export interface ExportOptions {
  spaceId?: string | null;
  now?: Date;
  download?: Downloader;
}

/**
 * Serialize, download and update the backup state (clear reminder, record timestamp).
 * If download fails, the backup state is not changed.
 */
export async function exportWorkspace(
  database: WorkspaceDB,
  options: ExportOptions = {},
): Promise<ExportResult> {
  const now = options.now ?? new Date();
  const download = options.download ?? browserDownload;
  const envelope = await buildExportEnvelope(database, { spaceId: options.spaceId, now });
  const spaceName = options.spaceId ? envelope.spaces[0]?.space.name : null;
  const filename = exportFilename(spaceName, now);
  const json = serializeEnvelope(envelope);
  download(filename, json, 'application/json');
  const meta = await database.appMeta.get(BACKUP_STATE_KEY);
  await database.appMeta.put({
    key: BACKUP_STATE_KEY,
    value: markBackupExported(normalizeBackupState(meta?.value), now),
  });
  return { envelope, filename, json };
}
