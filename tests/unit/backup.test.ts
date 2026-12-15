import { describe, expect, it } from 'vitest';
import {
  BACKUP_THRESHOLD,
  defaultBackupState,
  dismissBackupReminder,
  markBackupExported,
  normalizeBackupState,
  recordBackupChange,
  shouldShowBackupReminder,
} from '@/app/domain/backup';

describe('backup reminder state', () => {
  it('starts hidden and appears after enough changes', () => {
    let state = defaultBackupState();
    for (let i = 0; i < BACKUP_THRESHOLD - 1; i++) {
      state = recordBackupChange(state);
      expect(shouldShowBackupReminder(state)).toBe(false);
    }
    state = recordBackupChange(state);
    expect(shouldShowBackupReminder(state)).toBe(true);
    expect(state.changesSinceExport).toBe(BACKUP_THRESHOLD);
  });

  it('resets on export and then accumulates again', () => {
    let state = recordBackupChange({ changesSinceExport: 12, dismissedAtChanges: 12 });
    state = markBackupExported(state, new Date('2026-12-15T10:00:00.000Z'));
    expect(state).toEqual({
      changesSinceExport: 0,
      dismissedAtChanges: null,
      lastExportAt: '2026-12-15T10:00:00.000Z',
    });
    expect(shouldShowBackupReminder(state)).toBe(false);
    for (let i = 0; i < BACKUP_THRESHOLD; i++) state = recordBackupChange(state);
    expect(shouldShowBackupReminder(state)).toBe(true);
  });

  it('dismiss hides the reminder until enough further changes accumulate', () => {
    let state = recordBackupChange({ changesSinceExport: BACKUP_THRESHOLD });
    expect(shouldShowBackupReminder(state)).toBe(true);
    state = dismissBackupReminder(state);
    expect(shouldShowBackupReminder(state)).toBe(false);
    for (let i = 0; i < BACKUP_THRESHOLD; i++) state = recordBackupChange(state);
    expect(shouldShowBackupReminder(state)).toBe(true);
  });

  it('normalizes malformed persisted state', () => {
    expect(normalizeBackupState(undefined)).toEqual(defaultBackupState());
    expect(normalizeBackupState({ changesSinceExport: -3 })).toEqual(defaultBackupState());
  });
});
