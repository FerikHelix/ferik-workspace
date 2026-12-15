import { Download, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useWorkspaceStore } from '@/app/stores';
import { shouldShowBackupReminder } from '@/app/domain/backup';
import { exportWorkspaceAction } from '@/app/io/actions';

export default function BackupReminder() {
  const backupState = useWorkspaceStore((state) => state.backupState);
  const dismiss = useWorkspaceStore((state) => state.dismissBackupReminder);
  if (!shouldShowBackupReminder(backupState)) return null;
  return (
    <div
      role="status"
      data-testid="backup-reminder"
      className="flex flex-wrap items-center gap-2 border-b border-border bg-secondary px-4 py-2 text-xs"
    >
      <p className="min-w-0 flex-1">
        You have made {backupState.changesSinceExport} changes since your last backup. Export a
        copy to keep your workspace safe.
      </p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        data-testid="backup-export"
        onClick={() => void exportWorkspaceAction()}
      >
        <Download className="size-3.5" /> Export workspace
      </Button>
      <button
        type="button"
        aria-label="Dismiss backup reminder"
        data-testid="backup-dismiss"
        onClick={() => void dismiss()}
        className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
