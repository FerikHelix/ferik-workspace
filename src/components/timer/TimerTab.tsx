import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useWorkspaceStore } from '@/app/stores';
import {
  durationMsFor,
  formatRemaining,
  remainingMs,
  suggestNextPhase,
  timerKindLabel,
} from '@/app/timer/engine';
import { requestNotificationPermission } from '@/app/timer/notify';
import { unlockAudioCue } from '@/app/timer/audio';
import type { TimerKind, SpaceTimerCfg } from '@/app/domain/schemas';

function useNow(intervalMs = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

function formatClock(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function TimerTab() {
  const activeSpaceId = useWorkspaceStore((state) => state.activeSpaceId);
  const spaces = useWorkspaceStore((state) => state.spaces);
  const timerCfg = useWorkspaceStore((state) => state.timerCfg);
  const timerLogs = useWorkspaceStore((state) => state.timerLogs);
  const timerRun = useWorkspaceStore((state) => state.timerRun);
  const startTimer = useWorkspaceStore((state) => state.startTimer);
  const pauseTimer = useWorkspaceStore((state) => state.pauseTimer);
  const resumeTimer = useWorkspaceStore((state) => state.resumeTimer);
  const stopTimer = useWorkspaceStore((state) => state.stopTimer);
  const resetTimer = useWorkspaceStore((state) => state.resetTimer);
  const saveTimerCfg = useWorkspaceStore((state) => state.saveTimerCfg);
  const now = useNow();

  const [pendingKind, setPendingKind] = useState<TimerKind | null>(null);
  const [settingsDraft, setSettingsDraft] = useState({
    focusMin: String(timerCfg?.focusMin ?? 25),
    shortBreakMin: String(timerCfg?.shortBreakMin ?? 5),
    longBreakMin: String(timerCfg?.longBreakMin ?? 15),
    roundsBeforeLong: String(timerCfg?.roundsBeforeLong ?? 4),
  });
  const [settingsError, setSettingsError] = useState('');
  const [settingsSaved, setSettingsSaved] = useState(false);

  useEffect(() => {
    if (!timerCfg) return;
    setSettingsDraft({
      focusMin: String(timerCfg.focusMin),
      shortBreakMin: String(timerCfg.shortBreakMin),
      longBreakMin: String(timerCfg.longBreakMin),
      roundsBeforeLong: String(timerCfg.roundsBeforeLong),
    });
    setSettingsError('');
    setSettingsSaved(false);
    // Only reset the draft when switching spaces; saving shouldn't clear the saved notice.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSpaceId]);

  const activeRun = timerRun && timerRun.spaceId === activeSpaceId ? timerRun : null;
  const ownerSpace = timerRun
    ? spaces.find((space) => space.id === timerRun.spaceId)?.name ?? 'another space'
    : null;

  const suggested = useMemo(() => {
    if (!timerCfg) return 'focus' as TimerKind;
    return suggestNextPhase(timerLogs, timerCfg);
  }, [timerCfg, timerLogs]);

  const displayKind: TimerKind = activeRun?.kind ?? suggested;
  const totalMs = timerCfg
    ? activeRun
      ? durationMsFor(activeRun.kind, timerCfg)
      : durationMsFor(suggested, timerCfg)
    : 0;
  const remaining = activeRun
    ? remainingMs(activeRun, now)
    : totalMs;
  const progress = totalMs > 0 ? Math.min(1, Math.max(0, remaining / totalMs)) : 0;
  const radius = 72;
  const circumference = 2 * Math.PI * radius;
  const isRunning = Boolean(activeRun && activeRun.endsAt !== null);
  const isPaused = Boolean(activeRun && activeRun.endsAt === null);

  const beginStart = async (kind: TimerKind, replace = false) => {
    unlockAudioCue();
    void requestNotificationPermission();
    const result = await startTimer(kind, { replace });
    if (result.needsConfirm) {
      setPendingKind(kind);
      return;
    }
    setPendingKind(null);
  };

  const saveSettings = async () => {
    if (!activeSpaceId) return;
    const focusMin = Number(settingsDraft.focusMin);
    const shortBreakMin = Number(settingsDraft.shortBreakMin);
    const longBreakMin = Number(settingsDraft.longBreakMin);
    const roundsBeforeLong = Number(settingsDraft.roundsBeforeLong);
    if (
      !Number.isFinite(focusMin) ||
      !Number.isFinite(shortBreakMin) ||
      !Number.isFinite(longBreakMin) ||
      !Number.isFinite(roundsBeforeLong) ||
      focusMin <= 0 ||
      shortBreakMin <= 0 ||
      longBreakMin <= 0 ||
      roundsBeforeLong <= 0 ||
      !Number.isInteger(roundsBeforeLong)
    ) {
      setSettingsSaved(false);
      setSettingsError(
        'Durations must be positive numbers and rounds must be a positive whole number.',
      );
      return;
    }
    try {
      setSettingsError('');
      await saveTimerCfg({
        spaceId: activeSpaceId,
        focusMin,
        shortBreakMin,
        longBreakMin,
        roundsBeforeLong,
      } as SpaceTimerCfg);
      setSettingsSaved(true);
    } catch (error) {
      setSettingsSaved(false);
      setSettingsError(error instanceof Error ? error.message : 'Could not save settings');
    }
  };

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-6 p-4 py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]" data-testid="timer-view">
      <section className="flex flex-col items-center gap-5 rounded-lg border border-border bg-card p-6" aria-label="Timer">
        <div className="text-center">
          <p className="font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
            {timerKindLabel(displayKind)}
          </p>
          <h2 className="mt-1 font-serif text-xl">
            {activeRun
              ? activeRun.kind === 'focus'
                ? `Focus · round ${activeRun.round}`
                : timerKindLabel(activeRun.kind)
              : `Suggested next: ${timerKindLabel(suggested)}`}
          </h2>
        </div>

        <div className="relative flex items-center justify-center" data-testid="timer-ring">
          <svg width="176" height="176" viewBox="0 0 176 176" role="img" aria-label={`${timerKindLabel(displayKind)} timer`}>
            <circle cx="88" cy="88" r={radius} fill="none" stroke="var(--border)" strokeWidth="8" />
            <circle
              cx="88"
              cy="88"
              r={radius}
              fill="none"
              stroke="var(--space-accent)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              transform="rotate(-90 88 88)"
              style={{ transition: 'stroke-dashoffset var(--motion-base) linear' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-4xl tracking-tight" data-testid="timer-remaining">
              {formatRemaining(remaining)}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground" data-testid="timer-state">
              {isRunning ? 'Running' : isPaused ? 'Paused' : 'Idle'}
            </span>
          </div>
        </div>

        {timerRun && !activeRun && ownerSpace && (
          <p className="text-center text-xs text-muted-foreground" data-testid="timer-other-space">
            A timer is running in <strong>{ownerSpace}</strong>. Starting one here will ask to stop
            it first.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          {activeRun ? (
            <>
              {isRunning ? (
                <Button type="button" data-testid="timer-pause" onClick={() => void pauseTimer()}>
                  <Pause className="size-4" /> Pause
                </Button>
              ) : (
                <Button type="button" data-testid="timer-resume" onClick={() => void resumeTimer()}>
                  <Play className="size-4" /> Resume
                </Button>
              )}
              <Button type="button" variant="outline" data-testid="timer-stop" onClick={() => void stopTimer()}>
                <Square className="size-3.5" /> Stop
              </Button>
              <Button type="button" variant="ghost" data-testid="timer-reset" onClick={() => void resetTimer()}>
                <RotateCcw className="size-3.5" /> Reset
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                data-testid={`timer-start-${suggested}`}
                className="bg-space text-space-contrast hover:bg-space/90"
                onClick={() => void beginStart(suggested)}
              >
                <Play className="size-4" /> Start {timerKindLabel(suggested).toLowerCase()}
              </Button>
              {(['focus', 'shortBreak', 'longBreak'] as TimerKind[])
                .filter((kind) => kind !== suggested)
                .map((kind) => (
                  <Button
                    key={kind}
                    type="button"
                    variant="outline"
                    data-testid={`timer-start-${kind}`}
                    onClick={() => void beginStart(kind)}
                  >
                    Start {timerKindLabel(kind).toLowerCase()}
                  </Button>
                ))}
            </>
          )}
        </div>
        <p className="text-center text-xs text-muted-foreground">
          Next phase is only suggested — it never starts on its own.
        </p>
      </section>

      <div className="flex flex-col gap-4">
        <section className="rounded-lg border border-border bg-card p-4" aria-label="Timer settings">
          <h3 className="font-serif text-base">Settings for this space</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Each space keeps its own focus and break durations.
          </p>
          <form
            className="mt-3 grid grid-cols-2 gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void saveSettings();
            }}
          >
            <div className="grid gap-1">
              <Label htmlFor="focus-min">Focus (min)</Label>
              <Input
                id="focus-min"
                data-testid="focus-min"
                type="number"
                min="0"
                step="any"
                value={settingsDraft.focusMin}
                onChange={(event) =>
                  setSettingsDraft((draft) => ({ ...draft, focusMin: event.target.value }))
                }
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="short-break-min">Short break (min)</Label>
              <Input
                id="short-break-min"
                data-testid="short-break-min"
                type="number"
                min="0"
                step="any"
                value={settingsDraft.shortBreakMin}
                onChange={(event) =>
                  setSettingsDraft((draft) => ({ ...draft, shortBreakMin: event.target.value }))
                }
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="long-break-min">Long break (min)</Label>
              <Input
                id="long-break-min"
                data-testid="long-break-min"
                type="number"
                min="0"
                step="any"
                value={settingsDraft.longBreakMin}
                onChange={(event) =>
                  setSettingsDraft((draft) => ({ ...draft, longBreakMin: event.target.value }))
                }
              />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="rounds-before-long">Rounds before long break</Label>
              <Input
                id="rounds-before-long"
                data-testid="rounds-before-long"
                type="number"
                min="1"
                step="1"
                value={settingsDraft.roundsBeforeLong}
                onChange={(event) =>
                  setSettingsDraft((draft) => ({ ...draft, roundsBeforeLong: event.target.value }))
                }
              />
            </div>
            {settingsError && (
              <p role="alert" className="col-span-2 text-xs text-destructive" data-testid="timer-settings-error">
                {settingsError}
              </p>
            )}
            <div className="col-span-2 flex items-center gap-2">
              <Button type="submit" size="sm" data-testid="save-timer-settings">
                Save settings
              </Button>
              {settingsSaved && (
                <span className="font-mono text-[11px] text-muted-foreground" data-testid="timer-settings-saved">
                  Saved
                </span>
              )}
            </div>
          </form>
        </section>

        <section className="rounded-lg border border-border bg-card p-4" aria-label="Session log">
          <h3 className="font-serif text-base">Session log</h3>
          {timerLogs.length === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">No completed sessions yet.</p>
          ) : (
            <ul className="mt-2 m-0 flex max-h-72 list-none flex-col gap-2 overflow-auto p-0" data-testid="session-log">
              {timerLogs.map((log) => (
                <li
                  key={log.id}
                  data-testid="timer-log-entry"
                  className="flex items-center justify-between gap-2 rounded-sm border border-border/70 px-2 py-1.5 text-xs"
                >
                  <span className="flex items-center gap-2">
                    <Badge>{timerKindLabel(log.kind)}</Badge>
                    <span className="font-mono text-muted-foreground">
                      {formatClock(log.startedAt)} – {formatClock(log.endedAt)}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {log.completed ? 'Completed' : 'Stopped'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Dialog open={pendingKind !== null} onOpenChange={(open) => !open && setPendingKind(null)}>
        <DialogContent data-testid="timer-confirm-dialog">
          <DialogHeader>
            <DialogTitle>Stop the running timer?</DialogTitle>
            <DialogDescription>
              A timer is already running in <strong>{ownerSpace}</strong>. Starting a new{' '}
              {pendingKind ? timerKindLabel(pendingKind).toLowerCase() : 'timer'} session will stop
              it without logging it as complete.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setPendingKind(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              data-testid="confirm-replace-timer"
              onClick={() => {
                if (pendingKind) void beginStart(pendingKind, true);
              }}
            >
              Stop and start new
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
