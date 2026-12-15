import { useEffect, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useUiStore } from '@/app/stores/ui';
import { useWorkspaceStore } from '@/app/stores';
import { buildCommands } from '@/app/commands';
import { fuzzyFilter } from '@/app/domain/text';
import { openImportPicker } from '@/app/import-picker';
import { exportWorkspaceAction } from '@/app/io/actions';

export default function CommandPalette() {
  const open = useUiStore((state) => state.paletteOpen);
  const setOpen = useUiStore((state) => state.setPaletteOpen);
  const spaces = useWorkspaceStore((state) => state.spaces);
  const activeSpaceId = useWorkspaceStore((state) => state.activeSpaceId);
  const boards = useWorkspaceStore((state) => state.boards);
  const docs = useWorkspaceStore((state) => state.docs);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands = useMemo(
    () =>
      buildCommands({
        spaces,
        activeSpaceId,
        boards,
        docs,
        actions: {
          switchSpace: (spaceId) => useWorkspaceStore.getState().switchSpace(spaceId),
          switchTool: (tool) => useWorkspaceStore.getState().setActiveTool(tool),
          openBoard: (boardId) => useWorkspaceStore.getState().openBoard(boardId),
          openPage: (pageId) => useWorkspaceStore.getState().openPage(pageId),
          openNote: async (noteId) => {
            useWorkspaceStore.getState().setSelectedNote(noteId);
            await useWorkspaceStore.getState().setActiveTool('notes');
          },
          newBoard: async () => {
            await useWorkspaceStore.getState().createBoard({ name: 'New board' });
            await useWorkspaceStore.getState().setActiveTool('board');
          },
          newPage: async () => {
            const doc = await useWorkspaceStore
              .getState()
              .createDoc({ collection: 'page' });
            await useWorkspaceStore.getState().openPage(doc.id);
          },
          newNote: async () => {
            const doc = await useWorkspaceStore
              .getState()
              .createDoc({ collection: 'note' });
            useWorkspaceStore.getState().setSelectedNote(doc.id);
            useWorkspaceStore.getState().setFocusNote(doc.id);
            await useWorkspaceStore.getState().setActiveTool('notes');
          },
          newSpace: () => useUiStore.getState().openSpaceCreate(),
          importWorkspace: () => {
            openImportPicker();
          },
          exportWorkspace: async () => {
            await exportWorkspaceAction();
          },
        },
      }),
    [spaces, activeSpaceId, boards, docs],
  );

  const filtered = useMemo(
    () => fuzzyFilter(query, commands, (command) => `${command.section} ${command.title} ${command.subtitle} ${command.keywords ?? ''}`),
    [query, commands],
  );

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const selectedIndex =
    filtered.length === 0 ? 0 : Math.max(0, Math.min(activeIndex, filtered.length - 1));

  const runCommand = async (index: number) => {
    const command = filtered[index];
    if (!command) return;
    setOpen(false);
    await command.run();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        data-testid="command-palette"
        showClose={false}
        className="top-[16%] max-w-xl translate-y-0 gap-0 overflow-hidden p-0"
      >
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <DialogDescription className="sr-only">
          Search boards, pages, notes, spaces, and actions.
        </DialogDescription>
        <div className="flex items-center gap-2 border-b border-border px-3 py-2">
          <Search className="size-4 text-muted-foreground" aria-hidden />
          <Input
            ref={inputRef}
            aria-label="Search commands"
            data-testid="command-input"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                setOpen(false);
              } else if (event.key === 'ArrowDown') {
                event.preventDefault();
                setActiveIndex((index) =>
                  filtered.length === 0 ? 0 : (Math.min(index, filtered.length - 1) + 1) % filtered.length,
                );
              } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                setActiveIndex((index) => {
                  if (filtered.length === 0) return 0;
                  const current = Math.min(index, filtered.length - 1);
                  return (current - 1 + filtered.length) % filtered.length;
                });
              } else if (event.key === 'Enter') {
                event.preventDefault();
                void runCommand(selectedIndex);
              }
            }}
            placeholder="Search boards, pages, notes, actions…"
            className="h-9 border-0 bg-transparent px-0 text-base focus-visible:ring-0"
          />
          <kbd className="rounded-sm border border-border px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            Esc
          </kbd>
        </div>
        <div
          role="listbox"
          aria-label="Commands"
          className="max-h-[22rem] overflow-auto p-1.5"
          data-testid="command-list"
        >
          {filtered.length === 0 ? (
            <p className="px-2 py-4 text-center text-sm text-muted-foreground">
              No commands match “{query}”.
            </p>
          ) : (
            <ul className="m-0 list-none p-0">
              {filtered.map((command, index) => {
                const showSection =
                  index === 0 || filtered[index - 1].section !== command.section;
                return (
                  <li key={command.id}>
                    {showSection && (
                      <p className="px-2 pt-2 pb-1 font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
                        {command.section}
                      </p>
                    )}
                    <button
                      type="button"
                      role="option"
                      aria-selected={index === selectedIndex}
                      data-testid={`command-item-${command.id}`}
                      data-command-id={command.id}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => void runCommand(index)}
                      className={`flex w-full flex-col items-start gap-0.5 rounded-md px-2.5 py-1.5 text-left focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none ${
                        index === selectedIndex ? 'bg-accent text-accent-foreground' : ''
                      }`}
                    >
                      <span className="text-sm font-medium">{command.title}</span>
                      <span className="text-xs text-muted-foreground">{command.subtitle}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-border px-3 py-1.5 font-mono text-[10px] text-muted-foreground">
          <span>↑↓ navigate · Enter open · Esc close</span>
          <span>⌘K / Ctrl+K</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
