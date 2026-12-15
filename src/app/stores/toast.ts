import { create } from 'zustand';

export type ToastKind = 'info' | 'success' | 'error';

export interface ToastMessage {
  id: string;
  kind: ToastKind;
  message: string;
}

interface ToastState {
  toasts: ToastMessage[];
  push: (kind: ToastKind, message: string) => string;
  dismiss: (id: string) => void;
  clear: () => void;
}

export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  push: (kind, message) => {
    const id = crypto.randomUUID();
    set((state) => ({ toasts: [...state.toasts, { id, kind, message }] }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
      }, 6000);
    }
    return id;
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
  clear: () => set({ toasts: [] }),
}));

export function notify(kind: ToastKind, message: string): string {
  return useToastStore.getState().push(kind, message);
}
