import { useEffect, useState } from 'react';
import { useWorkspaceStore } from '@/app/stores';
import { useUiStore } from '@/app/stores/ui';
import {
  applyTheme,
  initializeTheme,
  resolveTheme,
  subscribeToSystemTheme,
  systemPrefersDark,
} from '@/app/theme';
import { parseHash, routeForState, serializeRoute } from '@/app/router';
import Sidebar from '@/components/shell/Sidebar';
import TopBar from '@/components/shell/TopBar';
import FirstRunHint from '@/components/shell/FirstRunHint';
import BackupReminder from '@/components/shell/BackupReminder';
import ToastViewport from '@/components/shell/ToastViewport';
import CommandPalette from '@/components/shell/CommandPalette';
import ShortcutsDialog from '@/components/shell/ShortcutsDialog';
import ShortcutsController from '@/components/shell/ShortcutsController';
import SpaceDialogs from '@/components/spaces/SpaceDialogs';
import ImportExportController from '@/components/import-export/ImportExportController';
import UpdateToast from '@/components/pwa/UpdateToast';
import TimerNotice from '@/components/timer/TimerNotice';
import BoardTab from '@/components/board/BoardTab';
import PagesTab from '@/components/pages/PagesTab';
import NotesTab from '@/components/notes/NotesTab';
import TimerTab from '@/components/timer/TimerTab';

export default function App() {
  const hydrated = useWorkspaceStore((state) => state.hydrated);
  const spaces = useWorkspaceStore((state) => state.spaces);
  const activeSpaceId = useWorkspaceStore((state) => state.activeSpaceId);
  const activeTool = useWorkspaceStore((state) => state.activeTool);
  const activeBoardId = useWorkspaceStore((state) => state.activeBoardId);
  const activePageId = useWorkspaceStore((state) => state.activePageId);
  const timerRun = useWorkspaceStore((state) => state.timerRun);
  const reconcileTimer = useWorkspaceStore((state) => state.reconcileTimer);
  const themePreference = useUiStore((state) => state.themePreference);
  const [routeReady, setRouteReady] = useState(false);

  const activeSpace = spaces.find((space) => space.id === activeSpaceId);

  useEffect(() => {
    const { preference } = initializeTheme();
    if (useUiStore.getState().themePreference !== preference) {
      useUiStore.setState({ themePreference: preference });
    }
    return subscribeToSystemTheme((prefersDark) => {
      if (useUiStore.getState().themePreference === 'system') {
        applyTheme(resolveTheme('system', prefersDark));
      }
    });
  }, []);

  useEffect(() => {
    applyTheme(resolveTheme(themePreference, systemPrefersDark()));
  }, [themePreference]);

  useEffect(() => {
    let mounted = true;
    const syncFromHash = async () => {
      if (!useWorkspaceStore.getState().hydrated) return;
      const route = parseHash(window.location.hash);
      if (route) {
        const applied = await useWorkspaceStore.getState().applyRoute(route);
        if (applied) return;
      }
      const state = useWorkspaceStore.getState();
      if (!state.activeSpaceId) return;
      const fallback = routeForState({
        spaceId: state.activeSpaceId,
        tool: state.activeTool,
        boardId: state.activeBoardId,
        pageId: state.activePageId,
      });
      const serialized = serializeRoute(fallback);
      if (window.location.hash !== serialized) {
        window.history.replaceState(null, '', serialized);
      }
    };

    void (async () => {
      await useWorkspaceStore.getState().hydrate();
      if (!mounted) return;
      await syncFromHash();
      if (mounted) setRouteReady(true);
    })();

    const onHashChange = () => {
      void syncFromHash();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      mounted = false;
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  useEffect(() => {
    if (!hydrated || !routeReady || !activeSpaceId) return;
    const route = routeForState({
      spaceId: activeSpaceId,
      tool: activeTool,
      boardId: activeBoardId,
      pageId: activePageId,
    });
    const serialized = serializeRoute(route);
    if (window.location.hash !== serialized) {
      window.history.replaceState(null, '', serialized);
    }
  }, [hydrated, routeReady, activeSpaceId, activeTool, activeBoardId, activePageId]);

  useEffect(() => {
    if (!hydrated || !timerRun || timerRun.endsAt === null) return;
    const deadline = timerRun.endsAt;
    const check = () => {
      if (Date.now() >= deadline) void reconcileTimer(false);
    };
    check();
    const id = window.setInterval(check, 250);
    const onVisibility = () => check();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onVisibility);
    };
  }, [hydrated, timerRun?.endsAt, timerRun?.spaceId, timerRun?.kind, timerRun?.id, reconcileTimer]);

  if (!hydrated) {
    return (
      <main className="flex h-full items-center justify-center p-8" data-testid="app-loading">
        <p className="font-mono text-xs text-muted-foreground">Loading workspace…</p>
      </main>
    );
  }

  return (
    <div
      className="flex h-full min-h-screen bg-background text-foreground"
      data-testid="app-root"
      data-accent={activeSpace?.accent ?? 'clay'}
    >
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <FirstRunHint />
        <BackupReminder />
        <TimerNotice />
        <main
          id="main-content"
          className="min-h-0 min-w-0 flex-1 overflow-auto"
          data-testid="content-outlet"
          data-active-tool={activeTool}
        >
          {activeTool === 'board' && <BoardTab />}
          {activeTool === 'pages' && <PagesTab />}
          {activeTool === 'notes' && <NotesTab />}
          {activeTool === 'timer' && <TimerTab />}
        </main>
      </div>
      <CommandPalette />
      <ShortcutsDialog />
      <SpaceDialogs />
      <ImportExportController />
      <ToastViewport />
      <UpdateToast />
      <ShortcutsController />
    </div>
  );
}
