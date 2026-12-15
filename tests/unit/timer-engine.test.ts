import { describe, expect, it, vi } from 'vitest';
import {
  completedFocusesSinceLongBreak,
  createTimerRun,
  formatRemaining,
  pauseTimerRun,
  reconcileTimerRun,
  remainingMs,
  resumeTimerRun,
  roundForNewRun,
  suggestNextPhase,
} from '@/app/timer/engine';
import { completionMessage, deliverCompletionNotice } from '@/app/timer/notify';
import type { SpaceTimerCfg, TimerLog } from '@/app/domain/schemas';

const cfg: SpaceTimerCfg = {
  spaceId: 's1',
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  roundsBeforeLong: 4,
};

function log(
  kind: TimerLog['kind'],
  startedAt: number,
  endedAt: number,
  completed = true,
  spaceId = 's1',
): TimerLog {
  return { id: `${kind}-${startedAt}`, spaceId, kind, startedAt, endedAt, completed };
}

describe('wall-clock timer engine', () => {
  it('starts a run with a persisted deadline and derives remaining time from the clock', () => {
    const run = createTimerRun({ spaceId: 's1', kind: 'focus', cfg, now: 1000, round: 1 });
    expect(run.endsAt).toBe(1000 + 25 * 60_000);
    expect(remainingMs(run, 1000)).toBe(25 * 60_000);
    // Reload while running shows correctly decreased remaining time.
    expect(remainingMs(run, 1000 + 13 * 60_000)).toBe(12 * 60_000);
    expect(formatRemaining(12 * 60_000)).toBe('12:00');
    expect(formatRemaining(61_000)).toBe('01:01');
    expect(formatRemaining(-50)).toBe('00:00');
  });

  it('pauses and resumes without losing time', () => {
    const run = createTimerRun({ spaceId: 's1', kind: 'focus', cfg, now: 0 });
    const paused = pauseTimerRun(run, 5 * 60_000);
    expect(paused.endsAt).toBeNull();
    expect(paused.remainingMs).toBe(20 * 60_000);
    // Time passing while paused does not change remaining time.
    expect(remainingMs(paused, 99 * 60_000)).toBe(20 * 60_000);
    expect(pauseTimerRun(paused, 5 * 60_000)).toBe(paused);
    const resumed = resumeTimerRun(paused, 10 * 60_000);
    expect(resumed.endsAt).toBe(10 * 60_000 + 20 * 60_000);
    expect(resumeTimerRun(resumed, 0)).toBe(resumed);
  });

  it('reconciles a deadline that passed while the app was closed exactly once', () => {
    const run = createTimerRun({ spaceId: 's1', kind: 'focus', cfg, now: 0 });
    const notYet = reconcileTimerRun(run, run.endsAt! - 1, () => 'log-id');
    expect(notYet).toEqual({ run, log: null, completed: false });
    const missed = reconcileTimerRun(run, run.endsAt! + 5 * 60 * 60_000, () => 'log-id');
    expect(missed.completed).toBe(true);
    expect(missed.run).toBeNull();
    expect(missed.log).toEqual({
      id: 'log-id',
      spaceId: 's1',
      kind: 'focus',
      startedAt: run.startedAt,
      endedAt: run.endsAt,
      completed: true,
    });
    // Re-running reconcile with the cleared run doesn't log again.
    expect(reconcileTimerRun(null, run.endsAt! + 1000, () => 'again').completed).toBe(false);
    // Paused runs never complete on their own.
    const paused = pauseTimerRun(run, 1000);
    expect(reconcileTimerRun(paused, 10 * 60 * 60_000).completed).toBe(false);
  });

  it('handles clock skew by trusting the wall clock deadline', () => {
    const run = createTimerRun({ spaceId: 's1', kind: 'shortBreak', cfg, now: 1_000_000 });
    // Simulated clock jumped far forward.
    const result = reconcileTimerRun(run, run.endsAt! + 1);
    expect(result.completed).toBe(true);
    expect(result.log?.endedAt).toBe(run.endsAt);
    expect(result.log?.kind).toBe('shortBreak');
  });

  it('suggests phases and transitions to a long break after configured rounds', () => {
    expect(suggestNextPhase([], cfg)).toBe('focus');
    const logs: TimerLog[] = [];
    for (let round = 1; round <= 4; round++) {
      logs.push(log('focus', round * 1000, round * 1000 + 100));
      if (round < 4) {
        logs.push(log('shortBreak', round * 2000, round * 2000 + 50));
      }
      expect(completedFocusesSinceLongBreak(logs)).toBe(round);
      expect(roundForNewRun('focus', logs)).toBe(round + 1);
    }
    expect(suggestNextPhase(logs, cfg, 'focus')).toBe('longBreak');
    // Long break completion resets the count.
    logs.push(log('longBreak', 10_000, 10_050));
    expect(completedFocusesSinceLongBreak(logs)).toBe(0);
    expect(suggestNextPhase(logs, cfg)).toBe('focus');
    // Incomplete/stopped runs don't count.
    logs.push(log('focus', 11_000, 11_100, false));
    expect(completedFocusesSinceLongBreak(logs)).toBe(0);
    expect(suggestNextPhase([log('focus', 1, 2), log('shortBreak', 3, 4)], cfg, 'focus')).toBe(
      'shortBreak',
    );
  });

  it('formats and delivers completion notices for granted and denied permissions', () => {
    const send = vi.fn();
    const cue = vi.fn();
    const notice = { kind: 'focus' as const, spaceName: 'Work', completedWhileAway: false, completedAt: 5 };
    const granted = deliverCompletionNotice(notice, {
      permission: 'granted',
      sendNotification: send,
      playCue: cue,
    });
    expect(granted).toEqual({ inApp: true, browser: 'sent', sound: true });
    expect(send).toHaveBeenCalledWith('Focus complete', expect.objectContaining({ body: expect.stringContaining('Work') }));
    expect(cue).toHaveBeenCalledTimes(1);

    const denied = deliverCompletionNotice(notice, { permission: 'denied', playCue: cue });
    expect(denied).toEqual({ inApp: true, browser: 'denied', sound: true });

    const away = { ...notice, completedWhileAway: true };
    expect(completionMessage(away).title).toMatch(/completed while you were away/i);
    const awayDelivery = deliverCompletionNotice(away, { permission: 'denied', playCue: cue });
    expect(awayDelivery.inApp).toBe(true);
    expect(awayDelivery.sound).toBe(true);

    const unsupported = deliverCompletionNotice(notice, { permission: 'default' });
    expect(unsupported).toEqual({ inApp: true, browser: 'default', sound: false });
  });
});
