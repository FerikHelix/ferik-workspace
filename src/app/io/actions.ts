import { db } from '@/app/db/db';
import { exportWorkspace } from './export';
import { applyImport, type ImportMode } from './import';
import { notify } from '@/app/stores/toast';
import { useWorkspaceStore } from '@/app/stores';

export async function exportWorkspaceAction(spaceId?: string | null): Promise<boolean> {
  try {
    await exportWorkspace(db, { spaceId });
    await useWorkspaceStore.getState().reloadBackupState();
    const state = useWorkspaceStore.getState();
    const spaceName = spaceId
      ? state.spaces.find((space) => space.id === spaceId)?.name ?? 'Space'
      : null;
    notify(
      'success',
      spaceName
        ? `Exported "${spaceName}" as a JSON backup.`
        : 'Exported the workspace as a JSON backup.',
    );
    return true;
  } catch (error) {
    notify(
      'error',
      `Export failed: ${error instanceof Error ? error.message : 'unknown error'}`,
    );
    return false;
  }
}

export interface ImportActionResult {
  ok: boolean;
  error?: string;
}

export async function applyImportAction(
  envelope: Parameters<typeof applyImport>[1],
  mode: ImportMode,
): Promise<ImportActionResult> {
  try {
    const result = await applyImport(db, envelope, mode);
    const preferredSpaceId = result.spaceIds[0];
    await useWorkspaceStore.getState().reloadAll(preferredSpaceId);
    notify(
      'success',
      mode === 'replace'
        ? 'Workspace replaced from the backup file.'
        : 'Imported spaces added to your workspace.',
    );
    return { ok: true };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Import failed; nothing was changed.';
    notify('error', message);
    return { ok: false, error: message };
  }
}
