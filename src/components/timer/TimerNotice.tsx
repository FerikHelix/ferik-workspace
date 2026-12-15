import { BellRing, X } from 'lucide-react';
import { useWorkspaceStore } from '@/app/stores';
import { completionMessage } from '@/app/timer/notify';

export default function TimerNotice() {
  const notice = useWorkspaceStore((state) => state.timerNotice);
  const dismiss = useWorkspaceStore((state) => state.dismissTimerNotice);
  if (!notice) return null;
  const message = completionMessage(notice);
  return (
    <div
      role="status"
      data-testid="timer-notice"
      className="flex items-start gap-2 border-b border-border bg-space-soft px-4 py-2.5 text-sm text-foreground"
    >
      <BellRing className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{message.title}</p>
        <p className="text-xs text-muted-foreground">{message.body}</p>
      </div>
      <button
        type="button"
        aria-label="Dismiss timer notice"
        onClick={dismiss}
        className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
