import type { TimerKind } from '@/app/domain/schemas';
import { timerKindLabel } from './engine';

export interface TimerCompletionNotice {
  kind: TimerKind;
  spaceName: string;
  completedWhileAway: boolean;
  completedAt: number;
}

export function completionMessage(notice: TimerCompletionNotice): { title: string; body: string } {
  const phase = timerKindLabel(notice.kind);
  if (notice.completedWhileAway) {
    return {
      title: `${phase} completed while you were away`,
      body: `${notice.spaceName}: your ${phase.toLowerCase()} session finished and was recorded.`,
    };
  }
  return {
    title: `${phase} complete`,
    body: `${notice.spaceName}: the ${phase.toLowerCase()} session is done. Start the next phase when ready.`,
  };
}

export interface CompletionDeliveryDeps {
  permission?: NotificationPermission | string;
  sendNotification?: (title: string, options: { body: string }) => void;
  playCue?: () => void;
}

export interface CompletionDeliveryResult {
  inApp: true;
  browser: 'sent' | 'denied' | 'default' | 'unsupported';
  sound: boolean;
}

/**
 * Deliver a completion notice. The in-app message is always shown by the UI; this helper
 * handles the optional browser notification and audible cue with graceful fallbacks.
 */
export function deliverCompletionNotice(
  notice: TimerCompletionNotice,
  deps: CompletionDeliveryDeps,
): CompletionDeliveryResult {
  const message = completionMessage(notice);
  let browser: CompletionDeliveryResult['browser'] = 'default';
  if (deps.permission === 'granted') {
    if (deps.sendNotification) {
      try {
        deps.sendNotification(message.title, { body: message.body });
        browser = 'sent';
      } catch {
        browser = 'unsupported';
      }
    } else {
      browser = 'unsupported';
    }
  } else if (deps.permission === 'denied') {
    browser = 'denied';
  } else {
    browser = 'default';
  }

  let sound = false;
  if (deps.playCue) {
    try {
      deps.playCue();
      sound = true;
    } catch {
      sound = false;
    }
  }
  return { inApp: true, browser, sound };
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}
