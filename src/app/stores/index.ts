import { db } from '@/app/db/db';
import { createRepositories } from '@/app/db/repositories';
import { createWorkspaceStore } from './workspace';
import { deliverCompletionNotice, type TimerCompletionNotice } from '@/app/timer/notify';
import { playAudioCue } from '@/app/timer/audio';

export const appRepo = createRepositories(db);

function handleTimerComplete(notice: TimerCompletionNotice): void {
  const permission =
    typeof Notification !== 'undefined' ? Notification.permission : undefined;
  deliverCompletionNotice(notice, {
    permission,
    sendNotification:
      typeof Notification !== 'undefined'
        ? (title, options) => {
            new Notification(title, options);
          }
        : undefined,
    playCue: () => {
      playAudioCue();
    },
  });
}

export const useWorkspaceStore = createWorkspaceStore(appRepo, {
  onTimerComplete: handleTimerComplete,
});

export { db };
