import type { SpaceTimerCfg, TimerKind, TimerLog, TimerRun } from '@/app/domain/schemas';

export function durationMsFor(kind: TimerKind, cfg: SpaceTimerCfg): number {
  const minutes =
    kind === 'focus' ? cfg.focusMin : kind === 'shortBreak' ? cfg.shortBreakMin : cfg.longBreakMin;
  return Math.round(minutes * 60_000);
}

export function createTimerRun(input: {
  spaceId: string;
  kind: TimerKind;
  cfg: SpaceTimerCfg;
  now: number;
  round?: number;
}): TimerRun {
  const duration = durationMsFor(input.kind, input.cfg);
  return {
    id: 'active',
    spaceId: input.spaceId,
    kind: input.kind,
    endsAt: input.now + duration,
    remainingMs: duration,
    round: input.round ?? 1,
    startedAt: input.now,
  };
}

export function remainingMs(run: TimerRun, now: number): number {
  if (run.endsAt !== null) return Math.max(0, run.endsAt - now);
  return Math.max(0, run.remainingMs);
}

export function pauseTimerRun(run: TimerRun, now: number): TimerRun {
  if (run.endsAt === null) return run;
  return {
    ...run,
    remainingMs: Math.max(0, run.endsAt - now),
    endsAt: null,
  };
}

export function resumeTimerRun(run: TimerRun, now: number): TimerRun {
  if (run.endsAt !== null) return run;
  return {
    ...run,
    endsAt: now + run.remainingMs,
  };
}

export interface ReconcileResult {
  run: TimerRun | null;
  log: TimerLog | null;
  completed: boolean;
}

/** Check a run against wall-clock time and produce a completion log if its deadline passed. */
export function reconcileTimerRun(
  run: TimerRun | null,
  now: number,
  newId: () => string = () => crypto.randomUUID(),
): ReconcileResult {
  if (!run || run.endsAt === null || now < run.endsAt) {
    return { run, log: null, completed: false };
  }
  const log: TimerLog = {
    id: newId(),
    spaceId: run.spaceId,
    kind: run.kind,
    startedAt: run.startedAt,
    endedAt: run.endsAt,
    completed: true,
  };
  return { run: null, log, completed: true };
}

/** Number of completed focus sessions since the most recent completed long break. */
export function completedFocusesSinceLongBreak(logs: TimerLog[]): number {
  const completed = logs
    .filter((log) => log.completed)
    .sort((a, b) => a.endedAt - b.endedAt || a.startedAt - b.startedAt);
  let count = 0;
  for (const log of completed) {
    if (log.kind === 'longBreak') count = 0;
    else if (log.kind === 'focus') count += 1;
  }
  return count;
}

export function latestCompletedLog(logs: TimerLog[]): TimerLog | null {
  const completed = logs.filter((log) => log.completed);
  if (completed.length === 0) return null;
  return [...completed].sort((a, b) => b.endedAt - a.endedAt)[0];
}

/** Suggest the next phase without auto-starting it. */
export function suggestNextPhase(
  logs: TimerLog[],
  cfg: SpaceTimerCfg,
  lastKind?: TimerKind | null,
): TimerKind {
  const latest = lastKind === undefined ? latestCompletedLog(logs)?.kind ?? null : lastKind;
  if (latest === 'focus') {
    return completedFocusesSinceLongBreak(logs) >= cfg.roundsBeforeLong
      ? 'longBreak'
      : 'shortBreak';
  }
  return 'focus';
}

export function roundForNewRun(kind: TimerKind, logs: TimerLog[]): number {
  const completed = completedFocusesSinceLongBreak(logs);
  return kind === 'focus' ? completed + 1 : completed;
}

export function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function timerKindLabel(kind: TimerKind): string {
  return kind === 'focus' ? 'Focus' : kind === 'shortBreak' ? 'Short break' : 'Long break';
}
