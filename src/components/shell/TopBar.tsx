import { useState } from 'react';
import { Menu, MoreHorizontal, Search, Keyboard, Monitor, Moon, Sun } from 'lucide-react';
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
import { resolveTheme, systemPrefersDark, type ThemePreference } from '@/app/theme';

const THEME_OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function TopBar() {
  const spaces = useWorkspaceStore((state) => state.spaces);
  const activeSpaceId = useWorkspaceStore((state) => state.activeSpaceId);
  const themePreference = useUiStore((state) => state.themePreference);
  const setThemePreference = useUiStore((state) => state.setThemePreference);
  const setPaletteOpen = useUiStore((state) => state.setPaletteOpen);
  const setShortcutsOpen = useUiStore((state) => state.setShortcutsOpen);
  const setSidebarOpen = useUiStore((state) => state.setSidebarOpen);
  const openSpaceCreate = useUiStore((state) => state.openSpaceCreate);
  const openSpaceEdit = useUiStore((state) => state.openSpaceEdit);
  const openDeleteSpace = useUiStore((state) => state.openDeleteSpace);
  const [busy, setBusy] = useState(false);
  const activeSpace = spaces.find((space) => space.id === activeSpaceId);
  const resolvedTheme = resolveTheme(themePreference, systemPrefersDark());
  const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
  const ThemeIcon = themePreference === 'system' ? Monitor : themePreference === 'dark' ? Moon : Sun;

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
          className="size-2.5 shrink-0 rounded-full bg-space"
          aria-hidden
        />
        <div className="min-w-0">
          <span
            className="block max-w-48 truncate font-serif text-sm font-semibold sm:max-w-64"
            data-testid="active-space-name"
            title={activeSpace?.name ?? undefined}
          >
            {activeSpace?.name ?? ''}
          </span>
          {activeSpace?.description.trim() && (
            <span
              data-testid="topbar-space-description"
              className="block max-w-48 truncate text-[11px] leading-tight text-muted-foreground sm:max-w-64"
              title={activeSpace.description}
            >
              {activeSpace.description}
            </span>
          )}
        </div>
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
        >
          <Search className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">Search or jump…</span>
          <kbd aria-hidden className="hidden rounded-sm border border-border px-1 py-0.5 font-mono text-[10px] sm:inline">
            ⌘K
          </kbd>
          <span className="sr-only">Open command palette</span>
        </button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={`Theme: ${themePreference}. Switch to ${nextTheme} theme`}
          title={`Theme: ${themePreference} — switch to ${nextTheme}`}
          data-testid="theme-toggle"
          onClick={() => setThemePreference(nextTheme)}
        >
          <ThemeIcon className="size-4" />
        </Button>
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
            <div className="px-2 py-1 font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
              Theme
            </div>
            {THEME_OPTIONS.map((option) => (
              <DropdownMenuItem
                key={option.value}
                data-testid={`theme-option-${option.value}`}
                aria-label={`${option.label} theme${themePreference === option.value ? ' (current)' : ''}`}
                onSelect={() => setThemePreference(option.value)}
              >
                <span className="flex-1">{option.label} theme</span>
                {themePreference === option.value && <span aria-hidden>✓</span>}
              </DropdownMenuItem>
            ))}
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
