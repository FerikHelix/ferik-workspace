import { X } from 'lucide-react';
import { useToastStore } from '@/app/stores/toast';
import { cn } from '@/lib/utils';

export default function ToastViewport() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);
  if (toasts.length === 0) return null;
  return (
    <div
      className="pointer-events-none fixed right-3 bottom-3 z-[60] flex w-[min(92vw,22rem)] flex-col gap-2"
      data-testid="toast-viewport"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.kind === 'error' ? 'alert' : 'status'}
          data-testid={`toast-${toast.kind}`}
          className={cn(
            'pointer-events-auto flex items-start gap-2 rounded-md border px-3 py-2 text-sm shadow-md',
            toast.kind === 'error'
              ? 'border-destructive/40 bg-destructive/10 text-destructive'
              : toast.kind === 'success'
                ? 'border-border bg-card text-foreground'
                : 'border-border bg-card text-foreground',
          )}
        >
          <p className="min-w-0 flex-1">{toast.message}</p>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismiss(toast.id)}
            className="rounded-sm p-0.5 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
