export const BACKUP_THRESHOLD = 5;

export interface BackupState {
  changesSinceExport: number;
  dismissedAtChanges: number | null;
  lastExportAt: string | null;
}

export function defaultBackupState(): BackupState {
  return { changesSinceExport: 0, dismissedAtChanges: null, lastExportAt: null };
}

export function normalizeBackupState(raw: unknown): BackupState {
  if (!raw || typeof raw !== 'object') return defaultBackupState();
  const value = raw as Partial<BackupState>;
  return {
    changesSinceExport:
      typeof value.changesSinceExport === 'number' && value.changesSinceExport >= 0
        ? Math.floor(value.changesSinceExport)
        : 0,
    dismissedAtChanges:
      typeof value.dismissedAtChanges === 'number' ? value.dismissedAtChanges : null,
    lastExportAt: typeof value.lastExportAt === 'string' ? value.lastExportAt : null,
  };
}

export function recordBackupChange(state: unknown): BackupState {
  const current = normalizeBackupState(state);
  return { ...current, changesSinceExport: current.changesSinceExport + 1 };
}

export function shouldShowBackupReminder(state: unknown): boolean {
  const current = normalizeBackupState(state);
  if (current.changesSinceExport < BACKUP_THRESHOLD) return false;
  if (current.dismissedAtChanges === null) return true;
  return current.changesSinceExport >= current.dismissedAtChanges + BACKUP_THRESHOLD;
}

export function dismissBackupReminder(state: unknown): BackupState {
  const current = normalizeBackupState(state);
  return { ...current, dismissedAtChanges: current.changesSinceExport };
}

export function markBackupExported(state: unknown, now: Date = new Date()): BackupState {
  const current = normalizeBackupState(state);
  return {
    changesSinceExport: 0,
    dismissedAtChanges: null,
    lastExportAt: now.toISOString(),
  };
}
