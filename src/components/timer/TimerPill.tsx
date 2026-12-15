import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { useWorkspaceStore } from '@/app/stores';
import { formatRemaining, remainingMs, timerKindLabel } from '@/app/timer/engine';

export default function TimerPill() {
  const timerRun = useWorkspaceStore((state) => state.timerRun);
  const spaces = useWorkspaceStore((state) => state.spaces);
  const switchSpace = useWorkspaceStore((state) => state.switchSpace);
  const setActiveTool = useWorkspaceStore((state) => state.setActiveTool);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!timerRun) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [timerRun]);

  if (!timerRun) return null;
  const owner = spaces.find((space) => space.id === timerRun.spaceId);
  const remaining = remainingMs(timerRun, now);
  const paused = timerRun.endsAt === null;
  return (
    <button
      type="button"
      data-testid="timer-pill"
      onClick={async () => {
        if (owner && useWorkspaceStore.getState().activeSpaceId !== owner.id) {
          await switchSpace(owner.id);
        }
        await setActiveTool('timer');
      }}
      className="flex items-center gap-2 rounded-full border border-border bg-card px-2.5 py-1 font-mono text-xs text-foreground transition-colors duration-150 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
      aria-label={`${timerKindLabel(timerRun.kind)} timer ${paused ? 'paused' : 'running'} in ${owner?.name ?? 'space'}, ${formatRemaining(remaining)} remaining`}
    >
      <Timer className="size-3.5 text-space" style={{ color: 'var(--space-accent)' }} />
      <span className="max-w-24 truncate">{owner?.name ?? 'Space'}</span>
      <span className="text-muted-foreground">·</span>
      <span>{formatRemaining(remaining)}</span>
      {paused && <span className="text-muted-foreground">(paused)</span>}
    </button>
  );
}
