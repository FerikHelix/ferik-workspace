import { Lightbulb, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useWorkspaceStore } from '@/app/stores';
import { useUiStore } from '@/app/stores/ui';

export default function FirstRunHint() {
  const spaces = useWorkspaceStore((state) => state.spaces);
  const boards = useWorkspaceStore((state) => state.boards);
  const docs = useWorkspaceStore((state) => state.docs);
  const timerLogs = useWorkspaceStore((state) => state.timerLogs);
  const timerRun = useWorkspaceStore((state) => state.timerRun);
  const dismissed = useWorkspaceStore((state) => state.orientationHintDismissed);
  const dismissOrientationHint = useWorkspaceStore((state) => state.dismissOrientationHint);
  const openSpaceCreate = useUiStore((state) => state.openSpaceCreate);

  const visible =
    !dismissed &&
    spaces.length === 1 &&
    boards.length === 0 &&
    docs.length === 0 &&
    timerLogs.length === 0 &&
    timerRun === null;

  if (!visible) return null;

  return (
    <aside
      aria-label="Getting started"
      data-testid="first-run-hint"
      className="flex flex-wrap items-start gap-2 border-b border-border bg-card px-3 py-2 text-xs"
    >
      <Lightbulb className="mt-0.5 size-4 shrink-0 text-space" aria-hidden />
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-medium text-foreground">This is your Personal space</p>
        <p className="mt-0.5 text-muted-foreground">
          A space is a separate project. Each one keeps its own Board, Pages, Notes, and Timer —
          switch spaces in the sidebar to switch projects. You can also start a new space from a
          preset like Todo or Study.
        </p>
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          data-testid="hint-new-space"
          onClick={openSpaceCreate}
        >
          <Plus className="size-3.5" /> New space
        </Button>
        <button
          type="button"
          aria-label="Dismiss getting started hint"
          title="Dismiss"
          data-testid="dismiss-first-run-hint"
          onClick={() => void dismissOrientationHint()}
          className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <X className="size-3.5" />
        </button>
      </div>
    </aside>
  );
}
