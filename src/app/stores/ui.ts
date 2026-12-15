import { create } from 'zustand';
import type { Space } from '@/app/domain/schemas';
import {
  readThemePreference,
  setThemePreference as persistThemePreference,
  type ThemePreference,
} from '@/app/theme';

export type SpaceDialogState =
  | { mode: 'create' }
  | { mode: 'edit'; space: Space }
  | null;

interface UiState {
  paletteOpen: boolean;
  shortcutsOpen: boolean;
  sidebarOpen: boolean;
  spaceDialog: SpaceDialogState;
  deleteSpaceTarget: Space | null;
  themePreference: ThemePreference;
  setPaletteOpen: (open: boolean) => void;
  setShortcutsOpen: (open: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  openSpaceCreate: () => void;
  openSpaceEdit: (space: Space) => void;
  closeSpaceDialog: () => void;
  openDeleteSpace: (space: Space) => void;
  closeDeleteSpace: () => void;
  setThemePreference: (preference: ThemePreference) => void;
}

export const useUiStore = create<UiState>()((set) => ({
  paletteOpen: false,
  shortcutsOpen: false,
  sidebarOpen: false,
  spaceDialog: null,
  deleteSpaceTarget: null,
  themePreference: readThemePreference(),
  setPaletteOpen: (open) => set({ paletteOpen: open }),
  setShortcutsOpen: (open) => set({ shortcutsOpen: open }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  openSpaceCreate: () => set({ spaceDialog: { mode: 'create' } }),
  openSpaceEdit: (space) => set({ spaceDialog: { mode: 'edit', space } }),
  closeSpaceDialog: () => set({ spaceDialog: null }),
  openDeleteSpace: (space) => set({ deleteSpaceTarget: space }),
  closeDeleteSpace: () => set({ deleteSpaceTarget: null }),
  setThemePreference: (preference) => {
    persistThemePreference(preference);
    set({ themePreference: preference });
  },
}));
