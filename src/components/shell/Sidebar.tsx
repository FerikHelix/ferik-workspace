import {
  KanbanSquare,
  FileText,
  StickyNote,
  Timer,
  Plus,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useWorkspaceStore } from '@/app/stores';
import { useUiStore } from '@/app/stores/ui';
import type { Tool } from '@/app/domain/schemas';
import { cn } from '@/lib/utils';

const TOOL_TABS: Array<{ tool: Tool; label: string; icon: typeof KanbanSquare; shortcut: string }> = [
  { tool: 'board', label: 'Board', icon: KanbanSquare, shortcut: 'B' },
  { tool: 'pages', label: 'Pages', icon: FileText, shortcut: 'P' },
  { tool: 'notes', label: 'Notes', icon: StickyNote, shortcut: 'N' },
  { tool: 'timer', label: 'Timer', icon: Timer, shortcut: 'T' },
];

export default function Sidebar() {
  const spaces = useWorkspaceStore((state) => state.spaces);
  const activeSpaceId = useWorkspaceStore((state) => state.activeSpaceId);
  const activeTool = useWorkspaceStore((state) => state.activeTool);
  const switchSpace = useWorkspaceStore((state) => state.switchSpace);
  const setActiveTool = useWorkspaceStore((state) => state.setActiveTool);
  const openSpaceCreate = useUiStore((state) => state.openSpaceCreate);
  const openSpaceEdit = useUiStore((state) => state.openSpaceEdit);
  const openDeleteSpace = useUiStore((state) => state.openDeleteSpace);
  const sidebarOpen = useUiStore((state) => state.sidebarOpen);
  const setSidebarOpen = useUiStore((state) => state.setSidebarOpen);

  const activeSpace = spaces.find((space) => space.id === activeSpaceId);

  return (
    <>
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation overlay"
          className="fixed inset-0 z-30 bg-foreground/30 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside
        data-testid="sidebar"
        aria-label="Workspace navigation"
        data-accent={activeSpace?.accent ?? 'clay'}
        className={cn(
          'z-40 w-64 shrink-0 flex-col border-r border-border bg-surface-sunken',
          'hidden md:flex md:static md:inset-auto',
          sidebarOpen && 'fixed inset-y-0 left-0 flex shadow-xl md:static md:shadow-none',
        )}
      >
        <div className="flex items-center justify-between border-b border-border px-3 py-3">
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-space" data-testid="space-indicator" aria-hidden />
            <span className="font-serif text-sm font-semibold tracking-tight">ferik-workspace</span>
          </div>
          <button
            type="button"
            aria-label="Close navigation"
            className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none md:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-auto">
          <section className="border-b border-border p-2" aria-label="Spaces">
            <div className="flex items-center justify-between px-1 py-1">
              <h2 className="font-mono text-[11px] tracking-wide text-muted-foreground uppercase">
                Spaces
              </h2>
              <button
                type="button"
                aria-label="New space"
                data-testid="new-space"
                title="New space"
                onClick={openSpaceCreate}
                className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
              >
                <Plus className="size-3.5" />
              </button>
            </div>
            <p
              className="px-1 pb-1 text-[11px] leading-snug text-muted-foreground"
              data-testid="spaces-helper"
            >
              Separate projects — each keeps its own board, pages, notes, and timer.
            </p>
            <ul className="m-0 mt-1 list-none space-y-0.5 p-0">
              {spaces.map((space) => {
                const active = space.id === activeSpaceId;
                return (
                  <li key={space.id} className="group flex items-center gap-0.5">
                    <button
                      type="button"
                      data-testid={`space-item-${space.id}`}
                      data-accent={space.accent}
                      aria-current={active ? 'true' : undefined}
                      onClick={async () => {
                        await switchSpace(space.id);
                        setSidebarOpen(false);
                      }}
                      className={cn(
                        'flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none',
                        active
                          ? 'bg-space-soft font-medium text-foreground'
                          : 'text-foreground/80 hover:bg-accent',
                      )}
                    >
                      <span data-accent={space.accent} className="size-2 shrink-0 rounded-full bg-space" aria-hidden />
                      <span className="truncate">{space.name}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit space ${space.name}`}
                      data-testid={`edit-space-${space.id}`}
                      title="Edit space"
                      onClick={() => openSpaceEdit(space)}
                      className="rounded-sm p-1 text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
                    >
                      <Pencil className="size-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete space ${space.name}`}
                      data-testid={`delete-space-${space.id}`}
                      title="Delete space"
                      onClick={() => openDeleteSpace(space)}
                      className="rounded-sm p-1 text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </li>
                );
              })}
            </ul>
            {activeSpace?.description.trim() && (
              <p
                data-testid="active-space-description"
                className="mt-2 rounded-md border border-border bg-card px-2 py-1.5 text-xs leading-snug text-muted-foreground"
              >
                {activeSpace.description}
              </p>
            )}
          </section>

          <nav className="p-2" aria-label="Tools">
            <h2
              data-testid="tools-heading"
              className="truncate px-1 py-1 font-mono text-[11px] tracking-wide text-muted-foreground uppercase"
            >
              Tools in {activeSpace?.name ?? 'space'}
            </h2>
            <ul className="m-0 mt-1 list-none space-y-0.5 p-0">
              {TOOL_TABS.map(({ tool, label, icon: Icon, shortcut }) => {
                const active = tool === activeTool;
                return (
                  <li key={tool}>
                    <button
                      type="button"
                      data-testid={`tool-${tool}`}
                      aria-current={active ? 'page' : undefined}
                      onClick={async () => {
                        await setActiveTool(tool);
                        setSidebarOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none',
                        active
                          ? 'border-l-2 border-space bg-space-soft font-medium text-foreground'
                          : 'text-foreground/80 hover:bg-accent',
                      )}
                    >
                      <Icon className={cn('size-4', active && 'text-space')} />
                      <span className="flex-1">{label}</span>
                      <span className="font-mono text-[10px] text-muted-foreground">{shortcut}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="border-t border-border p-3">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-full"
            data-testid="sidebar-new-space"
            onClick={openSpaceCreate}
          >
            <Plus className="size-3.5" /> New space
          </Button>
        </div>
      </aside>
    </>
  );
}
