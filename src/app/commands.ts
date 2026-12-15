import type { Board, Doc, Space } from '@/app/domain/schemas';
import { docDisplayTitle } from '@/app/domain/text';

export interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  section: string;
  keywords?: string;
  run: () => void | Promise<void>;
}

export interface CommandContext {
  spaces: Space[];
  activeSpaceId: string | null;
  boards: Board[];
  docs: Doc[];
  actions: {
    switchSpace: (spaceId: string) => Promise<void> | void;
    switchTool: (tool: 'board' | 'pages' | 'notes' | 'timer') => Promise<void> | void;
    openBoard: (boardId: string) => Promise<void> | void;
    openPage: (pageId: string) => Promise<void> | void;
    openNote: (noteId: string) => Promise<void> | void;
    newBoard: () => Promise<void> | void;
    newPage: () => Promise<void> | void;
    newNote: () => Promise<void> | void;
    newSpace: () => void;
    importWorkspace: () => void;
    exportWorkspace: () => Promise<void> | void;
  };
}

export function buildCommands(context: CommandContext): CommandItem[] {
  const { spaces, activeSpaceId, boards, docs, actions } = context;
  const activeSpace = spaces.find((space) => space.id === activeSpaceId);
  const items: CommandItem[] = [
    {
      id: 'action-new-note',
      title: 'New note',
      subtitle: 'Create and open a note in the active space',
      section: 'Create',
      keywords: 'add capture quick',
      run: () => actions.newNote(),
    },
    {
      id: 'action-new-page',
      title: 'New page',
      subtitle: 'Create and open a page in the active space',
      section: 'Create',
      keywords: 'add document doc',
      run: () => actions.newPage(),
    },
    {
      id: 'action-new-board',
      title: 'New board',
      subtitle: 'Create a board in the active space',
      section: 'Create',
      keywords: 'add kanban',
      run: () => actions.newBoard(),
    },
    {
      id: 'action-new-space',
      title: 'New space',
      subtitle: 'Create a project space',
      section: 'Create',
      keywords: 'add',
      run: () => actions.newSpace(),
    },
    {
      id: 'action-import',
      title: 'Import workspace…',
      subtitle: 'Load a JSON backup file',
      section: 'Workspace',
      keywords: 'restore upload json backup',
      run: () => actions.importWorkspace(),
    },
    {
      id: 'action-export',
      title: 'Export workspace',
      subtitle: 'Download a JSON backup of all spaces',
      section: 'Workspace',
      keywords: 'download save backup json',
      run: () => actions.exportWorkspace(),
    },
    {
      id: 'tool-board',
      title: 'Go to Board',
      subtitle: 'Kanban boards for the active space',
      section: 'Tools',
      keywords: 'kanban cards columns',
      run: () => actions.switchTool('board'),
    },
    {
      id: 'tool-pages',
      title: 'Go to Pages',
      subtitle: 'Page tree and editor',
      section: 'Tools',
      keywords: 'documents docs',
      run: () => actions.switchTool('pages'),
    },
    {
      id: 'tool-notes',
      title: 'Go to Notes',
      subtitle: 'Quick notes list',
      section: 'Tools',
      keywords: 'capture',
      run: () => actions.switchTool('notes'),
    },
    {
      id: 'tool-timer',
      title: 'Go to Timer',
      subtitle: 'Pomodoro timer and log',
      section: 'Tools',
      keywords: 'pomodoro focus break',
      run: () => actions.switchTool('timer'),
    },
  ];

  for (const space of spaces) {
    items.push({
      id: `space-${space.id}`,
      title: `Switch to ${space.name}`,
      subtitle: space.description || 'Space',
      section: 'Spaces',
      keywords: 'space switch',
      run: () => actions.switchSpace(space.id),
    });
  }
  for (const board of boards) {
    items.push({
      id: `board-${board.id}`,
      title: board.name,
      subtitle: `Board${activeSpace ? ` · ${activeSpace.name}` : ''}`,
      section: 'Boards',
      keywords: 'board kanban',
      run: () => actions.openBoard(board.id),
    });
  }
  for (const doc of docs.filter((entry) => entry.collection === 'page')) {
    items.push({
      id: `page-${doc.id}`,
      title: docDisplayTitle(doc),
      subtitle: `Page${activeSpace ? ` · ${activeSpace.name}` : ''}`,
      section: 'Pages',
      keywords: 'page document',
      run: () => actions.openPage(doc.id),
    });
  }
  for (const doc of docs.filter((entry) => entry.collection === 'note')) {
    items.push({
      id: `note-${doc.id}`,
      title: docDisplayTitle(doc),
      subtitle: `Note${activeSpace ? ` · ${activeSpace.name}` : ''}`,
      section: 'Notes',
      keywords: 'note capture',
      run: () => actions.openNote(doc.id),
    });
  }
  return items;
}
