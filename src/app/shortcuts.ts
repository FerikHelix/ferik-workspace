import type { Tool } from '@/app/domain/schemas';

export interface ShortcutEventLike {
  key: string;
  shiftKey?: boolean;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  defaultPrevented?: boolean;
  target: EventTarget | null;
}

export type ShortcutAction =
  | { type: 'palette' }
  | { type: 'shortcuts-help' }
  | { type: 'tool'; tool: Tool }
  | { type: 'new-board' }
  | { type: 'new-page' }
  | { type: 'new-note' };

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const element = target as {
    tagName?: string;
    isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
    closest?: (selector: string) => unknown;
  };
  const tag = element.tagName?.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (element.isContentEditable) return true;
  const role = element.getAttribute?.('role');
  if (role && ['textbox', 'searchbox', 'combobox'].includes(role)) return true;
  try {
    if (
      element.closest?.(
        'input, textarea, select, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"], [role="textbox"], [role="searchbox"], [role="combobox"]',
      )
    ) {
      return true;
    }
  } catch {
    // Ignore non-DOM targets.
  }
  return false;
}

export function resolveShortcut(event: ShortcutEventLike): ShortcutAction | null {
  if (event.defaultPrevented) return null;
  const key = event.key;
  const lower = key.toLowerCase();
  const mod = Boolean(event.metaKey || event.ctrlKey);
  if (mod && !event.altKey && lower === 'k') {
    return { type: 'palette' };
  }
  if (isEditableTarget(event.target)) return null;
  if (mod || event.altKey) return null;
  if (key === '?') return { type: 'shortcuts-help' };
  if (event.shiftKey) {
    if (lower === 'n') return { type: 'new-note' };
    if (lower === 'p') return { type: 'new-page' };
    if (lower === 'b') return { type: 'new-board' };
    return null;
  }
  if (lower === 'b') return { type: 'tool', tool: 'board' };
  if (lower === 'p') return { type: 'tool', tool: 'pages' };
  if (lower === 'n') return { type: 'tool', tool: 'notes' };
  if (lower === 't') return { type: 'tool', tool: 'timer' };
  return null;
}

export const SHORTCUTS_HELP: Array<{ keys: string; description: string }> = [
  { keys: '⌘K / Ctrl+K', description: 'Open the command palette' },
  { keys: '?', description: 'Show this shortcuts help' },
  { keys: 'B', description: 'Switch to Board' },
  { keys: 'P', description: 'Switch to Pages' },
  { keys: 'N', description: 'Switch to Notes' },
  { keys: 'T', description: 'Switch to Timer' },
  { keys: 'Shift+B', description: 'Create a new board' },
  { keys: 'Shift+P', description: 'Create a new page' },
  { keys: 'Shift+N', description: 'Create a new note' },
  { keys: 'Esc', description: 'Close dialogs, menus, and the palette' },
];
