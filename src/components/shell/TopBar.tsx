import { useState } from 'react';
import { Menu, MoreHorizontal, Search, Keyboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import TimerPill from '@/components/timer/TimerPill';
import { useWorkspaceStore } from '@/app/stores';
import { useUiStore } from '@/app/stores/ui';
import { openImportPicker } from '@/app/import-picker';
import { exportWorkspaceAction } from '@/app/io/actions';

export default function TopBar() {
  const spaces = useWorkspaceStore((state) => state.spaces);
  const activeSpaceId = useWorkspaceStore((state) => state.activeSpaceId);
  const setPaletteOpen = useUiStore((state) => state.setPaletteOpen);
  const setShortcutsOpen = useUiStore((state) => state.setShortcutsOpen);
  const setSidebarOpen = useUiStore((state) => state.setSidebarOpen);
  const openSpaceCreate = useUiStore((state) => state.openSpaceCreate);
  const openSpaceEdit = useUiStore((state) => state.openSpaceEdit);
  const openDeleteSpace = useUiStore((state) => state.openDeleteSpace);
  const [busy, setBusy] = useState(false);
  const activeSpace = spaces.find((space) => space.id === activeSpaceId);

  return (
    <header
      data-testid="topbar"
      className="flex flex-wrap items-center gap-2 border-b border-border bg-background px-3 py-2"
    >
      <button
        type="button"
        aria-label="Open navigation"
        data-testid="open-sidebar"
        className="rounded-sm p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none md:hidden"
        onClick={() => setSidebarOpen(true)}
      >
        <Menu className="size-4" />
      </button>
      <div className="flex min-w-0 items-center gap-2">
        <span
          data-accent={activeSpace?.accent ?? 'clay'}
          className="size-2.5 rounded-full bg-space"
          aria-hidden
        />
        <span className="truncate font-serif text-sm font-semibold" data-testid="active-space-name">
          {activeSpace?.name ?? ''}
        </span>
      </div>

      <div className="ml-auto flex flex-wrap items-center gap-1.5">
        <div data-testid="timer-pill-slot">
          <TimerPill />
        </div>
        <button
          type="button"
          data-testid="palette-trigger"
          onClick={() => setPaletteOpen(true)}
          className="flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
          aria-label="Open command palette"
        >
          <Search className="size-3.5" />
          <span className="hidden sm:inline">Search or jump…</span>
          <kbd className="hidden rounded-sm border border-border px-1 py-0.5 font-mono text-[10px] sm:inline">
            ⌘K
          </kbd>
        </button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label="Keyboard shortcuts"
          data-testid="shortcuts-trigger"
          onClick={() => setShortcutsOpen(true)}
        >
          <Keyboard className="size-4" />
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              aria-label="App menu"
              data-testid="app-menu"
            >
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem data-testid="menu-new-space" onSelect={openSpaceCreate}>
              New space
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="menu-edit-space"
              disabled={!activeSpace}
              onSelect={() => activeSpace && openSpaceEdit(activeSpace)}
            >
              Edit current space
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="menu-delete-space"
              disabled={!activeSpace}
              onSelect={() => activeSpace && openDeleteSpace(activeSpace)}
            >
              Delete current space
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              data-testid="menu-import"
              onSelect={() => {
                openImportPicker();
              }}
            >
              Import workspace…
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="menu-export"
              disabled={busy}
              onSelect={() => {
                setBusy(true);
                void exportWorkspaceAction().finally(() => setBusy(false));
              }}
            >
              Export workspace
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="menu-export-space"
              disabled={busy || !activeSpace}
              onSelect={() => {
                if (!activeSpace) return;
                setBusy(true);
                void exportWorkspaceAction(activeSpace.id).finally(() => setBusy(false));
              }}
            >
              Export this space
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem data-testid="menu-shortcuts" onSelect={() => setShortcutsOpen(true)}>
              Keyboard shortcuts
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
