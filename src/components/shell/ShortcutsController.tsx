import { useEffect } from 'react';
import { resolveShortcut } from '@/app/shortcuts';
import { useUiStore } from '@/app/stores/ui';
import { useWorkspaceStore } from '@/app/stores';

export default function ShortcutsController() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const action = resolveShortcut({
        key: event.key,
        shiftKey: event.shiftKey,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        altKey: event.altKey,
        defaultPrevented: event.defaultPrevented,
        target: event.target,
      });
      if (!action) return;
      const store = useWorkspaceStore.getState();
      const ui = useUiStore.getState();
      switch (action.type) {
        case 'palette':
          event.preventDefault();
          ui.setPaletteOpen(true);
          break;
        case 'shortcuts-help':
          event.preventDefault();
          ui.setShortcutsOpen(true);
          break;
        case 'tool':
          event.preventDefault();
          void store.setActiveTool(action.tool);
          break;
        case 'new-board':
          event.preventDefault();
          void store.createBoard({ name: 'New board' }).then(() => store.setActiveTool('board'));
          break;
        case 'new-page':
          event.preventDefault();
          void store.createDoc({ collection: 'page' }).then((doc) => store.openPage(doc.id));
          break;
        case 'new-note':
          event.preventDefault();
          void store.createDoc({ collection: 'note' }).then(async (doc) => {
            store.setSelectedNote(doc.id);
            store.setFocusNote(doc.id);
            await store.setActiveTool('notes');
          });
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  return null;
}
