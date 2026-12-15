import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Update prompt for the service worker. With registerType: 'prompt' the new worker waits
 * until the user accepts; editing is never interrupted by a silent reload.
 */
export default function UpdateToast() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true });

  if (!needRefresh && !offlineReady) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-[70] flex justify-center px-3">
      {needRefresh ? (
        <div
          role="status"
          data-testid="update-toast"
          className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-lg border border-border bg-popover px-3 py-2 text-sm shadow-lg"
        >
          <RefreshCw className="size-4 text-space" />
          <span className="min-w-0 flex-1">A new version is available.</span>
          <Button
            type="button"
            size="sm"
            data-testid="update-reload"
            onClick={() => {
              void updateServiceWorker();
            }}
          >
            Reload to update
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            data-testid="update-later"
            onClick={() => setNeedRefresh(false)}
          >
            Later
          </Button>
        </div>
      ) : (
        <div
          role="status"
          data-testid="offline-ready-toast"
          className="pointer-events-auto flex items-center gap-2 rounded-lg border border-border bg-popover px-3 py-2 text-sm shadow-lg"
        >
          <WifiOff className="size-4 text-space" />
          <span>Ready to work offline.</span>
          <Button type="button" size="sm" variant="ghost" onClick={() => setOfflineReady(false)}>
            Dismiss
          </Button>
        </div>
      )}
    </div>
  );
}
